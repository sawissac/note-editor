import { CodeSkeleton } from "@/features/editors/CodeSkeleton";
import {
  Bone,
  Line,
  type Shape,
  Split,
  times,
} from "@/features/editors/skeletons/parts";

/** Sheet lines: two expression tokens and an answer pill, or nothing. */
const MATH_LINES = [
  { a: 52, b: 76, answer: 58 },
  { a: 40, b: 88, answer: 74 },
  {},
  { a: 96, b: 60, answer: 46 },
  { a: 64, b: 44 },
  { a: 72, b: 96, answer: 90 },
  {},
  { a: 48, b: 52, answer: 66 },
  { a: 84, b: 36, answer: 40 },
  { a: 60, b: 70, answer: 98 },
  {},
  { a: 76, b: 48, answer: 54 },
  { a: 44, b: 80, answer: 62 },
  { a: 56, b: 92 },
  {},
  { a: 68, b: 50, answer: 78 },
];

/** Guide panel variable rows: name width, value width. */
const MATH_VARS = [
  [28, 92],
  [44, 70],
  [36, 84],
  [52, 60],
];

/**
 * Math: a sheet of expression lines with gutter numbers and answers on the
 * right. The guide panel beside it shows from the `lg` breakpoint, as the
 * pane opens it by default on wide screens.
 */
