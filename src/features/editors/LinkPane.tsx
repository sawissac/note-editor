import "@/styles/link-pane.css";
import {
  IconAlertTriangle,
  IconArrowDown,
  IconCheck,
  IconPencil,
  IconPlus,
  IconWand,
  IconX,
} from "@tabler/icons-react";
import { Search } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { convertedName } from "@/lib/convert-targets";
import { FileIcon } from "@/lib/file-icons";
import {
  type LinkDoc,
  type LinkTargetFormat,
  canBeSource,
  canGenerate,
  convertIdOf,
  isLinkable,
  LINKABLE_EXTENSIONS,
  linkFormat,
  parseLink,
  serializeLink,
  targetFormatsOf,
} from "@/lib/link-doc";
import type { TargetPlan } from "@/lib/link-run";
import * as ui from "@/lib/ui-styles";
import { addFileWithContent, openFile, saveContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";

type Slot = "source" | "targets";

/** A live, linkable file node — deleted or renamed-away picks drop out. */
function useLinkNode(id: string | null) {
  return useAppSelector((s) => {
    const node = id ? s.fs.nodes[id] : undefined;
    return node && node.type === "file" && isLinkable(node.name)
      ? node
      : undefined;
  });
}

/**
 * Editor for `.link` files. Pick one source file and any number of target
 * files it can generate (data files feed one another, `.math` writes `.md`,
 * `.md` writes `.md` copies, `.calendar` writes `.md` / `.csv` / `.mermaid`
 * — see `link-doc.ts`); whenever the source
 * changes, every target is re-written from it, converted to the target's
 * own format (see `link-sync.ts` — this runs
 * whether or not the `.link` file is open). Each target shows whether it is up
 * to date or why it cannot be generated.
 *
 * Test ids: `link-pane-picker`, `link-pane-source-slot-button`,
 * `link-pane-targets-slot-button`, `link-pane-source-clear-button`,
 * `link-pane-search-input`, `link-pane-option-<fileId>`,
 * `link-pane-new-<format>-button`, `link-pane-done-button`,
 * `link-pane-cancel-button`, `link-pane-missing-message`,
 * `link-pane-view`, `link-pane-summary-message`,
 * `link-pane-change-button`,
 * `link-pane-open-source-button`, `link-pane-target-list`,
 * `link-pane-target-row-<fileId>`, `link-pane-open-<fileId>-button`,
 * `link-pane-remove-<fileId>-button`.
 */
export default function LinkPane({ id, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const [doc, setDoc] = React.useState<LinkDoc>(() =>
    parseLink(typeof content === "string" ? content : ""),
  );
  const persist = React.useCallback(
    (next: LinkDoc) => {
      setDoc(next);
      void dispatch(saveContent(id, serializeLink(next)));
    },
    [dispatch, id],
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeLink(doc))),
  );

  const nodes = useAppSelector((s) => s.fs.nodes);
  const source = useLinkNode(doc.source);
  const targets = React.useMemo(
    () =>
      doc.targets
        .map((t) => nodes[t])
        .filter(
          (n): n is FsNode =>
            Boolean(n) && n!.type === "file" && isLinkable(n!.name),
        ),
    [doc.targets, nodes],
  );
  const missing =
    Boolean(doc.source && !source) || targets.length < doc.targets.length;
  const [picking, setPicking] = React.useState(false);

  if (picking || !source || targets.length === 0) {
    return (
      <LinkPicker
        initialSource={source?.id ?? null}
        initialTargets={targets.map((t) => t.id)}
        missing={missing}
        onCancel={
          source && targets.length ? () => setPicking(false) : undefined
        }
        onDone={(next) => {
          setPicking(false);
          persist(next);
        }}
      />
    );
  }
  return (
    <LinkView
      source={source}
      targets={targets}
      onRemove={(targetId) =>
        persist({
          source: source.id,
          targets: targets.map((t) => t.id).filter((t) => t !== targetId),
        })
      }
      onChangeFiles={() => setPicking(true)}
    />
  );
}

