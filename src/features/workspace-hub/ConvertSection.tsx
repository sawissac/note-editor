import "@/styles/convert-section.css";

import { IconTransform } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/cn";
import { convertTargetsOf } from "@/lib/convert-targets";
import { FileIcon } from "@/lib/file-icons";
import { type FileKind, KIND_LABEL, kindOf } from "@/lib/file-types";
import { useAppDispatch, useAppSelector } from "@/store";
import { getDescendantIds, getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import {
  AnimatedNumber,
  MotionItem,
  MotionList,
  Rise,
} from "@/features/workspace-hub/hub-motion";

const ANYWHERE = "__anywhere__";

/**
 * Workspace hub section — batch conversion. Pick a source type (only types
 * present in the workspace that convert to something), optionally narrow
 * to one folder, tick the files, pick a target, then "Preview & convert"
 * hands them to the convert dialog (`ConvertDialog`), which checks and
 * previews each file before making the copies. The hub closes so the
 * dialog has the screen.
 *
 * Test ids: `convert-section-kind-select`, `convert-section-folder-select`,
 * `convert-section-target-select`, `convert-section-all-input`,
 * `convert-section-file-list`, `convert-section-file-<id>-input`,
 * `convert-section-empty-message`, `convert-section-start-button`.
 *
 * CSS: BEM block `convert-section` (`src/styles/convert-section.css`).
 */
export function ConvertSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);

  const kinds = React.useMemo(() => {
    const counts = new Map<FileKind, number>();
    for (const node of Object.values(nodes)) {
      if (node.type !== "file" || !convertTargetsOf(node.name).length) continue;
      const kind = kindOf(node.name);
      counts.set(kind, (counts.get(kind) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([kind, count]) => ({ kind, count, label: KIND_LABEL[kind] }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [nodes]);

  const folders = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "folder")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join(" / ") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );

  const [kind, setKind] = React.useState<FileKind | null>(null);
  const [folderId, setFolderId] = React.useState<string>(ANYWHERE);
  const [picked, setPicked] = React.useState<ReadonlySet<string>>(new Set());
  const [targetId, setTargetId] = React.useState<string | null>(null);
  const activeKind =
    kind && kinds.some((k) => k.kind === kind)
      ? kind
      : (kinds[0]?.kind ?? null);

  const files = React.useMemo(() => {
    if (!activeKind) return [];
    const scope =
      folderId !== ANYWHERE && nodes[folderId]
        ? new Set(getDescendantIds(nodes, folderId))
        : null;
    return Object.values(nodes)
      .filter(
        (n) =>
          n.type === "file" &&
          kindOf(n.name) === activeKind &&
          (!scope || scope.has(n.id)),
      )
      .map((n) => ({ node: n, path: getPath(nodes, n.parentId).join(" / ") }))
      .sort((a, b) =>
        `${a.path}/${a.node.name}`.localeCompare(`${b.path}/${b.node.name}`),
      );
  }, [nodes, activeKind, folderId]);

  // A new list starts with every file ticked.
  const listKey = `${activeKind}:${folderId}`;
  const [forList, setForList] = React.useState("");
  if (forList !== listKey) {
    setForList(listKey);
    setPicked(new Set(files.map((f) => f.node.id)));
  }

  const chosen = files.filter((f) => picked.has(f.node.id));
  const targets = files[0] ? convertTargetsOf(files[0].node.name) : [];
  const target = targets.find((t) => t.id === targetId) ?? targets[0];
  const allOn = files.length > 0 && chosen.length === files.length;

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (!kinds.length) {
    return (
      <p
        className="convert-section__empty"
        data-testid="convert-section-empty-message"
      >
        No file in this workspace converts to another format yet.
      </p>
    );
  }

  return (
    <div className="convert-section">
      <header className="convert-section__header">
        <h2 className="convert-section__title">Batch convert</h2>
        <p className="convert-section__lead">
          Convert many files of one type at once. You see a preview of each
          before the copies are made; the originals stay as they are.
        </p>
      </header>
      <div className="convert-section__controls">
        <label className="convert-section__field">
          <span className="convert-section__label">Files of type</span>
          <Select
            value={activeKind ?? undefined}
            onValueChange={(v) => {
              setKind(v as FileKind);
              setTargetId(null);
            }}
          >
            <SelectTrigger
              size="sm"
              className="convert-section__select"
              data-testid="convert-section-kind-select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((k) => (
                <SelectItem key={k.kind} value={k.kind}>
                  {k.label} ({k.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="convert-section__field">
          <span className="convert-section__label">In</span>
          <Select value={folderId} onValueChange={setFolderId}>
            <SelectTrigger
              size="sm"
              className="convert-section__select"
              data-testid="convert-section-folder-select"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANYWHERE}>Anywhere</SelectItem>
              {folders.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.path}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="convert-section__field">
          <span className="convert-section__label">Convert to</span>
          <Select
            value={target?.id}
            onValueChange={setTargetId}
            disabled={!targets.length}
          >
            <SelectTrigger
              size="sm"
              className="convert-section__select"
              data-testid="convert-section-target-select"
            >
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {targets.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>

      <div className="convert-section__list-head">
        <label className="convert-section__check">
          <input
            type="checkbox"
            className="convert-section__box"
            checked={allOn}
            disabled={!files.length}
            onChange={() =>
              setPicked(
                allOn ? new Set() : new Set(files.map((f) => f.node.id)),
              )
            }
            data-testid="convert-section-all-input"
          />
          <AnimatedNumber value={chosen.length} /> of{" "}
          <AnimatedNumber value={files.length} /> selected
        </label>
      </div>
      {files.length ? (
        <MotionList
          key={`${activeKind}:${folderId}`}
          className="convert-section__list"
          testId="convert-section-file-list"
        >
          {files.map(({ node, path }, index) => (
            <MotionItem key={node.id} index={index}>
              <label
                className={cn(
                  "convert-section__row",
                  picked.has(node.id) && "convert-section__row--picked",
                )}
              >
                <input
                  type="checkbox"
                  className="convert-section__box"
                  checked={picked.has(node.id)}
                  onChange={() => toggle(node.id)}
                  data-testid={`convert-section-file-${node.id}-input`}
                />
                <FileIcon name={node.name} />
                <span className="convert-section__name">{node.name}</span>
                <span className="convert-section__path">
                  {path || "Top level"}
                </span>
              </label>
            </MotionItem>
          ))}
        </MotionList>
      ) : (
        <Rise>
          <p
            className="convert-section__empty"
            data-testid="convert-section-empty-message"
          >
            No such files in this folder.
          </p>
        </Rise>
      )}

      <div className="convert-section__actions">
        <Button
          size="sm"
          disabled={!chosen.length || !target}
          data-testid="convert-section-start-button"
          onClick={() => {
            if (!target) return;
            dispatch(uiActions.hubOpened(null));
            dispatch(
              uiActions.convertRequested({
                ids: chosen.map((f) => f.node.id),
                targetId: target.id,
              }),
            );
          }}
        >
          <IconTransform aria-hidden />
          Preview &amp; convert{" "}
          {chosen.length ? <AnimatedNumber value={chosen.length} /> : null}
        </Button>
      </div>
    </div>
  );
}
