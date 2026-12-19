/**
 * Splits a PDF into smaller PDFs, each at most a given size, at page
 * boundaries. Runs in `chunk-worker.ts`, off the main thread.
 *
 * Built on pdf-lib's object graph rather than its `copyPages`: that follows
 * every reference, so one page of links (a table of contents) drags every
 * page it points at into its chunk. Here a chunk gets exactly what its pages
 * need, and image and font data is shared with the source instead of cloned.
 *
 * Not carried over: bookmarks, named destinations and the tag tree. A link
 * to a page in another chunk does nothing.
 */
import {
  copyStringIntoBuffer,
  decodePDFRawStream,
  PDFArray,
  PDFCatalog,
  PDFContext,
  PDFDict,
  PDFDocument,
  PDFInvalidObject,
  PDFName,
  PDFNull,
  type PDFObject,
  PDFPageLeaf,
  PDFPageTree,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFStreamWriter,
  ParseSpeeds,
} from "pdf-lib";

/** A problem worth showing as is; `message` is written for the user. */
export class ChunkError extends Error {}

export type Chunk = {
  bytes: Uint8Array<ArrayBuffer>;
  /** First and last page, counted from 1. */
  from: number;
  to: number;
  /** Pages in the source. */
  total: number;
  /** One page that is larger than the limit on its own. */
  over: boolean;
};

const N = {
  annots: PDFName.of("Annots"),
  acroForm: PDFName.of("AcroForm"),
  contents: PDFName.of("Contents"),
  fields: PDFName.of("Fields"),
  fieldType: PDFName.of("FT"),
  kids: PDFName.of("Kids"),
  length: PDFName.of("Length"),
  parent: PDFName.of("Parent"),
  resources: PDFName.of("Resources"),
  subtype: PDFName.of("Subtype"),
  title: PDFName.of("T"),
  type: PDFName.of("Type"),
  widget: PDFName.of("Widget"),
  xObject: PDFName.of("XObject"),
};
/** Attributes a page may inherit from the page tree, which is rebuilt. */
const INHERITED = ["Resources", "MediaBox", "CropBox", "Rotate"].map((name) =>
  PDFName.of(name),
);
/** Catalog entries every chunk keeps: layers (hidden ones stay hidden), language. */
const KEPT_IN_CATALOG = ["OCProperties", "Lang"].map((name) =>
  PDFName.of(name),
);
/** Form entries that cover the whole document. */
const DROPPED_FROM_FORM = ["Fields", "XFA", "CO"].map((name) =>
  PDFName.of(name),
);
const STRUCTURE: ReadonlySet<PDFObject | undefined> = new Set([
  PDFName.of("StructElem"),
  PDFName.of("StructTreeRoot"),
]);

/** Header, catalog, page tree and trailer of a chunk, rounded up. */
const FILE_OVERHEAD = 2048;
/** `12 0 obj … endobj` around an object, plus its cross-reference entry. */
const OBJECT_OVERHEAD = 40;
/** A chunk this full is not worth saving again to add another page. */
const FULL_ENOUGH = 0.95;
const MAX_TRIES = 6;

/** Bytes that go in as they are, and text that is compressed when saved. */
type Cost = { stored: number; plain: number };

type PageEntry = {
  ref: PDFRef;
  /** The page with inherited attributes written out; its parent is set on save. */
  node: PDFPageLeaf;
  /** Top-level form fields with a widget on the page. */
  fields: Set<PDFRef>;
  /** Size of the page itself, without what it refers to. */
  size: number;
};

/** Reading and cutting up one source document. */
class PdfSplitter {
  /**
   * Saved size of text ÷ its written-out size, as last measured. Starts with
   * what is usual, so the first chunk rarely has to be saved twice.
   */
  private ratio = 0.1;
  private readonly context: PDFContext;
  private readonly sourcePages: { ref: PDFRef; node: PDFPageLeaf }[];
  private readonly pageRefs: Set<PDFRef>;
  private readonly entries: (PageEntry | undefined)[] = [];
  private readonly costs = new Map<PDFRef, Cost>();
  /** XObject dictionaries used by more than one page. */
  private readonly sharedXObjects: Set<PDFDict>;
  private readonly form: PDFDict | null;
  private readonly catalogEntries: [PDFName, PDFObject][];
  /** Objects every chunk carries. */
  private readonly common: Set<PDFRef>;

