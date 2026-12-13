import "@/styles/hub-templates.css";

import { IconDeviceFloppy, IconFilePlus, IconTrash } from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";
import { FileIcon } from "@/lib/file-icons";
import {
  BUILTIN_TEMPLATES,
  createFromTemplate,
  deleteUserTemplate,
  listUserTemplates,
  saveTemplateFromFile,
  type Template,
  templateFileName,
  templateNameError,
} from "@/lib/templates";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { collator, getPath, getTargetFolderId } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import { HubSelect } from "@/features/workspace-hub/HubSelect";
import {
  Collapse,
  MotionItem,
  MotionList,
  Swap,
} from "@/features/workspace-hub/hub-motion";

/**
 * Workspace hub → Templates: starter files, built in (meeting notes, daily
 * journal, project brief, decision record, reading list, flowchart,
 * config) and the user's own (`@/lib/templates`). Pick one, name the new
 * file, choose its folder (the explorer's current folder by default) and
 * Create: the file is made, opened, and the hub closes. Placeholders such
 * as `{{date}}` are filled in.
 *
 * When `ui.hubFocus` is a file id (the explorer's "Save as template…"), a
 * form at the top saves that file as a new template. User templates can
 * be deleted (asks once more).
 *
 * Test ids: `templates-section-save-name-input`, `-save-button`,
 * `-save-cancel-button`, `-card-<id>-button`, `-delete-<id>-button`,
 * `-name-input`, `-folder-select`, `-create-button`, `-error-message`,
 * `-saved-message`.
 *
 * CSS: BEM blocks `hub-templates` (`src/styles/hub-templates.css`),
 * `hub-section`, `hub-form`.
 */
