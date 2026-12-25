import "@/styles/string-builder.css";
import { IconHammer, IconWand } from "@tabler/icons-react";
import * as React from "react";

import { useShake } from "@/components/craft/use-shake";
import { Button } from "@/components/ui/button";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import type {
  CodeEditorApi,
  CompletionSource,
  EditorDecoration,
  EditorMarker,
} from "@/features/editors/CodeEditor";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import {
  completeTemplate,
  type GuidePick,
  pickTarget,
  placePick,
  restingNote,
  selectsPlainText,
} from "@/features/editors/string-builder/assist";
import { GUIDE_EXAMPLES } from "@/features/editors/string-builder/guide-content";
import type { EditTag } from "@/features/editors/string-builder/PieceEditor";
import { StringBuilderPanel } from "@/features/editors/string-builder/StringBuilderPanel";
import { useStringBuild } from "@/features/editors/string-builder/use-string-build";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { baseNameLength } from "@/lib/file-types";
import {
  formatTemplate,
  lineColumn,
  parseTemplate,
  type Span,
} from "@/lib/string-template";
import { readTagAt } from "@/lib/string-tag";
import * as ui from "@/lib/ui-styles";
import {
  BREAKPOINT,
  isCoarsePointer,
  useMediaQuery,
} from "@/lib/use-media-query";
import { createSiblingFile, saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";

/** Tags and words coloured, and problems underlined, at most. */
const MAX_DECORATIONS = 4_000;
const MAX_MARKERS = 100;

const LAST_CHOICE = "string-builder:open";
const choiceOf = (fileId: string) => `${LAST_CHOICE}:${fileId}`;

/**
 * Whether the builder shows when a file opens: as this file was left; else
 * when it holds a working tag; else, for a blank file, as the user last left
 * any file (shown the first time). An existing plain note stays plain.
 */
function startsOpen(fileId: string, text: string) {
  try {
    const own = localStorage.getItem(choiceOf(fileId));
    if (own !== null) return own === "1";
    if (!text.trim()) return localStorage.getItem(LAST_CHOICE) !== "0";
  } catch {
    // No storage: decide from the text alone.
  }
  return parseTemplate(text).tags.some((tag) => tag.kind !== "broken");
}

function rememberOpen(fileId: string, open: boolean) {
  try {
    localStorage.setItem(choiceOf(fileId), open ? "1" : "0");
    localStorage.setItem(LAST_CHOICE, open ? "1" : "0");
  } catch {
    // Per-viewer convenience only.
  }
}

/**
 * Editor for `.txt` files: plain text, with a string builder one click away.
 * While the builder is open the text is a template — pieces in double braces
 * are coloured, checked and autocompleted — and the panel on the right
 * builds it and explains how it works. The file always holds the template;
 * the result is copied, saved as a new file, or put in its place.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: whether the builder is open is remembered per file. A
 * build (the button, or ⌘/Ctrl+Enter in the text) that hits a problem
 * shakes the button and selects the problem instead. The last result
 * survives switching tabs. Format evens out spacing and spelling inside the
 * tags; it is off while there is nothing to tidy, and keeps the result.
 * The piece at the cursor is lit in the text and open as a form in the
 * panel; what is typed there goes straight into the text.
 *
 * Composition: side by side from `md`; below that the panel sits under the
 * editor.
 *
 * Test ids: `text-editor`, `string-builder-toggle-button`,
 * `string-builder-format-button`; the panel's are listed in {@link StringBuilderPanel}.
 *
 * CSS classes: BEM block `template-code` for the tags in the editor
 * (`src/styles/string-builder.css`).
 *
 * Dependencies: Monaco; change-case, date-fns and Faker through
 * `@/lib/string-functions`.
 *
 * @see {@link StringBuilderPanel}
 */
export default function StringBuilderPane({
  id,
  name,
  content,
  autoFocus,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const textRef = React.useRef(text);
  const [focusOnMount] = React.useState(autoFocus);
  const api = React.useRef<CodeEditorApi | null>(null);
  const [open, setOpen] = React.useState(() => startsOpen(id, text));
  const [selection, setSelection] = React.useState<Span>(() => ({
    start: text.length,
    end: text.length,
  }));
  const [pointed, setPointed] = React.useState<Span | null>(null);
  const [barRef, shake] = useShake<HTMLDivElement>();
  const wide = useMediaQuery(BREAKPOINT.md);
  const { build, failure, running, copies, setCopies, run, follow } =
    useStringBuild(id);
  const [restored] = React.useState(build?.serial);

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, textRef.current)),
  );

  React.useEffect(() => {
    if (failure) shake();
  }, [failure, shake]);

  const toggle = (next: boolean) => {
    setOpen(next);
    setPointed(null);
    rememberOpen(id, next);
  };

  const shownText = React.useDeferredValue(text);
  const at = React.useDeferredValue(selection);
  const template = React.useMemo(
    () => (open ? parseTemplate(shownText) : null),
    [open, shownText],
  );
  // A build can fail on what only shows when it runs (a bad date format).
  const problems = React.useMemo(() => {
    if (!template) return [];
    if (template.errors.length || failure?.template !== shownText) {
      return template.errors;
    }
    return [failure.error];
  }, [template, failure, shownText]);

  const tidy = React.useMemo(
    () => !template || formatTemplate(shownText, template) === shownText,
    [template, shownText],
  );
  const format = () => {
    const current = textRef.current;
    const next = formatTemplate(current);
    api.current?.replaceAll(next);
    follow(current, next);
    api.current?.focus();
  };

  const markers = React.useMemo<EditorMarker[]>(
    () =>
      problems.slice(0, MAX_MARKERS).map(({ start, end, message }) => {
        const from = lineColumn(shownText, start);
        return {
          line: from.line,
          column: from.column,
          endColumn: from.column + Math.max(1, end - start),
          message,
        };
      }),
    [problems, shownText],
  );
  const painted = React.useMemo<EditorDecoration[]>(
    () =>
      template
        ? [
            ...template.tags.map(({ start, end }) => ({
              start,
              end,
              className: "template-code",
            })),
            ...template.tokens.map(({ start, end, kind }) => ({
              start,
              end,
              className: `template-code__token template-code__token--kind-${kind}`,
            })),
          ].slice(0, MAX_DECORATIONS)
        : [],
    [template],
  );
  const view = React.useMemo(
    () => template && readTagAt(shownText, template, at),
    [template, shownText, at],
  );
  const decorations = React.useMemo(() => {
    const current = view
      ? [view, ...(view.repeats ? [view.repeats.close] : [])]
      : [];
    return [
      ...painted,
      ...current.map(({ start, end }) => ({
        start,
        end,
        className: "template-code__current",
      })),
      ...(pointed ? [{ ...pointed, className: "template-code__pointed" }] : []),
    ];
  }, [painted, view, pointed]);

  const saved = React.useRef<readonly string[]>([]);
  saved.current = template?.saved ?? [];
  const completions = React.useCallback<CompletionSource>(
    async (line) => completeTemplate(line, saved.current),
    [],
  );

  const reveal = React.useCallback(({ start, end }: Span) => {
    api.current?.reveal(start, end);
  }, []);

  const buildNow = () => {
    const current = textRef.current;
    if (!open) toggle(true);
    if (!current.trim()) {
      api.current?.focus();
      return;
    }
    const error = parseTemplate(current).errors[0];
    if (error) {
      shake();
      reveal(error);
      return;
    }
    run(current, copies);
  };

  const pick = React.useCallback((choice: GuidePick) => {
    const editor = api.current;
    if (!editor) return;
    const current = textRef.current;
    const { start, end, snippet } = placePick(
      current,
      parseTemplate(current),
      editor.selection(),
      choice,
    );
    editor.insertSnippet(start, end, snippet);
  }, []);

  /** The setting typed in last, while nothing else changed the text. */
  const typing = React.useRef<string | null>(null);
  const edit = React.useCallback<EditTag>((change, { key, leaves } = {}) => {
    const editor = api.current;
    if (!editor) return;
    const current = textRef.current;
    const now = readTagAt(current, parseTemplate(current), editor.selection());
    const next = now && change(now, current);
    if (!next) return;
    const field = key ? `${now.start}:${key}` : null;
    const join = field !== null && field === typing.current;
    editor.replaceRange(next.start, next.end, next.text, next.cursor, join);
    typing.current = field;
    if (leaves && !isCoarsePointer()) editor.focus();
  }, []);

  const saveAsFile = () => {
    if (!build) return;
    const base = name.slice(0, baseNameLength(name));
    void dispatch(createSiblingFile(id, `${base} result.txt`, build.text));
  };

  return (
    <>
      <FileBarSlot>
        {open ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ui.paneToolbarBtn}
            disabled={tidy}
            title="Tidy the pieces between {{ }}; your text stays as it is"
            data-testid="string-builder-format-button"
            onClick={format}
          >
            <IconWand aria-hidden />
            Format
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={ui.paneToolbarBtn}
          data-active={open || undefined}
          aria-pressed={open}
          title={open ? "Hide the string builder" : "Show the string builder"}
          data-testid="string-builder-toggle-button"
          onClick={() => toggle(!open)}
        >
          <IconHammer aria-hidden />
          String builder
        </Button>
      </FileBarSlot>
      <ResizableGroup orientation={wide ? "horizontal" : "vertical"}>
        <ResizablePanel
          id="string-builder-text"
          defaultSize="58%"
          minSize={wide ? "240px" : "120px"}
        >
          <LazyCodeEditor
            path={`${id}.txt`}
            language="plaintext"
            wordWrap
            aria-label="Text"
            data-testid="text-editor"
            placeholder={
              open
                ? "Write your text. Type {{ where something should be generated…"
                : "Start writing…"
            }
            autoFocus={focusOnMount}
            defaultValue={text}
            apiRef={api}
            decorations={decorations}
            markers={markers}
            completions={open ? completions : undefined}
            onRun={buildNow}
            onSelectionChange={({ start, end }) =>
              setSelection((last) =>
                last.start === start && last.end === end
                  ? last
                  : { start, end },
              )
            }
            onChange={(value) => {
              typing.current = null;
              textRef.current = value;
              setText(value);
              setPointed(null);
              save(value);
            }}
          />
        </ResizablePanel>
        {open ? (
          <>
            <ResizableHandle />
            <ResizablePanel
              id="string-builder-panel"
              defaultSize="42%"
              minSize={wide ? "320px" : "200px"}
            >
              <StringBuilderPanel
                canBuild={text.trim() !== ""}
                running={running}
                copies={copies}
                onCopies={setCopies}
                onBuild={buildNow}
                barRef={barRef}
                piece={{
                  view,
                  note: template && restingNote(shownText, template, at),
                  canChangeText:
                    template !== null &&
                    selectsPlainText(shownText, template, at),
                  onEdit: edit,
                }}
                guide={{
                  insertTarget: template
                    ? pickTarget(shownText, template, at, "make")
                    : "",
                  changeTarget: template
                    ? pickTarget(shownText, template, at, "change")
                    : "",
                  onPick: pick,
                }}
                build={build}
                fresh={build !== null && build.serial !== restored}
                stale={build !== null && build.template !== text}
                problems={problems}
                onPoint={setPointed}
                onShow={reveal}
                onReplace={() => {
                  if (build) api.current?.replaceAll(build.text);
                }}
                onSave={saveAsFile}
                onExample={
                  text.trim()
                    ? undefined
                    : () => pick({ kind: "code", code: GUIDE_EXAMPLES[0].code })
                }
              />
            </ResizablePanel>
          </>
        ) : null}
      </ResizableGroup>
    </>
  );
}