/* ───────────────────────────── Plan ───────────────────────────── */

type Plan =
  | { status: "loading" }
  | { status: "ready"; targets: Record<string, TargetPlan> };

function usePlan(source: FsNode, targets: FsNode[]) {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const [plan, setPlan] = React.useState<Plan>({ status: "loading" });
  // `updatedAt` moves on every save, so edits in another tab show up here;
  // names count too — a rename can change a target's format.
  const key = [source, ...targets]
    .map((n) => `${n.id}:${n.name}:${n.updatedAt}`)
    .join("|");
  const pathRef = React.useRef((fileId: string) =>
    getPath(nodes, fileId).join("/"),
  );
  pathRef.current = (fileId: string) => getPath(nodes, fileId).join("/");

  React.useEffect(() => {
    let live = true;
    import("@/lib/link-run")
      .then(({ buildPlan }) => buildPlan(source, targets, pathRef.current))
      .then((result) => live && setPlan({ status: "ready", targets: result }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // `key` stands in for `source` / `targets` (fresh objects each render).
  }, [key]);

  return { plan, pathOf: pathRef.current };
}

/* ───────────────────────────── View ───────────────────────────── */

function LinkView({
  source,
  targets,
  onRemove,
  onChangeFiles,
}: {
  source: FsNode;
  targets: FsNode[];
  onRemove: (targetId: string) => void;
  onChangeFiles: () => void;
}) {
  const dispatch = useAppDispatch();
  const { plan, pathOf } = usePlan(source, targets);

  const ready = plan.status === "ready";
  const planned = ready ? targets.map((t) => plan.targets[t.id]) : [];
  const changed = planned.filter((p) => p?.status === "changed").length;
  const failed = planned.filter((p) => p?.status === "error").length;

  // Targets are re-written in the background (link-sync.ts) as soon as
  // the source changes, so "changed" only lasts until that run lands.
  const summary = !ready
    ? "Checking…"
    : changed
      ? "Generating…"
      : failed
        ? `${failed} can't be generated`
        : "All up to date";

  return (
    <div className="link-pane" data-testid="link-pane-view">
      <FileBarSlot>
        <span
          className={cn(
            "link-pane__summary",
            ready && failed > 0 && "link-pane__summary--error",
          )}
          data-testid="link-pane-summary-message"
        >
          {summary}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={ui.paneToolbarBtn}
          title="Pick other files"
          data-testid="link-pane-change-button"
          onClick={onChangeFiles}
        >
          <IconPencil />
          Files
        </Button>
      </FileBarSlot>

      <div className="link-pane__body">
        <section className="link-pane__section">
          <h2 className="link-pane__label">Source</h2>
          <div className="link-pane__file link-pane__file--source">
            <button
              type="button"
              className="link-pane__file-main"
              title={`Open ${pathOf(source.id)}`}
              data-testid="link-pane-open-source-button"
              onClick={() => dispatch(openFile(source.id))}
            >
              <FileIcon name={source.name} />
              <span className="link-pane__file-path">{pathOf(source.id)}</span>
            </button>
            <FormatBadge name={source.name} />
          </div>
        </section>

        <IconArrowDown aria-hidden className="link-pane__arrow" />

        <section className="link-pane__section">
          <h2 className="link-pane__label">
            Generates {targets.length} file{targets.length === 1 ? "" : "s"}
          </h2>
          <ul className="link-pane__list" data-testid="link-pane-target-list">
            {targets.map((target) => (
              <li
                key={target.id}
                className="link-pane__file"
                data-testid={`link-pane-target-row-${target.id}`}
              >
                <button
                  type="button"
                  className="link-pane__file-main"
                  title={`Open ${pathOf(target.id)}`}
                  data-testid={`link-pane-open-${target.id}-button`}
                  onClick={() => dispatch(openFile(target.id))}
                >
                  <FileIcon name={target.name} />
                  <span className="link-pane__file-path">
                    {pathOf(target.id)}
                  </span>
                </button>
                <FormatBadge name={target.name} />
                <TargetStatus
                  plan={ready ? plan.targets[target.id] : undefined}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="link-pane__remove"
                  aria-label={`Stop generating ${target.name}`}
                  title={`Stop generating ${target.name} (the file is kept)`}
                  data-testid={`link-pane-remove-${target.id}-button`}
                  onClick={() => onRemove(target.id)}
                >
                  <IconX className="link-pane__icon" />
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <p className="link-pane__hint">
          <IconWand aria-hidden className="link-pane__icon" />
          Targets regenerate automatically whenever {source.name} changes —
          edits made to a target by hand are replaced on the next change.
        </p>
      </div>
    </div>
  );
}

function FormatBadge({ name }: { name: string }) {
  const format = linkFormat(name);
  return format ? <span className="link-pane__format">.{format}</span> : null;
}

function TargetStatus({ plan }: { plan: TargetPlan | undefined }) {
  if (!plan) return <span className="link-pane__status">…</span>;
  if (plan.status === "same") {
    return (
      <span className="link-pane__status link-pane__status--same">
        <IconCheck aria-hidden className="link-pane__icon" />
        up to date
      </span>
    );
  }
  if (plan.status === "error") {
    return (
      <span
        className="link-pane__status link-pane__status--error"
        title={plan.message}
      >
        <IconAlertTriangle aria-hidden className="link-pane__icon" />
        <span className="link-pane__status-text">{plan.message}</span>
      </span>
    );
  }
  return (
    <span
      className="link-pane__status"
      title={`A run adds ${plan.added} line${plan.added === 1 ? "" : "s"} and removes ${plan.removed}`}
    >
      <span className="link-pane__count link-pane__count--added">
        +{plan.added}
      </span>
      <span className="link-pane__count link-pane__count--removed">
        −{plan.removed}
      </span>
    </span>
  );
}

/* ───────────────────────────── Picker ───────────────────────────── */

const SLOT_LABEL: Record<Slot, string> = {
  source: "Source",
  targets: "Generate",
};

/**
 * Name a new target of `format` takes next to `source`; a copy in the
 * source's own format (`notes.md` → `notes-copy.md`) gets a suffix.
 */
function newTargetName(source: FsNode, format: LinkTargetFormat) {
  if (format === "env") return ".env";
  const name = convertedName(source.name, convertIdOf(format));
  if (format !== "md" || name.toLowerCase() !== source.name.toLowerCase()) {
    return name;
  }
  return name.replace(/\.md$/i, "-copy.md");
}

/**
 * One card: a Source slot and a Generate slot over a single list of
 * linkable files. With Source highlighted a click picks the source (then
 * moves on to Generate, dropping targets it can't write); with Generate
 * highlighted the list narrows to what the source can generate, and clicks
 * add and remove targets. Below
 * the slots, one-click buttons create a missing target next to the source.
 */
function LinkPicker({
  initialSource,
  initialTargets,
  missing,
  onCancel,
  onDone,
}: {
  initialSource: string | null;
  initialTargets: string[];
  missing: boolean;
  onCancel?: () => void;
  onDone: (doc: LinkDoc) => void;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const [source, setSource] = React.useState(initialSource);
  const [targets, setTargets] = React.useState(initialTargets);
  const [active, setActive] = React.useState<Slot>(
    initialSource ? "targets" : "source",
  );
  const [query, setQuery] = React.useState("");

  const files = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && isLinkable(n.name))
        .map((node) => ({ node, path: getPath(nodes, node.id).join("/") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );
  const sourceNode = source ? nodes[source] : undefined;
  const needle = query.trim().toLowerCase();
  const shown = files.filter(
    (f) =>
      (!needle || f.path.toLowerCase().includes(needle)) &&
      (active === "source"
        ? // Picking the source: only files that generate something (and
          // the picks already made, so they stay visible).
          canBeSource(f.node.name) ||
          f.node.id === source ||
          targets.includes(f.node.id)
        : // Picking targets: only what the source can generate (and the source).
          !sourceNode ||
          f.node.id === source ||
          canGenerate(sourceNode.name, f.node.name)),
  );

  const choose = (fileId: string) => {
    if (fileId === source) {
      setSource(null);
      setActive("source");
      return;
    }
    if (active === "source") {
      const name = nodes[fileId]?.name ?? "";
      setSource(fileId);
      setTargets((prev) =>
        prev.filter(
          (t) => t !== fileId && canGenerate(name, nodes[t]?.name ?? ""),
        ),
      );
      setActive("targets");
      return;
    }
    setTargets((prev) =>
      prev.includes(fileId)
        ? prev.filter((t) => t !== fileId)
        : [...prev, fileId],
    );
  };

  /** Picks the sibling with that name, or creates it (empty) first. */
  const addNew = async (format: LinkTargetFormat) => {
    if (!sourceNode) return;
    const name = newTargetName(sourceNode, format);
    const existing = Object.values(nodes).find(
      (n) =>
        n.type === "file" &&
        n.parentId === sourceNode.parentId &&
        n.name.toLowerCase() === name.toLowerCase(),
    );
    const node =
      existing ??
      (await dispatch(
        addFileWithContent(name, sourceNode.parentId, "", { open: false }),
      ));
    if (node.id === sourceNode.id) return;
    setTargets((prev) => (prev.includes(node.id) ? prev : [...prev, node.id]));
    setActive("targets");
  };

  const newFormats = sourceNode
    ? targetFormatsOf(linkFormat(sourceNode.name)).filter((format) => {
        const name = newTargetName(sourceNode, format).toLowerCase();
        return !Object.values(nodes).some(
          (n) =>
            n.type === "file" &&
            n.parentId === sourceNode.parentId &&
            n.name.toLowerCase() === name &&
            (n.id === sourceNode.id || targets.includes(n.id)),
        );
      })
    : [];

  const ready = Boolean(
    sourceNode &&
    targets.length &&
    targets.every((t) => canGenerate(sourceNode.name, nodes[t]?.name ?? "")),
  );
  const done = () => ready && onDone({ source, targets });

  return (
    <div className="link-picker" data-testid="link-pane-picker">
      <div className="link-picker__card">
        <header className="link-picker__head">
          <IconWand aria-hidden className="link-picker__head-icon" />
          <h2 className="link-picker__title">Generate files</h2>
          <span className="link-picker__filter">{LINKABLE_EXTENSIONS}</span>
        </header>

        {missing ? (
          <p
            className="link-picker__notice"
            data-testid="link-pane-missing-message"
          >
            A file picked here was deleted or renamed to another type.
          </p>
        ) : null}

        <div className="link-picker__slots">
          <div
            className={cn(
              "link-picker__slot",
              active === "source" && "link-picker__slot--active",
            )}
          >
            <button
              type="button"
              className="link-picker__slot-main"
              aria-pressed={active === "source"}
              title="Pick the file to generate from"
              data-testid="link-pane-source-slot-button"
              onClick={() => setActive("source")}
            >
              <span className="link-picker__slot-label link-picker__slot-label--source">
                {SLOT_LABEL.source}
              </span>
              {sourceNode ? (
                <span className="link-picker__slot-file">
                  <FileIcon name={sourceNode.name} />
                  <span className="link-picker__slot-name">
                    {sourceNode.name}
                  </span>
                </span>
              ) : (
                <span className="link-picker__slot-empty">
                  Pick one file below
                </span>
              )}
            </button>
            {sourceNode ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                className="link-picker__slot-clear"
                aria-label="Clear the source file"
                data-testid="link-pane-source-clear-button"
                onClick={() => {
                  setSource(null);
                  setActive("source");
                }}
              >
                <IconX className="link-picker__icon" />
              </Button>
            ) : null}
          </div>
          <IconArrowDown aria-hidden className="link-picker__slots-arrow" />
          <div
            className={cn(
              "link-picker__slot",
              active === "targets" && "link-picker__slot--active",
            )}
          >
            <button
              type="button"
              className="link-picker__slot-main"
              aria-pressed={active === "targets"}
              title="Pick the files to generate"
              data-testid="link-pane-targets-slot-button"
              onClick={() => setActive("targets")}
            >
              <span className="link-picker__slot-label link-picker__slot-label--targets">
                {SLOT_LABEL.targets}
              </span>
              {targets.length ? (
                <span className="link-picker__slot-name">
                  {targets.length} file{targets.length === 1 ? "" : "s"}
                </span>
              ) : (
                <span className="link-picker__slot-empty">
                  Pick one or more files below
                </span>
              )}
            </button>
          </div>
        </div>

        {newFormats.length ? (
          <div className="link-picker__new">
            <span className="link-picker__new-label">New target</span>
            {newFormats.map((format) => (
              <Button
                key={format}
                type="button"
                variant="outline"
                size="xs"
                className="link-picker__new-button"
                title={`Create ${newTargetName(sourceNode!, format)} next to ${sourceNode!.name} and generate it`}
                data-testid={`link-pane-new-${format}-button`}
                onClick={() => void addNew(format)}
              >
                <IconPlus className="link-picker__icon" />
                {newTargetName(sourceNode!, format)}
              </Button>
            ))}
          </div>
        ) : null}

        <div className="link-picker__search">
          <Input
            icon={Search}
            value={query}
            placeholder="Filter files…"
            aria-label="Filter files"
            data-testid="link-pane-search-input"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if (shown.length === 1) choose(shown[0]!.node.id);
              else if (ready) done();
            }}
          />
        </div>

        <ul
          className="link-picker__list"
          aria-label={
            active === "source" ? "Files to generate from" : "Files to generate"
          }
        >
          {shown.length === 0 ? (
            <li className="link-picker__empty">
              {files.length === 0
                ? "No .env, .json, .toml, .yaml, .yml, .math, .md or .calendar files yet."
                : "No matching files."}
            </li>
          ) : (
            shown.map(({ node, path }) => {
              const role: Slot | null =
                node.id === source
                  ? "source"
                  : targets.includes(node.id)
                    ? "targets"
                    : null;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    aria-pressed={role !== null}
                    className={cn(
                      "link-picker__option",
                      role && "link-picker__option--picked",
                    )}
                    data-testid={`link-pane-option-${node.id}`}
                    onClick={() => choose(node.id)}
                  >
                    {active === "targets" && node.id !== source ? (
                      <span
                        aria-hidden
                        className={cn(
                          "link-picker__check",
                          role && "link-picker__check--on",
                        )}
                      >
                        {role ? (
                          <IconCheck className="link-picker__icon" />
                        ) : null}
                      </span>
                    ) : null}
                    <FileIcon name={node.name} />
                    <span className="link-picker__option-path">{path}</span>
                    {role ? (
                      <span
                        className={cn(
                          "link-picker__option-tag",
                          `link-picker__option-tag--${role}`,
                        )}
                      >
                        {SLOT_LABEL[role]}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <footer className="link-picker__foot">
          <span className="link-picker__hint">
            {ready
              ? "Ready — press Done."
              : active === "source"
                ? "Click the file to generate from."
                : "Click every file to generate."}
          </span>
          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={ui.ghostBtn}
              data-testid="link-pane-cancel-button"
              onClick={onCancel}
            >
              Cancel
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            className={ui.solidBtn}
            disabled={!ready}
            data-testid="link-pane-done-button"
            onClick={done}
          >
            <IconCheck className="link-picker__icon" />
            Done
          </Button>
        </footer>
      </div>
    </div>
  );
}