  constructor(
    source: PDFDocument,
    private readonly maxBytes: number,
  ) {
    this.context = source.context;
    this.sourcePages = source
      .getPages()
      .map((page) => ({ ref: page.ref, node: page.node }));
    this.pageRefs = new Set(this.sourcePages.map((page) => page.ref));
    this.sharedXObjects = this.findSharedXObjects();
    this.form = this.formDefaults(source.catalog);
    this.catalogEntries = KEPT_IN_CATALOG.flatMap((key) => {
      const value = source.catalog.get(key);
      return value ? [[key, value] as [PDFName, PDFObject]] : [];
    });
    const info = source.context.trailerInfo.Info;
    this.common = new Set();
    this.reach(
      [
        ...this.catalogEntries.map(([, value]) => value),
        ...(this.form ? [this.form] : []),
        ...(info ? [info] : []),
      ],
      this.common,
    );
  }

  get count() {
    return this.sourcePages.length;
  }

  /**
   * Cuts the whole source, handing each chunk to `onChunk` as soon as it is
   * ready so finished ones need not pile up in memory. A page larger than the
   * limit becomes a chunk of its own, marked `over`.
   */
  async split(onChunk: (chunk: Chunk) => void) {
    for (let start = 0; start < this.count;) {
      const { bytes, end } = await this.next(start);
      onChunk({
        bytes,
        from: start + 1,
        to: end,
        total: this.count,
        over: bytes.length > this.maxBytes,
      });
      start = end;
    }
  }

  /**
   * The largest chunk starting at `start` that stays within the limit.
   * Planned from sizes, then checked against the saved file: how well text
   * compresses is only known afterwards, so the measured ratio feeds the
   * next plan.
   */
  private async next(start: number) {
    let best: { end: number; bytes: Uint8Array<ArrayBuffer> } | null = null;
    let tooBig = this.count + 1;
    for (let tries = 1; ; tries++) {
      const planned = this.plan(start);
      if (best && (planned <= best.end || tries > MAX_TRIES)) break;
      const end = Math.max(start + 1, Math.min(planned, tooBig - 1));
      if (best && end <= best.end) break;
      const { bytes, cost } = await this.save(start, end);
      const fits = bytes.length <= this.maxBytes;
      if (cost.plain > 0) {
        const measured = Math.max(0, bytes.length - cost.stored) / cost.plain;
        // A margin that grows with each miss, so this always ends.
        this.ratio = Math.min(1, measured * (fits ? 1.01 : 1 + 0.03 * tries));
      }
      if (fits || end === start + 1) best = { end, bytes };
      else tooBig = end;
      if (
        best &&
        (best.end === this.count ||
          best.end + 1 >= tooBig ||
          best.bytes.length >= this.maxBytes * FULL_ENOUGH)
      ) {
        break;
      }
    }
    return best;
  }

  /** Last page (exclusive) that should still fit, going by object sizes. */
  private plan(start: number) {
    const found = new Set(this.common);
    let size = FILE_OVERHEAD;
    for (const ref of found) size += this.weigh(this.costOf(ref));
    for (let i = start; i < this.count; i++) {
      const page = this.entry(i);
      size += page.size * this.ratio;
      for (const ref of this.reach([page.node, ...page.fields], found)) {
        size += this.weigh(this.costOf(ref));
      }
      if (size > this.maxBytes && i > start) return i;
    }
    return this.count;
  }

  private weigh(cost: Cost) {
    return cost.stored + cost.plain * this.ratio;
  }

  private costOf(ref: PDFRef): Cost {
    let cost = this.costs.get(ref);
    if (!cost) {
      const object = this.context.lookup(ref);
      const size = (object?.sizeInBytes() ?? 0) + OBJECT_OVERHEAD;
      const stored =
        object instanceof PDFStream || object instanceof PDFInvalidObject;
      cost = stored ? { stored: size, plain: 0 } : { stored: 0, plain: size };
      this.costs.set(ref, cost);
    }
    return cost;
  }

