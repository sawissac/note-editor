/**
 * Keeps every `.link` file's targets in step with its source, whether
 * or not the `.link` file is open: whenever the source is saved, a target is
 * added or renamed, or the `.link` file itself changes, the targets are
 * re-written. Targets edited by hand are left alone until the source next
 * changes. The converters load only once a workspace has a `.link` file.
 */
import { kindOf } from "@/lib/file-types";
import { type LinkDoc, isGeneratable, parseLink } from "@/lib/link-doc";
import { storage } from "@/lib/storage";
import type { AppStore } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

/** Quiet time after the last file change before generating. */
const SETTLE_MS = 150;

const isDataFile = (node: FsNode | undefined): node is FsNode =>
  Boolean(node && node.type === "file" && isGeneratable(node.name));

export function installLinkSync(store: AppStore) {
  /** Parsed `.link` files, re-read when their `updatedAt` moves. */
  const docs = new Map<string, { at: number; doc: LinkDoc }>();
  /** What each `.link` file last ran for; a new key means run again. */
  const ran = new Map<string, string>();
  let lastNodes: unknown = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let again = false;

  const docOf = async (gen: FsNode) => {
    const cached = docs.get(gen.id);
    if (cached && cached.at === gen.updatedAt) return cached.doc;
    const text = await storage.getContent(gen.id);
    const doc = parseLink(typeof text === "string" ? text : "");
    docs.set(gen.id, { at: gen.updatedAt, doc });
    return doc;
  };

  const pass = async () => {
    const nodes = store.getState().fs.nodes;
    for (const id of [...docs.keys()]) {
      if (!nodes[id]) {
        docs.delete(id);
        ran.delete(id);
      }
    }
    const generators = Object.values(nodes).filter(
      (n) => n.type === "file" && kindOf(n.name) === "link",
    );
    for (const gen of generators) {
      const doc = await docOf(gen);
      const now = store.getState().fs.nodes;
      const source = doc.source ? now[doc.source] : undefined;
      const targets = doc.targets.map((t) => now[t]).filter(isDataFile);
      if (!isDataFile(source) || !targets.length) {
        ran.delete(gen.id);
        continue;
      }
      // Target contents are not in the key: only a source change, a new
      // pick or a rename (new format) re-writes them.
      const key = [
        gen.updatedAt,
        `${source.id}:${source.name}:${source.updatedAt}`,
        ...targets.map((t) => `${t.id}:${t.name}`),
      ].join("|");
      if (ran.get(gen.id) === key) continue;
      ran.set(gen.id, key);
      try {
        const { runGenerate } = await import("@/lib/link-run");
        await runGenerate(store.dispatch, source, targets, (id) =>
          getPath(store.getState().fs.nodes, id).join("/"),
        );
      } catch (error) {
        console.error("Generate failed", error);
      }
    }
  };

  const run = async () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        await pass();
      } while (again);
    } finally {
      running = false;
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void run(), SETTLE_MS);
  };

  store.subscribe(() => {
    const nodes = store.getState().fs.nodes;
    if (nodes === lastNodes) return;
    lastNodes = nodes;
    schedule();
  });
  lastNodes = store.getState().fs.nodes;
  schedule();
}
