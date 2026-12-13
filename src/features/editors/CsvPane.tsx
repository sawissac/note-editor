import * as React from "react";

import { CsvViewer } from "@/components/extend/csv-viewer";
import { mimeOf } from "@/lib/file-types";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import { type TabMode, tabsActions } from "@/store/tabs-slice";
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
 * CSV: the table in view mode — shown in the Excel viewer (the CSV becomes
 * a one-sheet workbook) — and the raw text in edit mode.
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

  // A brand-new CSV has nothing to tabulate — start it in the raw editor.
  React.useEffect(() => {
    if (mode === "view" && !text.trim()) {
      dispatch(tabsActions.modeSet({ id, mode: "edit" }));
    }
    // Only on open; later switches to an empty table are deliberate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (mode === "view") {
    return <CsvTable id={id} name={name} text={text} isDark={isDark} />;
  }
  return (
    <LazyCodeEditor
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
  );
}

/**
 * The CSV in the Excel viewer: converted to `.xlsx` bytes (in the viewer's
 * own engine), handed over as a blob URL. If the engine cannot read the CSV,
 * the plain grid shows it instead, so the table never goes blank.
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

  React.useEffect(() => {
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
  }, [text]);

  if (failed) return <CsvViewer className="h-full" data={text} search />;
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