  /** Writes pages `start` to `end` (exclusive) as a PDF of their own. */
  private async save(start: number, end: number) {
    const context = PDFContext.create();
    const pages = Array.from({ length: end - start }, (_, i) =>
      this.entry(start + i),
    );
    const refs = new Set(this.common);
    const fields = new Set<PDFRef>();
    const cost: Cost = { stored: FILE_OVERHEAD, plain: 0 };
    for (const page of pages) {
      this.reach([page.node, ...page.fields], refs);
      for (const ref of page.fields) fields.add(ref);
      cost.plain += page.size;
    }
    for (const ref of refs) {
      const { stored, plain } = this.costOf(ref);
      cost.stored += stored;
      cost.plain += plain;
    }

    const catalogRef = context.nextRef();
    const treeRef = context.nextRef();
    // Numbered from 1 again: a small chunk that kept the numbers of a large
    // source would be mostly gaps, which strict readers reject as damaged.
    const renumbered = new Map<PDFRef, PDFRef>();
    for (const page of pages) renumbered.set(page.ref, context.nextRef());
    for (const ref of refs) renumbered.set(ref, context.nextRef());
    const write = <T extends PDFObject>(object: T) =>
      rewrite(object, renumbered, context) as T;

    for (const ref of refs) {
      context.assign(renumbered.get(ref)!, write(this.context.lookup(ref)!));
    }
    for (const page of pages) {
      const node = write<PDFDict>(page.node);
      node.set(N.parent, treeRef);
      context.assign(renumbered.get(page.ref)!, node);
    }
    context.assign(
      treeRef,
      context.obj({
        Type: "Pages",
        Count: pages.length,
        Kids: pages.map((page) => renumbered.get(page.ref)!),
      }),
    );
    const catalog = context.obj({ Type: "Catalog", Pages: treeRef });
    for (const [key, value] of this.catalogEntries) {
      catalog.set(key, write(value));
    }
    if (this.form && fields.size) {
      const form = write(this.form);
      form.set(
        N.fields,
        context.obj([...fields].map((ref) => renumbered.get(ref)!)),
      );
      catalog.set(N.acroForm, form);
    }
    context.assign(catalogRef, catalog);
    context.trailerInfo.Root = catalogRef;
    const info = this.context.trailerInfo.Info;
    if (info) context.trailerInfo.Info = write(info);

    const writer = PDFStreamWriter.forContext(context, Infinity);
    const bytes = await writer.serializeToBuffer();
    return { bytes: bytes as Uint8Array<ArrayBuffer>, cost };
  }

  private entry(index: number): PageEntry {
    return (this.entries[index] ??= this.readPage(index));
  }

  private readPage(index: number): PageEntry {
    const { ref, node: source } = this.sourcePages[index];
    const node = source.clone();
    node.delete(N.parent);
    for (const name of INHERITED) {
      const value = source.getInheritableAttribute(name);
      if (value) node.set(name, value);
    }
    this.pruneXObjects(node);
    return {
      ref,
      node,
      fields: this.fieldsOf(node),
      size: node.sizeInBytes() + OBJECT_OVERHEAD * 2,
    };
  }

  /**
   * Adds every object reachable from `roots` without going through a page to
   * `found`, and returns the new ones. What is in `found` already is not
   * followed again, so pages that share a lot cost no more than others.
   */
  private reach(roots: readonly PDFObject[], found: Set<PDFRef>): PDFRef[] {
    const added: PDFRef[] = [];
    const stack = [...roots];
    for (let item = stack.pop(); item; item = stack.pop()) {
      let object: PDFObject = item;
      if (item instanceof PDFRef) {
        if (found.has(item) || this.pageRefs.has(item)) continue;
        const target = this.context.lookup(item);
        if (!target || isDocumentPart(target)) continue;
        found.add(item);
        added.push(item);
        object = target;
      }
      if (object instanceof PDFArray) {
        for (const value of object.asArray()) stack.push(value);
        continue;
      }
      const dict = object instanceof PDFStream ? object.dict : object;
      if (!(dict instanceof PDFDict)) continue;
      // A field lists its widgets on every page; each page brings its own.
      const field = isField(dict);
      for (const [key, value] of dict.entries()) {
        if (field && key === N.kids) continue;
        // Rewritten as a plain number when the stream is saved.
        if (dict !== object && key === N.length) continue;
        stack.push(value);
      }
    }
    return added;
  }

