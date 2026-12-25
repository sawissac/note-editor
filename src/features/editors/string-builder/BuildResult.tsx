import {
  IconAlertTriangle,
  IconArrowBarToLeft,
  IconCopy,
  IconFilePlus,
  IconSparkles,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap } from "@/components/craft/swap";
import { Button } from "@/components/ui/button";
import { PanelAction } from "@/features/editors/string-builder/PanelAction";
import type { StringBuild } from "@/features/editors/string-builder/use-string-build";
import { useSettle } from "@/features/editors/string-builder/use-settle";
import { cn } from "@/lib/cn";
import { enter, exit } from "@/lib/motion";
import type { BuiltPiece, Span, TemplateError } from "@/lib/string-template";

/** Characters and pieces put on screen; Copy always takes everything. */
const SHOWN_CHARS = 20_000;
const SHOWN_PIECES = 2_000;
/** Problems listed at once; the editor underlines them all. */
const SHOWN_PROBLEMS = 4;

/** The start of a long result, whole pieces until the limit is reached. */
function shownPieces(pieces: BuiltPiece[]) {
  const out: BuiltPiece[] = [];
  let room = SHOWN_CHARS;
  for (const piece of pieces) {
    if (room <= 0 || out.length >= SHOWN_PIECES) break;
    out.push(
      piece.text.length > room
        ? { ...piece, text: piece.text.slice(0, room) }
        : piece,
    );
    room -= piece.text.length;
  }
  return out;
}

const lineCount = (text: string) =>
  text.replace(/(\r\n|\r|\n)$/, "").split(/\r\n|\r|\n/).length;

/**
 * The built text itself. Plain text is quiet, generated pieces are tinted;
 * pointing at one lights up its tag in the editor, clicking selects it.
 * Once the template has moved on (`traceable` off) it dims and does neither.
 * Give it `key={build.serial}`: every build plays in once.
 */
const BuiltText = React.memo(function BuiltText({
  pieces,
  serial,
  traceable,
  onPoint,
  onShow,
}: {
  pieces: BuiltPiece[];
  serial: number | null;
  traceable: boolean;
  onPoint: (span: Span | null) => void;
  onShow: (span: Span) => void;
}) {
  const box = React.useRef<HTMLDivElement>(null);
  useSettle(box, serial);
  const pieceAt = (event: React.SyntheticEvent) => {
    const el = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-piece]",
    );
    return el ? pieces[Number(el.dataset.piece)]?.from : undefined;
  };
  return (
    <m.div
      ref={box}
      className="build-result__text"
      role="region"
      aria-label="Built text"
      tabIndex={0}
      data-testid="build-result-text"
      initial={serial === null ? false : { opacity: 0, y: 6 }}
      // Dimmed here, not in CSS: motion keeps its opacity on the element.
      animate={{ opacity: traceable ? 1 : 0.55, y: 0, transition: enter }}
      onPointerOver={(event) => onPoint((traceable && pieceAt(event)) || null)}
      onPointerLeave={() => onPoint(null)}
      onClick={(event) => {
        const span = traceable ? pieceAt(event) : undefined;
        // A drag that selected text is not a click on the piece.
        if (span && !window.getSelection()?.toString()) onShow(span);
      }}
    >
      {pieces.map((piece, i) =>
        piece.from ? (
          <span
            key={i}
            className="build-result__piece"
            data-piece={i}
            title={traceable ? "Show in the template" : undefined}
          >
            {piece.text}
          </span>
        ) : (
          <React.Fragment key={i}>{piece.text}</React.Fragment>
        ),
      )}
    </m.div>
  );
});

/**
 * Upper half of the string builder's panel: the problems that stop a build,
 * then the built text with its actions — or, before the first build, the
 * three steps to get there.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: owns only the "Copied" tick. A new build plays in once:
 * its generated pieces roll through random letters and settle. When the
 * template has changed since, the text dims and says so, and its pieces no
 * longer point at the template.
 *
 * Accessibility: the text is a focusable region, so it can be scrolled with
 * the keyboard; its size is announced after every build.
 *
 * Test ids: `build-result-problems-list`, `build-result-problem-<offset>-button`,
 * `build-result-text`, `build-result-size-message`,
 * `build-result-stale-message`, `build-result-copy-button`,
 * `build-result-save-button`, `build-result-replace-button`,
 * `build-result-steps-list`, `build-result-example-button`.
 *
 * CSS classes: BEM block `build-result` (`src/styles/string-builder.css`).
 *
 * Edge cases: a long result shows its first 20,000 characters; the actions
 * use all of it.
 *
 * @example
 * ```tsx
 * <BuildResult
 *   build={build}
 *   fresh
 *   stale={false}
 *   problems={template.errors}
 *   onPoint={setPointed}
 *   onShow={({ start, end }) => editor.reveal(start, end)}
 *   onReplace={replaceTemplate}
 *   onSave={saveAsFile}
 *   onExample={isBlank ? insertExample : undefined}
 * />
 * ```
 */
