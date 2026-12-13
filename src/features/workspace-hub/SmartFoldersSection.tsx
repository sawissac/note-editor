import {
  IconFolderStar,
  IconPencil,
  IconPlus,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";
import { AnimatePresence } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { HubFileList } from "@/features/workspace-hub/HubFileList";
import { RuleEditor } from "@/features/workspace-hub/RuleEditor";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import { cn } from "@/lib/cn";
import {
  BUILTIN_SMART_FOLDERS,
  describeRule,
  evaluateRule,
  isBuiltinSmartFolder,
  ruleNeedsScan,
} from "@/lib/smart-folders";
import { useAppDispatch, useAppSelector } from "@/store";
import { EMPTY_RULE, metaActions, type SmartFolder } from "@/store/meta-slice";
import {
  AnimatedNumber,
  NavPill,
  Pulse,
  Rise,
  Swap,
} from "@/features/workspace-hub/hub-motion";

/**
 * Workspace hub → Smart folders: virtual views such as "Recently edited",
 * "Unlinked notes" or "All PDFs" (built in), plus the user's own, each
 * defined by a rule (`@/lib/smart-folders`). The left column lists them
 * with live counts; the right shows the picked one's files, or the rule
 * editor ({@link RuleEditor}) for a new or edited folder. Built-in views
 * can be copied into an editable folder but not changed.
 *
 * `ui.hubFocus` set to a smart folder id (the palette's "Open smart
 * folder") picks it on open.
 *
 * Test ids: `smart-folders-section-item-<id>-button`,
 * `smart-folders-section-new-button`, `-edit-button`, `-copy-button`,
 * `-delete-button`, `-delete-confirm-button`, `-description-message`;
 * file lists `smart-folders-section-files-*`.
 *
 * CSS: BEM blocks `hub-section`, `hub-nav`, `hub-form`, `hub-files`.
 */
export function SmartFoldersSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const custom = useAppSelector((s) => s.meta.smartFolders);
  const focus = useAppSelector((s) => s.ui.hubFocus);
  const scan = useWorkspaceScan();
  const all = React.useMemo(
    () => [...BUILTIN_SMART_FOLDERS, ...custom],
    [custom],
  );
  const [selected, setSelected] = React.useState<string>(
    focus && all.some((f) => f.id === focus) ? focus : all[0].id,
  );
  const [editing, setEditing] = React.useState<SmartFolder | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  // A palette jump while the section is already open.
  React.useEffect(() => {
    if (focus && all.some((f) => f.id === focus)) {
      setSelected(focus);
      setEditing(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const results = React.useMemo(() => {
    const ctx = { nodes, fileTags, scan };
    return new Map(all.map((f) => [f.id, evaluateRule(f.rule, ctx)]));
  }, [all, nodes, fileTags, scan]);

  const sizes = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, facts] of scan?.files ?? []) map.set(id, facts.size);
    return map;
  }, [scan]);

  const current = all.find((f) => f.id === selected) ?? all[0];
  const builtin = isBuiltinSmartFolder(current.id);
  const waiting = !scan && ruleNeedsScan(current.rule);

  const pick = (id: string) => {
    setSelected(id);
    setEditing(null);
    setConfirmDelete(false);
  };

  const renderItem = (f: SmartFolder) => {
    const count = results.get(f.id)?.length ?? 0;
    const pending = !scan && ruleNeedsScan(f.rule);
    return (
      <button
        key={f.id}
        type="button"
        className={cn(
          "hub-nav",
          f.id === current.id && !editing && "hub-nav--selected",
        )}
        aria-current={f.id === current.id || undefined}
        onClick={() => pick(f.id)}
        data-testid={`smart-folders-section-item-${f.id}-button`}
      >
        {f.id === current.id && !editing ? (
          <NavPill layoutId="smart-folders-pill" />
        ) : null}
        {isBuiltinSmartFolder(f.id) ? (
          <IconSparkles aria-hidden className="hub-nav__icon" />
        ) : (
          <IconFolderStar aria-hidden className="hub-nav__icon" />
        )}
        <span className="hub-nav__label">{f.name}</span>
        <span className="hub-nav__count">
          {pending ? "…" : <AnimatedNumber value={count} />}
        </span>
      </button>
    );
  };

  return (
    <section className="hub-section" aria-label="Smart folders">
      <div className="hub-section__columns">
        <nav className="hub-section__side" aria-label="Smart folders">
          <h3 className="hub-section__group-title">Built in</h3>
          {BUILTIN_SMART_FOLDERS.map(renderItem)}
          <h3 className="hub-section__group-title">Yours</h3>
          <AnimatePresence initial={false}>
            {custom.map((f) => (
              <Rise key={f.id} layout="position">
                {renderItem(f)}
              </Rise>
            ))}
          </AnimatePresence>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setConfirmDelete(false);
              setEditing({
                id: crypto.randomUUID(),
                name: "",
                rule: { ...EMPTY_RULE },
              });
            }}
            data-testid="smart-folders-section-new-button"
          >
            <IconPlus />
            New smart folder
          </Button>
        </nav>
        <AnimatePresence mode="wait" initial={false}>
          <Rise
            key={editing ? `edit-${editing.id}` : current.id}
            className="hub-section"
          >
            {editing ? (
              <RuleEditor
                key={editing.id}
                initial={editing}
                onCancel={() => setEditing(null)}
                onSave={(folder) => {
                  dispatch(metaActions.smartFolderSaved(folder));
                  setEditing(null);
                  setSelected(folder.id);
                }}
              />
            ) : (
              <>
                <div className="hub-section__head">
                  <h2 className="hub-section__title">{current.name}</h2>
                  {builtin ? (
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() =>
                        setEditing({
                          id: crypto.randomUUID(),
                          name: `${current.name} (copy)`,
                          rule: { ...current.rule },
                        })
                      }
                      data-testid="smart-folders-section-copy-button"
                    >
                      <IconPlus />
                      Copy as my own
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setEditing(current)}
                        data-testid="smart-folders-section-edit-button"
                      >
                        <IconPencil />
                        Edit
                      </Button>
                      <Swap id={confirmDelete ? "confirm" : "idle"}>
                        {confirmDelete ? (
                          <Button
                            size="xs"
                            variant="destructive"
                            onClick={() => {
                              dispatch(
                                metaActions.smartFolderDeleted(current.id),
                              );
                              setConfirmDelete(false);
                              setSelected(all[0].id);
                            }}
                            data-testid="smart-folders-section-delete-confirm-button"
                          >
                            <IconTrash />
                            Delete “{current.name}”?
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            variant="ghost"
                            onClick={() => setConfirmDelete(true)}
                            data-testid="smart-folders-section-delete-button"
                          >
                            <IconTrash />
                            Delete
                          </Button>
                        )}
                      </Swap>
                    </>
                  )}
                </div>
                <p
                  className="hub-section__lead"
                  data-testid="smart-folders-section-description-message"
                >
                  {describeRule(current.rule, nodes, tags)}. Files stay where
                  they are — this is a view.
                </p>
                {waiting ? (
                  <Pulse
                    label="Reading the workspace…"
                    testId="smart-folders-section-loading-message"
                  />
                ) : (
                  <HubFileList
                    ids={results.get(current.id) ?? []}
                    sizes={sizes}
                    testId={`smart-folders-section-files-${current.id.replace(/\W+/g, "-")}`}
                    empty="No file fits this smart folder right now."
                  />
                )}
              </>
            )}
          </Rise>
        </AnimatePresence>
      </div>
    </section>
  );
}