export const MathShape: Shape = () => (
  <div className="math-skeleton">
    <div className="math-skeleton__sheet">
      <div className="math-skeleton__gutter">
        {MATH_LINES.map((_, i) => (
          <div key={i} className="math-skeleton__number">
            <Bone className="math-skeleton__digit" w={i + 1 > 9 ? 12 : 8} />
          </div>
        ))}
      </div>
      <div className="math-skeleton__code">
        {MATH_LINES.map((line, i) => (
          <div key={i} className="math-skeleton__line">
            {"a" in line ? (
              <>
                <Bone className="math-skeleton__token" w={line.a} />
                <Bone
                  className="math-skeleton__token math-skeleton__token--op"
                  w={6}
                />
                <Bone className="math-skeleton__token" w={line.b} />
              </>
            ) : null}
            {"answer" in line ? (
              <Bone className="math-skeleton__answer" w={line.answer} />
            ) : null}
          </div>
        ))}
      </div>
    </div>
    <div className="math-skeleton__guide">
      <div className="math-skeleton__section">
        <Line w="30%" size="small" />
        <Bone className="math-skeleton__formula" w="62%" />
        <Line w="92%" size="small" />
        <Line w="70%" size="small" />
      </div>
      <div className="math-skeleton__section">
        <Line w="36%" size="small" />
        {MATH_VARS.map(([name, value], i) => (
          <div key={i} className="math-skeleton__var">
            <Bone className="math-skeleton__var-name" w={name} />
            <Line w={value} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** Usage › Explain rows: a pattern part and what it matches. */
const REGEX_PARTS = [
  ["44px", 130],
  ["28px", 96],
  ["56px", 120],
  ["36px", 80],
];

/**
 * Regular expression: the test text with a few highlighted matches, beside
 * the pattern field, its flags, and the open Usage and Suggestions panels.
 */
export const RegexShape: Shape = () => (
  <Split size="44%" stacked="44%">
    <CodeSkeleton embedded shape="regex" />
    <div className="regex-skeleton__side">
      <div className="regex-skeleton__pattern">
        <Line w="40%" size="small" />
        <div className="regex-skeleton__field">
          <Bone className="regex-skeleton__slash" w={6} />
          <Bone className="regex-skeleton__input" />
          <Bone className="regex-skeleton__slash" w={26} />
        </div>
        <div className="regex-skeleton__flags">
          {times(6, (i) => (
            <Bone
              key={i}
              className="regex-skeleton__flag"
              w={[62, 80, 58, 72, 64, 50][i]}
            />
          ))}
        </div>
      </div>
      <div className="regex-skeleton__panel">
        <div className="regex-skeleton__panel-head">
          <Bone className="regex-skeleton__panel-icon" />
          <Line w={44} />
          <Line w="34%" size="small" />
        </div>
        <div className="regex-skeleton__parts-head">
          <Line w={44} size="small" />
          <Line w={64} size="small" />
        </div>
        {REGEX_PARTS.map(([key, text], i) => (
          <div key={i} className="regex-skeleton__part">
            <Bone className="regex-skeleton__part-code" w={key} />
            <Line w={text} />
          </div>
        ))}
      </div>
      <div className="regex-skeleton__panel">
        <div className="regex-skeleton__panel-head">
          <Bone className="regex-skeleton__panel-icon" />
          <Line w={80} />
          <Line w="40%" size="small" />
        </div>
        <div className="regex-skeleton__tip">
          <Bone className="regex-skeleton__tip-icon" />
          <div className="regex-skeleton__tip-body">
            <Line w="50%" />
            <Line w="86%" size="small" />
          </div>
        </div>
        <div className="regex-skeleton__recipe">
          <Line w="46%" />
          <Line w="74%" size="small" />
        </div>
      </div>
    </div>
  </Split>
);

/** Chip widths for the value cluster; uneven, so it reads as a spill of values. */
const RANDOM_CHIPS = [80, 64, 96, 56, 80, 112, 64, 80, 48, 96, 72, 88];

/** The stage: value chips over the Pick dock. */
function RandomStage() {
  return (
    <div className="random-skeleton">
      <div className="random-skeleton__cluster">
        {RANDOM_CHIPS.map((w, i) => (
          <Bone key={i} className="random-skeleton__chip" w={w} />
        ))}
      </div>
      <div className="random-skeleton__dock">
        <Line w={28} size="small" />
        <div className="random-skeleton__stepper">
          <Bone className="random-skeleton__step" w={28} />
          <Bone className="random-skeleton__count" w={40} />
          <Bone className="random-skeleton__step" w={28} />
        </div>
        <Line w={36} />
        <Bone className="random-skeleton__button" />
      </div>
    </div>
  );
}

/**
 * Random picker: list source beside the stage in edit mode, and the stage
 * alone in view mode.
 */
export const RandomShape: Shape = (mode) =>
  mode === "view" ? (
    <RandomStage />
  ) : (
    <Split axis="x" side="start" size="35%">
      <CodeSkeleton embedded shape="csv" />
      <RandomStage />
    </Split>
  );

/** Flowchart: a box, an arrow, a decision diamond, a fork and boxes. */
export function Diagram() {
  return (
    <div className="mermaid-skeleton__flow">
      <Bone className="mermaid-skeleton__box" w={128} />
      <span className="mermaid-skeleton__arrow" />
      <Bone className="mermaid-skeleton__decision" />
      <div className="mermaid-skeleton__fork">
        <Bone className="mermaid-skeleton__box" w={112} />
        <Bone className="mermaid-skeleton__box" w={112} />
      </div>
      <span className="mermaid-skeleton__arrow" />
      <Bone className="mermaid-skeleton__box" w={144} />
    </div>
  );
}

/** The live preview: a diagram and the zoom island over its corner. */
function MermaidPreview() {
  return (
    <div className="mermaid-skeleton__preview">
      <Diagram />
      <div className="mermaid-skeleton__zoom">
        <Bone className="mermaid-skeleton__zoom-button" />
        <Bone className="mermaid-skeleton__zoom-level" />
        <Bone className="mermaid-skeleton__zoom-button" />
      </div>
    </div>
  );
}

/**
 * Mermaid: the source beside its live preview in edit mode, the preview
 * alone in view mode.
 */
export const MermaidShape: Shape = (mode) =>
  mode === "view" ? (
    <MermaidPreview />
  ) : (
    <Split side="start" size="50%" stacked="50%">
      <CodeSkeleton embedded shape="mermaid" />
      <MermaidPreview />
    </Split>
  );

/** `.txt` with the string builder open: the text beside the builder panel. */
export const StringBuilderShape: Shape = () => (
  <Split size="42%" stacked="42%">
    <CodeSkeleton embedded shape="text" />
    <div className="string-builder-skeleton">
      <div className="string-builder-skeleton__bar">
        <div className="string-builder-skeleton__copies">
          <Line w={40} size="small" />
          <div className="string-builder-skeleton__stepper">
            <Bone className="string-builder-skeleton__step" w={28} />
            <Bone className="string-builder-skeleton__count" w={40} />
            <Bone className="string-builder-skeleton__step" w={28} />
          </div>
        </div>
        <Bone className="string-builder-skeleton__build" />
      </div>
      <div className="string-builder-skeleton__result">
        <Line w="30%" size="small" />
        <Line w="90%" />
        <Line w="72%" />
        <Line w="60%" />
      </div>
      <div className="string-builder-skeleton__guide">
        {times(3, (i) => (
          <div key={i} className="string-builder-skeleton__card">
            <Line w={["36%", "44%", "30%"][i]} size="small" />
            <Line w="92%" />
            <Line w={["70%", "58%", "80%"][i]} />
          </div>
        ))}
      </div>
    </div>
  </Split>
);

/** Property rows of the schema table: key, type, description, remove. */
const SCHEMA_ROWS = [
  { key: 96, description: 150 },
  { key: 72, description: 120 },
  { key: 120, description: 0 },
  { key: 84, description: 136 },
  { key: 104, description: 0 },
  { key: 64, description: 110 },
];

/**
 * Schema: the builder's property table (a key with its grip, a type select,
 * a description and a remove button) over a dashed add row. The Form / JSON
 * switch sits in the file bar, so it is not drawn here.
 */
export const SchemaShape: Shape = (mode) =>
  mode === "view" ? (
    <div className="schema-skeleton">
      <div className="schema-skeleton__table">
        <div className="schema-skeleton__row schema-skeleton__row--head">
          <Line w={28} size="small" />
          <Line w={24} size="small" />
          <Line w={56} size="small" />
        </div>
        {SCHEMA_ROWS.map((row, i) => (
          <div key={i} className="schema-skeleton__row">
            <div className="schema-skeleton__cell">
              <Bone className="schema-skeleton__grip" />
              <Bone className="schema-skeleton__input" w={row.key} />
            </div>
            <div className="schema-skeleton__cell schema-skeleton__cell--type">
              <Bone className="schema-skeleton__input" w="70%" />
            </div>
            <div className="schema-skeleton__cell">
              {row.description ? (
                <Bone className="schema-skeleton__input" w={row.description} />
              ) : null}
            </div>
            <div className="schema-skeleton__cell schema-skeleton__cell--action">
              <Bone className="schema-skeleton__trash" />
            </div>
          </div>
        ))}
        <div className="schema-skeleton__add">
          <Line w={84} size="small" />
        </div>
      </div>
    </div>
  ) : (
    <CodeSkeleton embedded shape="schema" />
  );

type DiffKind = "same" | "del" | "add" | "none";

/** Each diff row: what the original and the changed side hold. */
const DIFF_ROWS: Array<[DiffKind, DiffKind]> = [
  ["same", "same"],
  ["same", "same"],
  ["del", "add"],
  ["del", "add"],
  ["none", "add"],
  ["same", "same"],
  ["same", "same"],
  ["same", "same"],
  ["del", "none"],
  ["del", "none"],
  ["same", "same"],
];
const DIFF_WIDTHS = ["38%", "62%", "46%", "70%", "54%", "28%", "66%", "42%"];

/** One side of a diff row: a line number and the line, or nothing. */
function DiffCell({ kind, w }: { kind: DiffKind; w: string }) {
  return (
    <div className={`diff-skeleton__cell diff-skeleton__cell--${kind}`}>
      {kind === "none" ? null : (
        <>
          <span className="diff-skeleton__number" />
          <Line w={w} />
        </>
      )}
    </div>
  );
}

/**
 * Rows of a side-by-side diff: a line number and text on each side, removed
 * lines tinted on the original side and added lines on the changed side.
 */
export function DiffLines() {
  return (
    <div className="diff-skeleton__rows">
      {times(DIFF_ROWS.length * 3, (i) => {
        const [left, right] = DIFF_ROWS[i % DIFF_ROWS.length];
        const w = DIFF_WIDTHS[i % DIFF_WIDTHS.length];
        // A changed line differs in length from the one it replaces.
        const changed = DIFF_WIDTHS[(i + 3) % DIFF_WIDTHS.length];
        return (
          <div key={i} className="diff-skeleton__row">
            <DiffCell kind={left} w={w} />
            <DiffCell kind={right} w={right === "add" ? changed : w} />
          </div>
        );
      })}
    </div>
  );
}

/** Diff: Original and Changed side by side in the header, over the rows. */
export const DiffShape: Shape = () => (
  <div className="diff-skeleton">
    <div className="diff-skeleton__heads">
      {(["original", "changed"] as const).map((side) => (
        <div key={side} className="diff-skeleton__head">
          <span className={`diff-skeleton__tag diff-skeleton__tag--${side}`} />
          <Bone className="diff-skeleton__head-icon" />
          <Line w={150} />
        </div>
      ))}
    </div>
    <DiffLines />
  </div>
);