  /* ── Form fields ─────────────────────────────────────────────────── */

  /** The document's form settings without its field list. */
  private formDefaults(catalog: PDFCatalog): PDFDict | null {
    const form = this.context.lookup(catalog.get(N.acroForm));
    if (!(form instanceof PDFDict)) return null;
    const copy = form.clone();
    for (const key of DROPPED_FROM_FORM) copy.delete(key);
    return copy;
  }

  /**
   * Top-level fields of the widgets on a page. Without them in the form,
   * viewers such as Chrome leave filled-in fields blank.
   */
  private fieldsOf(page: PDFPageLeaf): Set<PDFRef> {
    const fields = new Set<PDFRef>();
    const annots = this.context.lookup(page.get(N.annots));
    if (!this.form || !(annots instanceof PDFArray)) return fields;
    for (const annot of annots.asArray()) {
      if (!(annot instanceof PDFRef)) continue;
      const widget = this.context.lookup(annot);
      if (!(widget instanceof PDFDict)) continue;
      if (this.context.lookup(widget.get(N.subtype)) !== N.widget) continue;
      let top = annot;
      const climbed = new Set([top]);
      for (;;) {
        const field = this.context.lookup(top);
        const parent = field instanceof PDFDict ? field.get(N.parent) : null;
        if (!(parent instanceof PDFRef) || climbed.has(parent)) break;
        climbed.add(parent);
        top = parent;
      }
      fields.add(top);
    }
    return fields;
  }

  /* ── Shared resources ────────────────────────────────────────────── */

  private xObjectsOf(page: PDFPageLeaf): PDFDict | null {
    const resources = this.context.lookup(
      page.getInheritableAttribute(N.resources),
    );
    if (!(resources instanceof PDFDict)) return null;
    const xObjects = this.context.lookup(resources.get(N.xObject));
    return xObjects instanceof PDFDict ? xObjects : null;
  }

  private findSharedXObjects() {
    const seen = new Set<PDFDict>();
    const shared = new Set<PDFDict>();
    for (const { node } of this.sourcePages) {
      const xObjects = this.xObjectsOf(node);
      if (!xObjects) continue;
      if (seen.has(xObjects)) shared.add(xObjects);
      seen.add(xObjects);
    }
    return shared;
  }

  /**
   * Some PDFs list every image of the document in one dictionary all pages
   * share, which would put the whole file in every chunk. For those, keeps
   * only the images the page's own content names.
   */
  private pruneXObjects(page: PDFPageLeaf) {
    const xObjects = this.xObjectsOf(page);
    if (!xObjects || !this.sharedXObjects.has(xObjects)) return;
    const used = this.namesIn(page);
    if (!used) return;
    const kept = xObjects.clone();
    for (const [name, value] of xObjects.entries()) {
      if (!used.has(name)) {
        kept.delete(name);
        continue;
      }
      // A form without resources of its own draws with the page's.
      const object = this.context.lookup(value);
      if (
        object instanceof PDFStream &&
        object.dict.get(N.subtype) === PDFName.of("Form") &&
        !object.dict.has(N.resources)
      ) {
        return;
      }
    }
    const resources = this.context.lookup(page.get(N.resources), PDFDict);
    const own = resources.clone();
    own.set(N.xObject, kept);
    page.set(N.resources, own);
  }

  /** Every name written in a page's content; null when it can't be read. */
  private namesIn(page: PDFPageLeaf): Set<PDFName> | null {
    const contents = this.context.lookup(page.get(N.contents));
    const parts =
      contents instanceof PDFArray
        ? contents.asArray().map((part) => this.context.lookup(part))
        : [contents];
    const names = new Set<PDFName>();
    const latin1 = new TextDecoder("latin1");
    try {
      for (const part of parts) {
        if (!part) continue;
        if (!(part instanceof PDFRawStream)) return null;
        const text = latin1.decode(decodePDFRawStream(part).decode());
        for (const [, name] of text.matchAll(/\/([^\s/<>[\](){}%]+)/g)) {
          names.add(PDFName.of(name));
        }
      }
    } catch {
      return null;
    }
    return names;
  }
}

