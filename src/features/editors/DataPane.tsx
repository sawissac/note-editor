import { IconAlertTriangle, IconSparkles, IconWand } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  type DataKind,
  formatData,
  parseData,
  type ParseResult,
} from "@/lib/data-formats";
import { jsonShape } from "@/lib/fake-data";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type {
  CodeEditorApi,
  EditorMarker,
} from "@/features/editors/CodeEditor";
import { FakeDataDialog } from "@/features/editors/FakeDataDialog";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

const LANGUAGE = { json: "json", yaml: "yaml", toml: "toml" } as const;

/** Re-parse at most this often while typing. */
const PARSE_DELAY = 150;

/**
 * JSON, YAML and TOML files: Monaco with the first parse error underlined
 * and a Format button. Source only — there is no preview mode.
 *
 * Plain `.json` files also get "Mock data" in the file bar
 * ({@link FakeDataDialog}): a JSON array of generated items replaces the
 * text, as one undoable edit.
 *
 * @param props.showStatus - Show the syntax-error badge in the file
 *   bar. Default `true`; API-key and `.prompt` files turn it off (Monaco
 *   still underlines JSON errors).
 * @param props.mockData - Offer "Mock data" (JSON only). Default `false`;
 *   config-like JSON (keys, prompts, keymaps) leaves it off.
 *
 * Test ids: `data-pane-source-input`, `data-pane-status-message`,
 * `data-pane-format-button`, `data-pane-mock-data-button`.
 */
export default function DataPane({
  id,
  content,
  autoFocus,
  registerSave,
  kind,
  showStatus = true,
  mockData = false,
}: PaneProps & { kind: DataKind; showStatus?: boolean; mockData?: boolean }) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const [focusOnMount] = React.useState(autoFocus);
  const apiRef = React.useRef<CodeEditorApi | null>(null);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));

  const parsed = useDeferredParse(kind, text);
  // Monaco's own JSON service already marks JSON errors.
  const markers = React.useMemo<EditorMarker[] | undefined>(
    () => (kind !== "json" && !parsed.ok ? [{ ...parsed.problem }] : undefined),
    [kind, parsed],
  );

  const [mockOpen, setMockOpen] = React.useState(false);
  const shape = React.useMemo(
    () =>
      mockOpen
        ? jsonShape(text)
        : { header: [], samples: {}, rows: 0, hasContent: false },
    // Read once per opening, not on every keystroke behind the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mockOpen],
  );

  const bar = (
    <FileBarSlot>
      {showStatus ? (
        <ParseStatus result={parsed} testId="data-pane-status-message" />
      ) : null}
      <Button
        variant="outline"
        size="sm"
        className="h-7 text-xs"
        disabled={!parsed.ok || !text.trim()}
        title="Reformat the whole file"
        data-testid="data-pane-format-button"
        onClick={() => {
          const next = formatData(kind, text);
          if (next !== null) apiRef.current?.replaceAll(next);
        }}
      >
        <IconWand className="size-3.5" />
        Format
      </Button>
      {mockData && kind === "json" ? (
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          title="Generate mock data: a JSON array of realistic sample items"
          data-testid="data-pane-mock-data-button"
          onClick={() => setMockOpen(true)}
        >
          <IconSparkles className="size-3.5" />
          Mock data
        </Button>
      ) : null}
    </FileBarSlot>
  );

  return (
    <>
      {bar}
      {mockData && kind === "json" ? (
        <FakeDataDialog
          open={mockOpen}
          onOpenChange={setMockOpen}
          fileId={id}
          format="json"
          header={shape.header}
          samples={shape.samples}
          rowCount={shape.rows}
          hasContent={shape.hasContent}
          // One undoable edit; the editor's change saves it.
          onGenerate={(json) => apiRef.current?.replaceAll(json)}
        />
      ) : null}
      <LazyCodeEditor
        path={`${id}.${kind}`}
        language={LANGUAGE[kind]}
        aria-label={`${kind.toUpperCase()} source`}
        data-testid="data-pane-source-input"
        autoFocus={focusOnMount}
        defaultValue={text}
        markers={markers}
        apiRef={apiRef}
        onChange={(value) => {
          setText(value);
          save(value);
        }}
      />
    </>
  );
}

/** Parses on a short delay so large files stay smooth while typing. */
function useDeferredParse(kind: DataKind, text: string) {
  const [result, setResult] = React.useState<ParseResult>(() =>
    parseData(kind, text),
  );
  React.useEffect(() => {
    const timer = setTimeout(
      () => setResult(parseData(kind, text)),
      PARSE_DELAY,
    );
    return () => clearTimeout(timer);
  }, [kind, text]);
  return result;
}

export function ParseStatus({
  result,
  testId,
}: {
  result: ParseResult;
  testId: string;
}) {
  // Only problems are shown; a file that parses needs no badge.
  return result.ok ? null : (
    <span
      className="text-app-error flex max-w-[22rem] items-center gap-1 truncate text-[11px]"
      title={result.problem.message}
      data-testid={testId}
    >
      <IconAlertTriangle className="size-3.5 shrink-0" />
      <span className="truncate">
        Line {result.problem.line}: {result.problem.message}
      </span>
    </span>
  );
}