export function TemplatesSection() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const focus = useAppSelector((s) => s.ui.hubFocus);
  const source =
    focus && nodes[focus]?.type === "file" ? nodes[focus] : undefined;
  const [mine, setMine] = React.useState<Template[]>([]);
  const [selectedId, setSelectedId] = React.useState(BUILTIN_TEMPLATES[0].id);
  const [name, setName] = React.useState(BUILTIN_TEMPLATES[0].name);
  const [folderId, setFolderId] = React.useState<string | null>(() => {
    const s = store.getState().fs;
    return getTargetFolderId(s.nodes, s.selectedId);
  });
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [confirmId, setConfirmId] = React.useState<string | null>(null);
  const [saveName, setSaveName] = React.useState("");
  const [savedFor, setSavedFor] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const reload = React.useCallback(
    () => void listUserTemplates().then(setMine),
    [],
  );
  React.useEffect(reload, [reload]);

  // A new "Save as template" request: start from the file's base name.
  const [sourceFor, setSourceFor] = React.useState<string | undefined>();
  if (source && source.id !== sourceFor) {
    setSourceFor(source.id);
    setSaveName(source.name.replace(/\.[^.]+$/, ""));
  }

  const all = [...mine, ...BUILTIN_TEMPLATES];
  const selected = all.find((t) => t.id === selectedId) ?? BUILTIN_TEMPLATES[0];
  const folders = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "folder")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join(" / ") }))
        .sort((a, b) => collator.compare(a.path, b.path)),
    [nodes],
  );
  const target =
    folderId && nodes[folderId]?.type === "folder" ? folderId : null;

  const pick = (t: Template) => {
    setSelectedId(t.id);
    setName(t.name);
    setError(null);
  };

  const create = async (t: Template = selected, fileName: string = name) => {
    const problem = templateNameError(fileName);
    if (problem) return setError(problem);
    setBusy(true);
    await dispatch(createFromTemplate(t, fileName, target));
    setBusy(false);
    dispatch(uiActions.hubOpened(null));
  };

  const save = async () => {
    if (!source) return;
    setBusy(true);
    const t = await saveTemplateFromFile(source, saveName);
    setBusy(false);
    setSavedFor(source.id);
    setNotice(`Saved “${t.name}” as a template.`);
    reload();
    pick(t);
  };

  const renderCard = (t: Template, index: number) => (
    <MotionItem key={t.id} index={index} className="hub-templates__item">
      <m.button
        type="button"
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
        transition={glide}
        aria-pressed={t.id === selected.id}
        className={cn(
          "hub-templates__card",
          t.id === selected.id && "hub-templates__card--selected",
        )}
        onClick={() => pick(t)}
        onDoubleClick={() => void create(t, t.name)}
        data-testid={`templates-section-card-${t.id}-button`}
      >
        {t.id === selected.id ? (
          <m.span
            layoutId="templates-selected"
            className="hub-templates__focus"
            transition={glide}
          />
        ) : null}
        <span className="hub-templates__name">
          <FileIcon name={`x.${t.ext}`} />
          {t.name}
          <span className="hub-templates__ext">.{t.ext}</span>
        </span>
        <span className="hub-templates__description">{t.description}</span>
      </m.button>
      {!t.builtin ? (
        <button
          type="button"
          className="hub-templates__delete"
          aria-label={
            confirmId === t.id
              ? `Confirm deleting ${t.name}`
              : `Delete template ${t.name}`
          }
          title={
            confirmId === t.id ? "Click again to delete" : "Delete template"
          }
          onClick={async () => {
            if (confirmId !== t.id) return setConfirmId(t.id);
            await deleteUserTemplate(t.id);
            setConfirmId(null);
            if (selected.id === t.id) pick(BUILTIN_TEMPLATES[0]);
            reload();
          }}
          data-testid={`templates-section-delete-${t.id}-button`}
        >
          <Swap id={confirmId === t.id ? "confirm" : "idle"}>
            <IconTrash aria-hidden className="hub-templates__delete-icon" />
          </Swap>
        </button>
      ) : null}
    </MotionItem>
  );

  return (
    <section className="hub-section" aria-label="Templates">
      <Collapse open={!!source && savedFor !== source.id}>
        {source ? (
          <div className="hub-form__panel">
            <h2 className="hub-section__title">
              Save “{source.name}” as a template
            </h2>
            <div className="hub-form">
              <input
                className="hub-form__input"
                aria-label="Template name"
                placeholder="Template name"
                value={saveName}
                autoFocus
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void save();
                }}
                data-testid="templates-section-save-name-input"
              />
              <Button
                size="sm"
                disabled={busy}
                onClick={() => void save()}
                data-testid="templates-section-save-button"
              >
                <IconDeviceFloppy />
                Save template
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSavedFor(source.id)}
                data-testid="templates-section-save-cancel-button"
              >
                Not now
              </Button>
            </div>
            <p className="hub-section__lead">
              Its current content is copied; later edits to the file don't
              change the template. Text may use {"{{title}}"}, {"{{date}}"},{" "}
              {"{{time}}"} and {"{{weekday}}"}.
            </p>
          </div>
        ) : null}
      </Collapse>
      <Collapse open={!!notice}>
        <p
          className="hub-section__lead"
          role="status"
          data-testid="templates-section-saved-message"
        >
          {notice}
        </p>
      </Collapse>

      <div className="hub-form__panel">
        <h2 className="hub-section__title">
          New file from <Swap id={selected.id}>“{selected.name}”</Swap>
        </h2>
        <div className="hub-form">
          <input
            className="hub-form__input"
            aria-label="New file name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") void create();
            }}
            data-testid="templates-section-name-input"
          />
          <label className="hub-form__label">
            in
            <HubSelect
              className="hub-form__select"
              value={target ?? ""}
              onChange={(v) => setFolderId(v || null)}
              options={[
                { value: "", label: "Top level" },
                ...folders.map((f) => ({ value: f.id, label: f.path })),
              ]}
              testId="templates-section-folder-select"
            />
          </label>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => void create()}
            data-testid="templates-section-create-button"
          >
            <IconFilePlus />
            <Swap id={busy ? "busy" : "idle"}>
              {busy
                ? "Creating…"
                : `Create ${name.trim() ? templateFileName(name, selected.ext) : "file"}`}
            </Swap>
          </Button>
        </div>
        <Collapse open={!!error}>
          <p
            className="hub-form__error"
            role="alert"
            data-testid="templates-section-error-message"
          >
            {error}
          </p>
        </Collapse>
      </div>

      {mine.length ? (
        <>
          <h3 className="hub-section__group-title">Your templates</h3>
          <MotionList className="hub-templates">
            {mine.map(renderCard)}
          </MotionList>
        </>
      ) : null}
      <h3 className="hub-section__group-title">Built in</h3>
      <MotionList className="hub-templates">
        {BUILTIN_TEMPLATES.map((t, i) => renderCard(t, i + mine.length))}
      </MotionList>
      {!mine.length ? (
        <p className="hub-section__lead">
          Save any file as a template: right-click it in the explorer → Save as
          template.
        </p>
      ) : null}
    </section>
  );
}
