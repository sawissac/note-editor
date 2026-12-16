import { IconSparkles } from "@tabler/icons-react";
import Papa from "papaparse";
import * as React from "react";

import { CsvViewer } from "@/components/extend/csv-viewer";
import { Button } from "@/components/ui/button";
import { mimeOf } from "@/lib/file-types";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import { type TabMode, tabsActions } from "@/store/tabs-slice";
import { FakeDataDialog } from "@/features/editors/FakeDataDialog";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { PaneSkeleton } from "@/features/editors/PaneSkeleton";
import {
  type PaneProps,
  useDocumentDark,
  useSaveHandler,
} from "@/features/editors/pane-context";

// The Excel viewer and its spreadsheet engine: fetched only when a table is
// shown, never for the raw editor.
const XlsxViewerPreview = React.lazy(() =>
  import("@/components/extend/xlsx-viewer").then((m) => ({
    default: m.XlsxViewerPreview,
  })),
);

/**
 * The header row, the first data row's values by name (to guess kinds),
 * and how many data rows follow.
 */
function csvShape(text: string) {
  // Only the first two records are parsed; the rest are counted by line,
  // which is instant even on a 50,000-row file (a quoted line break counts
  // twice — fine for the dialog's "replaces N rows").
  const [header = [], first = []] = Papa.parse<string[]>(text, {
    preview: 2,
  }).data;
  const samples = Object.fromEntries(
    header.map((name, i) => [name.trim(), first[i]]),
  );
  let lines = 0;
  for (let i = text.indexOf("\n"); i !== -1; i = text.indexOf("\n", i + 1)) {
    lines += 1;
  }
  if (text && !text.endsWith("\n")) lines += 1;
  return { header, samples, rows: Math.max(0, lines - 1) };
}

/**
 * Past this many characters (~15,000 typical rows) the table view uses the
 * plain grid: it draws on a canvas and only the rows on screen, where the
 * Excel viewer would build a whole workbook cell by cell first.
 */
const LARGE_CSV_CHARS = 1_000_000;

/**
 * CSV: the table in view mode — shown in the Excel viewer (the CSV becomes
 * a one-sheet workbook) — and the raw text in edit mode. "Mock data" in the
 * file bar fills the file with generated rows ({@link FakeDataDialog}).
 *
 * Test ids: `csv-raw-editor`, `csv-pane-fake-data-button`.
 */
export default function CsvPane({
  id,
  name,
  content,
  isDark,
  mode,
  autoFocus,
  registerSave,
}: PaneProps & { mode: TabMode }) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const [focusOnMount] = React.useState(autoFocus);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));

  // Fake data replaces the text; the raw editor only reads its initial
  // value, so a new key remounts it with the generated rows.
  const [fakeOpen, setFakeOpen] = React.useState(false);
  const [editorKey, setEditorKey] = React.useState(0);
  const shape = React.useMemo(
    () => (fakeOpen ? csvShape(text) : { header: [], samples: {}, rows: 0 }),
    // Read once per opening, not on every keystroke behind the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fakeOpen],
  );
  const applyFake = (csv: string) => {
    setText(csv);
    // Through the debounced save, so a pending save of the old text is
    // replaced rather than landing after this one.
    save(csv);
    setEditorKey((k) => k + 1);
  };
  const fakeData = (
    <>
      {/* Sized to the button: the table view's own bar shares the file bar. */}
      <FileBarSlot fit>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          title="Generate mock data: realistic sample rows for this file"
          data-testid="csv-pane-fake-data-button"
          onClick={() => setFakeOpen(true)}
        >
          <IconSparkles className="size-3.5" />
          Mock data
        </Button>
      </FileBarSlot>
      <FakeDataDialog
        open={fakeOpen}
        onOpenChange={setFakeOpen}
        fileId={id}
        format="csv"
        header={shape.header}
        samples={shape.samples}
        rowCount={shape.rows}
        onGenerate={applyFake}
      />
    </>
  );

  // A brand-new CSV has nothing to tabulate — start it in the raw editor.
  React.useEffect(() => {
    if (mode === "view" && !text.trim()) {
      dispatch(tabsActions.modeSet({ id, mode: "edit" }));
    }
    // Only on open; later switches to an empty table are deliberate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (mode === "view") {
    return (
      <>
        {fakeData}
        <CsvTable id={id} name={name} text={text} isDark={isDark} />
      </>
    );
  }
  return (
    <>
      {fakeData}
      <LazyCodeEditor
        key={editorKey}
        path={`${id}.csv`}
        language="csv"
        aria-label="Raw CSV"
        data-testid="csv-raw-editor"
        placeholder={
          "Type comma-separated rows, e.g.\nname,role,started\nAda,Engineer,2021-03-01"
        }
        autoFocus={focusOnMount}
        defaultValue={text}
        onChange={(value) => {
          setText(value);
          save(value);
        }}
      />
    </>
  );
}

/**
 * The CSV in the Excel viewer: converted to `.xlsx` bytes (in the viewer's
 * own engine), handed over as a blob URL. If the engine cannot read the CSV,
 * or the file is large ({@link LARGE_CSV_CHARS}), the plain grid shows it
 * instead, so the table never goes blank or freezes the app.
 */
function CsvTable({
  id,
  name,
  text,
  isDark,
}: {
  id: string;
  name: string;
  text: string;
  isDark: boolean;
}) {
  const [dark, setDark] = useDocumentDark(isDark);
  const [url, setUrl] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState(false);
  const large = text.length > LARGE_CSV_CHARS;

  React.useEffect(() => {
    if (large) return;
    let current = true;
    let made: string | null = null;
    setFailed(false);
    import("@/lib/csv-workbook")
      .then(({ csvToXlsxBytes }) => csvToXlsxBytes(text))
      .then((bytes) => {
        if (!current) return;
        made = URL.createObjectURL(
          new Blob([bytes as BlobPart], { type: mimeOf("table.xlsx") }),
        );
        setUrl(made);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [text, large]);

  if (failed || large)
    return <CsvViewer className="h-full" data={text} search />;
  if (!url) return <PaneSkeleton kind="csv" mode="view" />;
  return (
    <React.Suspense fallback={<PaneSkeleton kind="csv" mode="view" />}>
      <XlsxViewerPreview
        className="h-full"
        src={url}
        fileName={name.replace(/\.csv$/i, ".xlsx")}
        persistenceKey={`csv:${id}`}
        isDark={dark}
        onIsDarkChange={setDark}
        showUpload={false}
        showDownload={false}
      />
    </React.Suspense>
  );
}
