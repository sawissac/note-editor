import { CodeSkeleton } from "@/features/editors/CodeSkeleton";
import {
  Bone,
  Field,
  Line,
  type Shape,
  Split,
  times,
} from "@/features/editors/skeletons/parts";
import { cn } from "@/lib/cn";

const PAGE_PARAGRAPHS = [
  ["100%", "96%", "90%", "64%"],
  ["100%", "94%", "100%", "82%", "38%"],
];
const PAGE_LIST = ["72%", "60%", "66%"];
/** Justified lines, a paragraph ending every so often. */
const ARTICLE_LINES = times(18, (i) => (i % 6 === 5 ? "58%" : "100%"));

/**
 * One Letter page on white paper. By default a word-processor page: a
 * heading, paragraphs and a short list; `article` is a typeset one: a
 * centred title over two columns with a figure.
 */
export function PageBones({ article = false }: { article?: boolean }) {
  if (article) {
    return (
      <div className="page-bones">
        <div className="page-bones__masthead">
          <Line size="title" w="68%" />
          <Line size="small" w="34%" />
        </div>
        <div className="page-bones__columns">
          <div className="page-bones__column">
            {ARTICLE_LINES.map((w, i) => (
              <Line key={i} size="small" w={w} />
            ))}
          </div>
          <div className="page-bones__column">
            <Bone className="page-bones__figure" />
            {ARTICLE_LINES.slice(0, 11).map((w, i) => (
              <Line key={i} size="small" w={w} />
            ))}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="page-bones">
      <Line size="title" w="55%" />
      {PAGE_PARAGRAPHS.map((lines, p) => (
        <div key={p} className="page-bones__paragraph">
          {lines.map((w, i) => (
            <Line key={i} w={w} />
          ))}
        </div>
      ))}
      <div className="page-bones__list">
        {PAGE_LIST.map((w, i) => (
          <div key={i} className="page-bones__item">
            <Bone className="page-bones__dot" />
            <Line w={w} />
          </div>
        ))}
      </div>
    </div>
  );
}

const SHEET_COLUMNS = 8;
const SHEET_ROWS = 34;
/** The filled part of the sheet: a table in its top left corner. */
const DATA_COLUMNS = 5;
const DATA_ROWS = 11;
const TEXT_WIDTHS = ["70%", "45%", "85%", "60%"];

/**
 * A spreadsheet grid: a row of column letters, a column of row numbers and a
 * table of values in its top left corner. Fills its parent and is clipped at
 * the edge.
 */
export function SheetBones() {
  return (
    <div className="sheet-bones">
      <div className="sheet-bones__row sheet-bones__row--head">
        <span className="sheet-bones__head" />
        {times(SHEET_COLUMNS, (c) => (
          <span key={c} className="sheet-bones__head">
            <Bone className="sheet-bones__label" />
          </span>
        ))}
      </div>
      {times(SHEET_ROWS, (r) => (
        <div key={r} className="sheet-bones__row">
          <span className="sheet-bones__head">
            <Bone className="sheet-bones__label" />
          </span>
          {times(SHEET_COLUMNS, (c) => (
            <span key={c} className="sheet-bones__cell">
              {c < DATA_COLUMNS && r < DATA_ROWS ? (
                <Bone
                  className="sheet-bones__text"
                  w={TEXT_WIDTHS[(r + c * 3) % TEXT_WIDTHS.length]}
                />
              ) : null}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** PDF: a typeset page on the desk and the top of the next one below it. */
export const PdfShape: Shape = () => (
  <div className="pdf-skeleton">
    <PageBones article />
    <PageBones article />
  </div>
);

/** Word: one page on the desk, a heading, paragraphs and a list. */
export const DocxShape: Shape = () => (
  <div className="docx-skeleton">
    <PageBones />
  </div>
);

const SHEET_TABS = [0, 1, 2];

/** Spreadsheet: the formula bar (edit only), the grid and the sheet tabs. */
export const XlsxShape: Shape = (mode) => (
  <div className="xlsx-skeleton">
    {mode === "edit" ? (
      <div className="xlsx-skeleton__formula">
        <div className="xlsx-skeleton__field">
          <div className="xlsx-skeleton__ref">
            <Bone className="xlsx-skeleton__text" w={24} />
          </div>
          <span className="xlsx-skeleton__fx" />
          <div className="xlsx-skeleton__input">
            <Bone className="xlsx-skeleton__text" w="40%" />
          </div>
        </div>
      </div>
    ) : null}
    <div className="xlsx-skeleton__grid">
      <SheetBones />
    </div>
    <div className="xlsx-skeleton__tabs">
      {SHEET_TABS.map((i) => (
        <Bone
          key={i}
          className={cn(
            "xlsx-skeleton__tab",
            i === 0 && "xlsx-skeleton__tab--active",
          )}
        />
      ))}
    </div>
  </div>
);

const CSV_COLUMNS = 5;
const CSV_ROWS = 24;
const CSV_WIDTHS = ["72%", "56%", "80%", "64%", "48%"];

/** CSV: its source in edit mode, else the table with numbered rows. */
export const CsvShape: Shape = (mode) =>
  mode === "edit" ? (
    <CodeSkeleton embedded shape="csv" />
  ) : (
    <div className="csv-skeleton">
      <div className="csv-skeleton__row csv-skeleton__row--head">
        <span className="csv-skeleton__num" />
        {times(CSV_COLUMNS, (c) => (
          <span key={c} className="csv-skeleton__cell">
            <Bone
              className="csv-skeleton__name"
              w={CSV_WIDTHS[(c + 2) % CSV_WIDTHS.length]}
            />
          </span>
        ))}
      </div>
      {times(CSV_ROWS, (r) => (
        <div key={r} className="csv-skeleton__row">
          <span className="csv-skeleton__num">
            <span className="csv-skeleton__index" />
          </span>
          {times(CSV_COLUMNS, (c) => (
            <span key={c} className="csv-skeleton__cell">
              {(r + c) % 5 !== 4 ? (
                <Bone
                  className="csv-skeleton__value"
                  w={CSV_WIDTHS[(r + c) % CSV_WIDTHS.length]}
                />
              ) : null}
            </span>
          ))}
        </div>
      ))}
    </div>
  );

const SLIDE_TITLES = ["70%", "62%", "78%", "58%", "66%", "74%"];

/**
 * PowerPoint: slide thumbnails on the left, the open slide on its canvas
 * (title, bullets, a picture) in the middle, and the slide settings on the
 * right with nothing selected.
 */
export const PptxShape: Shape = () => (
  <div className="pptx-skeleton">
    <Split axis="lg" size="17rem" stacked="45%">
      <div className="pptx-skeleton__main">
        <div className="pptx-skeleton__slides">
          <div className="pptx-skeleton__list">
            {times(6, (i) => (
              <div key={i} className="pptx-skeleton__slide">
                <Bone className="pptx-skeleton__number" />
                <div
                  className={cn(
                    "pptx-skeleton__thumb",
                    i === 0 && "pptx-skeleton__thumb--selected",
                  )}
                >
                  <Bone
                    className="pptx-skeleton__thumb-title"
                    w={SLIDE_TITLES[i]}
                  />
                  <Bone className="pptx-skeleton__thumb-line" w="84%" />
                  <Bone className="pptx-skeleton__thumb-line" w="60%" />
                </div>
              </div>
            ))}
          </div>
          <Bone className="pptx-skeleton__add" />
        </div>
        <div className="pptx-skeleton__workspace">
          <div className="pptx-skeleton__canvas">
            <div className="pptx-skeleton__content">
              <Bone className="pptx-skeleton__title" w="58%" />
              <div className="pptx-skeleton__body">
                <div className="pptx-skeleton__bullets">
                  {["86%", "74%", "80%"].map((w, i) => (
                    <div key={i} className="pptx-skeleton__bullet">
                      <Bone className="pptx-skeleton__dot" />
                      <Line w={w} />
                    </div>
                  ))}
                </div>
                <Bone className="pptx-skeleton__picture" />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="pptx-skeleton__side">
        <section className="pptx-skeleton__section">
          <Line size="small" w="34%" />
          <Line size="small" w="26%" />
          <Field />
          <Field w="11rem" />
        </section>
        <section className="pptx-skeleton__section">
          <Line size="small" w="40%" />
          <Bone className="pptx-skeleton__notes" />
        </section>
        <section className="pptx-skeleton__section">
          <Line size="small" w="22%" />
          <Line w="100%" />
          <Line w="92%" />
          <Line w="60%" />
        </section>
      </div>
    </Split>
  </div>
);

/**
 * Split PDF: the drop zone for the original, the chunk size with its preset
 * sizes, and the Split button.
 */
export const ChunkPdfShape: Shape = () => (
  <div className="chunkpdf-skeleton">
    <div className="chunkpdf-skeleton__section">
      <Line size="small" w={76} />
      <div className="chunkpdf-skeleton__drop">
        <Bone className="chunkpdf-skeleton__plus" />
        <Line w={230} />
        <Line size="small" w={130} />
      </div>
    </div>
    <div className="chunkpdf-skeleton__section">
      <Line size="small" w={150} />
      <div className="chunkpdf-skeleton__sizes">
        <Field w="7rem" />
        <div className="chunkpdf-skeleton__presets">
          {times(4, (i) => (
            <Bone key={i} className="chunkpdf-skeleton__preset" />
          ))}
        </div>
      </div>
      <Line size="small" w={280} />
    </div>
    <Field w="5.5rem" />
  </div>
);