export function BuildResult({
  build,
  fresh,
  stale,
  problems,
  onPoint,
  onShow,
  onReplace,
  onSave,
  onExample,
}: {
  /** The last build, if there was one. */
  build: StringBuild | null;
  /** Made while this panel was open, so it plays in. */
  fresh: boolean;
  /** The template has changed since `build`. */
  stale: boolean;
  /** What stops the template from building, in the order it is written. */
  problems: readonly TemplateError[];
  /**
   * Fires when the pointer enters or leaves a generated piece.
   * @param span - its tag in the template; null outside pieces
   */
  onPoint: (span: Span | null) => void;
  /**
   * Fires on a click on a problem or a generated piece.
   * @param span - where it is in the template
   */
  onShow: (span: Span) => void;
  /** Fires when the user puts the result in place of the template. */
  onReplace: () => void;
  /** Fires when the user saves the result as a file of its own. */
  onSave: () => void;
  /** Fires on "Try an example"; without it the button is not offered. */
  onExample?: () => void;
}) {
  const [copied, setCopied] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  const pieces = React.useMemo(
    () => (build ? shownPieces(build.pieces) : []),
    [build],
  );
  const lines = React.useMemo(
    () => (build ? lineCount(build.text) : 0),
    [build],
  );
  const cut =
    build !== null &&
    pieces.reduce((sum, piece) => sum + piece.text.length, 0) <
      build.text.length;

  const copy = async () => {
    if (!build) return;
    try {
      await navigator.clipboard.writeText(build.text);
      setCopied(build.serial);
    } catch {
      setCopied(null);
    }
  };

  return (
    <section
      className={cn("build-result", stale && "build-result--stale")}
      aria-label="Result"
    >
      <AnimatePresence initial={false}>
        {problems.length ? (
          <m.div
            key="problems"
            className="build-result__problems"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1, transition: enter }}
            exit={{ height: 0, opacity: 0, transition: exit }}
          >
            <ul
              className="build-result__problem-list"
              data-testid="build-result-problems-list"
            >
              {problems.slice(0, SHOWN_PROBLEMS).map((problem) => (
                <li key={`${problem.start}-${problem.message}`}>
                  <button
                    type="button"
                    className="build-result__problem"
                    title="Show in the template"
                    data-testid={`build-result-problem-${problem.start}-button`}
                    onClick={() => onShow(problem)}
                  >
                    <IconAlertTriangle
                      className="build-result__problem-icon"
                      aria-hidden
                    />
                    {problem.message}
                  </button>
                </li>
              ))}
            </ul>
            {problems.length > SHOWN_PROBLEMS ? (
              <p className="build-result__more">
                {problems.length - SHOWN_PROBLEMS} more underlined in the text.
              </p>
            ) : null}
          </m.div>
        ) : null}
      </AnimatePresence>

      {build ? (
        <>
          <header className="build-result__header">
            <h2 className="build-result__heading">Result</h2>
            <p
              className="build-result__size"
              data-testid="build-result-size-message"
            >
              <NumberPop value={build.text.length} />{" "}
              {build.text.length === 1 ? "character" : "characters"},{" "}
              <NumberPop value={lines} /> {lines === 1 ? "line" : "lines"}
            </p>
            <p className="build-result__live" role="status">
              {fresh
                ? `Built ${build.text.length} characters on ${lines} ${lines === 1 ? "line" : "lines"}.`
                : ""}
            </p>
            <div className="build-result__actions">
              <PanelAction
                label="Copy the result"
                testId="build-result-copy-button"
                onClick={() => void copy()}
              >
                <IconSwap id={copied === build.serial ? "done" : "copy"}>
                  {copied === build.serial ? (
                    <SuccessCheck className="build-result__check" />
                  ) : (
                    <IconCopy aria-hidden />
                  )}
                </IconSwap>
              </PanelAction>
              <PanelAction
                label="Save as a new file"
                testId="build-result-save-button"
                onClick={onSave}
              >
                <IconFilePlus aria-hidden />
              </PanelAction>
              <PanelAction
                label="Replace the template with it. Undo brings it back."
                testId="build-result-replace-button"
                onClick={onReplace}
              >
                <IconArrowBarToLeft aria-hidden />
              </PanelAction>
            </div>
          </header>
          <AnimatePresence initial={false}>
            {stale ? (
              <m.p
                key="stale"
                className="build-result__stale"
                data-testid="build-result-stale-message"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1, transition: enter }}
                exit={{ height: 0, opacity: 0, transition: exit }}
              >
                <span className="build-result__stale-line">
                  The template has changed. Build again to update this.
                </span>
              </m.p>
            ) : null}
          </AnimatePresence>
          <BuiltText
            key={build.serial}
            pieces={pieces}
            serial={fresh ? build.serial : null}
            traceable={!stale}
            onPoint={onPoint}
            onShow={onShow}
          />
          {cut ? (
            <p className="build-result__more">
              This is the start of a long result. Copy and save use all of it.
            </p>
          ) : null}
        </>
      ) : (
        <div className="build-result__start">
          <ol
            className="build-result__steps"
            data-testid="build-result-steps-list"
          >
            <li className="build-result__step">
              Write your text in the editor.
            </li>
            <li className="build-result__step">
              Click something under Insert to put it at your cursor, or type{" "}
              {"{{"}.
            </li>
            <li className="build-result__step">
              Press Build. The finished text shows up here.
            </li>
          </ol>
          {onExample ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="build-result-example-button"
              onClick={onExample}
            >
              <IconSparkles aria-hidden />
              Try an example
            </Button>
          ) : null}
        </div>
      )}
    </section>
  );
}