/** Page tree, catalog and tag tree: never part of what one page needs. */
function isDocumentPart(object: PDFObject) {
  return (
    object instanceof PDFPageLeaf ||
    object instanceof PDFPageTree ||
    object instanceof PDFCatalog ||
    (object instanceof PDFDict && STRUCTURE.has(object.get(N.type)))
  );
}

/** A form field that groups widgets or other fields. */
function isField(object: PDFObject): object is PDFDict {
  return (
    object instanceof PDFDict &&
    object.has(N.kids) &&
    (object.has(N.title) || object.has(N.fieldType))
  );
}

/**
 * `object` for another document: references follow `refs`, and one to
 * something left out (a page in another chunk) becomes null. Stream data is
 * shared, not copied.
 */
function rewrite(
  object: PDFObject,
  refs: ReadonlyMap<PDFRef, PDFRef>,
  context: PDFContext,
): PDFObject {
  if (object instanceof PDFRef) return refs.get(object) ?? PDFNull;
  if (object instanceof PDFArray) {
    const copy = PDFArray.withContext(context);
    for (const value of object.asArray()) {
      copy.push(rewrite(value, refs, context));
    }
    return copy;
  }
  if (object instanceof PDFDict) {
    const copy = PDFDict.withContext(context);
    for (const [key, value] of object.entries()) {
      copy.set(key, rewrite(value, refs, context));
    }
    const kids = copy.get(N.kids);
    // A field keeps only the widgets that are in the chunk.
    if (isField(object) && kids instanceof PDFArray) {
      copy.set(
        N.kids,
        context.obj(kids.asArray().filter((kid) => kid !== PDFNull)),
      );
    }
    return copy;
  }
  if (object instanceof PDFRawStream) {
    const dict = rewrite(object.dict, refs, context) as PDFDict;
    const copy = PDFRawStream.of(dict, object.contents);
    copy.copyBytesInto = copyStream;
    return copy;
  }
  return object;
}

/** Writes a stream like pdf-lib does, but its data at once, not per byte. */
function copyStream(this: PDFRawStream, buffer: Uint8Array, offset: number) {
  this.updateDict();
  let at = offset + this.dict.copyBytesInto(buffer, offset);
  at += copyStringIntoBuffer("\nstream\n", buffer, at);
  buffer.set(this.contents, at);
  at += this.contents.length;
  at += copyStringIntoBuffer("\nendstream", buffer, at);
  return at - offset;
}

const NOT_A_PDF =
  "This is not a real PDF: its name ends in .pdf, but its content is something else.";
const PROTECTED =
  "This PDF is password-protected. Remove the protection, then try again.";

/** Whether `text` is anywhere in the raw file. */
function mentions(bytes: Uint8Array, text: string) {
  const key = new TextEncoder().encode(text);
  for (let at = bytes.indexOf(key[0]); at >= 0;) {
    if (key.every((byte, i) => bytes[at + i] === byte)) return true;
    at = bytes.indexOf(key[0], at + 1);
  }
  return false;
}

async function load(source: Uint8Array<ArrayBuffer>): Promise<PDFDocument> {
  // pdf-lib copies each image and font out of the file with `slice`. Views do
  // as well, and keep a 300 MB PDF from taking up 600 MB.
  source.slice = source.subarray;
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(source, {
      parseSpeed: ParseSpeeds.Fastest,
      updateMetadata: false,
      ignoreEncryption: true,
    });
  } catch (error) {
    if (!mentions(source, "%PDF-")) throw new ChunkError(NOT_A_PDF);
    // Encrypted object streams already fail to parse.
    if (mentions(source, "/Encrypt")) throw new ChunkError(PROTECTED);
    throw error;
  }
  if (doc.isEncrypted) throw new ChunkError(PROTECTED);
  return doc;
}

/** Reads `source`, ready to split into PDFs of at most `maxBytes`. */
export async function openPdf(
  source: Uint8Array<ArrayBuffer>,
  maxBytes: number,
) {
  const splitter = new PdfSplitter(await load(source), maxBytes);
  if (!splitter.count) throw new ChunkError("This PDF has no pages.");
  return splitter;
}
