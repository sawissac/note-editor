import "@/styles/hub-health.css";

import { IconTrash, IconWand } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  type RefFix,
  refLabel,
  repairRefs,
  suggestTargets,
  trashedTarget,
} from "@/lib/link-repair";
import type { FileRef } from "@/lib/workspace-index";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";
import {
  HealthRow,
  HealthSection,
  plural,
} from "@/features/workspace-hub/health-parts";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import { HubSelect } from "@/features/workspace-hub/HubSelect";
import {
  AnimatedNumber,
  Collapse,
  MotionItem,
  MotionList,
  Pulse,
  Rise,
  Swap,
} from "@/features/workspace-hub/hub-motion";
import { enter, exit, glide } from "@/lib/motion";

type Item = {
  key: string;
  sourceId: string;
  ref: FileRef;
};

/** Stable key of one broken reference inside its source. */
const keyOf = (sourceId: string, ref: FileRef) =>
  `${sourceId}|${ref.via}|${ref.via === "markdown" ? ref.href : `${ref.fileId}|${ref.path}`}`;

/**
 * Broken links: every reference that points at nothing — a Markdown link
 * to a path no file has, or a board card / calendar event attachment whose
 * file is gone — grouped by the file that holds it.
 *
 * Each broken reference offers the files it most likely meant (same name
 * elsewhere, renamed extension, a small typo; see `suggestTargets`) and a
 * Repair button that rewrites the link in its source (`repairRefs`, with a
 * version-history checkpoint). When the target sits in the Trash it says
 * so and points to the Trash instead. "Fix all with a single match"
 * repairs every reference that has exactly one same-name candidate.
 *
 * Test ids: `broken-links-section`, `broken-links-fix-all-button`,
 * `broken-links-status-message`, `broken-links-empty-message`,
 * `broken-links-group-<sourceId>`, `broken-links-item-<n>`,
 * `broken-links-candidate-<n>-input`, `broken-links-repair-<n>-button`,
 * `broken-links-trash-<n>-button`.
 *
 * CSS: BEM block `broken-links` (`src/styles/hub-health.css`).
 */
export function BrokenLinksSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const trash = useAppSelector((s) => s.trash.entries);
  const scan = useWorkspaceScan();
  const [picked, setPicked] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  const groups = React.useMemo(() => {
    const out = new Map<string, Item[]>();
    for (const { sourceId, ref } of scan?.broken ?? []) {
      if (!nodes[sourceId]) continue;
      const key = keyOf(sourceId, ref);
      const list = out.get(sourceId) ?? [];
      if (list.some((i) => i.key === key)) continue;
      list.push({ key, sourceId, ref });
      out.set(sourceId, list);
    }
    return [...out.entries()].sort((a, b) =>
      nodes[a[0]].name.localeCompare(nodes[b[0]].name),
    );
  }, [scan, nodes]);

  const candidates = React.useMemo(() => {
    const map = new Map<string, ReturnType<typeof suggestTargets>>();
    for (const [, items] of groups) {
      for (const item of items) {
        map.set(item.key, suggestTargets(nodes, item.ref, item.sourceId));
      }
    }
    return map;
  }, [groups, nodes]);

  const total = groups.reduce((n, [, items]) => n + items.length, 0);

  /** References with exactly one same-name candidate. */
  const sure: RefFix[] = [];
  for (const [, items] of groups) {
    for (const item of items) {
      const list = candidates.get(item.key) ?? [];
      const sameName = list.filter((c) => c.score >= 95);
      if (sameName.length === 1) {
        sure.push({
          sourceId: item.sourceId,
          ref: item.ref,
          targetId: sameName[0].id,
        });
      }
    }
  }

  const run = async (fixes: RefFix[]) => {
    if (!fixes.length) return;
    setBusy(true);
    const files = await dispatch(repairRefs(fixes));
    setBusy(false);
    setStatus(
      files
        ? `Repaired ${plural(fixes.length, "link")} in ${plural(files, "file")}.`
        : "Nothing was changed — the links may have moved since the scan.",
    );
  };

  let n = 0;
  return (
    <HealthSection
      testId="broken-links-section"
      title={
        <>
          Broken links{" "}
          {scan ? (
            <span className="health-section__count">
              <AnimatedNumber value={total} />
            </span>
          ) : null}
        </>
      }
      lead="Links and attachments that point at a file that was renamed elsewhere, moved, deleted, or never came along with an import. Pick the file each one meant and repair it — the note keeps a version you can go back to."
      actions={
        <Button
          size="xs"
          variant="outline"
          disabled={busy || sure.length === 0}
          data-testid="broken-links-fix-all-button"
          onClick={() => void run(sure)}
        >
          <IconWand />
          <Swap id={busy ? "busy" : `n${sure.length}`}>
            {busy
              ? "Repairing…"
              : `Fix all with a single match${sure.length ? ` (${sure.length})` : ""}`}
          </Swap>
        </Button>
      }
    >
      <Collapse open={!!status}>
        <p
          className="broken-links__status"
          role="status"
          data-testid="broken-links-status-message"
        >
          {status}
        </p>
      </Collapse>
      {!scan ? (
        <Pulse
          rows={4}
          label="Checking every link…"
          testId="broken-links-loading-message"
        />
      ) : total === 0 ? (
        <Rise>
          <p
            className="health-section__note"
            data-testid="broken-links-empty-message"
          >
            No broken links — every link and attachment points at a file that
            exists.
          </p>
        </Rise>
      ) : (
        <MotionList as="div" className="broken-links__list">
          {groups.map(([sourceId, items], gi) => (
            <MotionItem
              as="div"
              key={sourceId}
              index={gi}
              className="broken-links__group"
              testId={`broken-links-group-${sourceId}`}
            >
              <HealthRow
                id={sourceId}
                testId={`broken-links-source-${sourceId}-row`}
                meta={plural(items.length, "broken link")}
              />
              <AnimatePresence initial={false}>
                {items.map((item) => {
                  const i = n++;
                  const list = candidates.get(item.key) ?? [];
                  const inTrash = trashedTarget(trash, item.ref);
                  const choice = picked[item.key] ?? list[0]?.id ?? "";
                  return (
                    <m.div
                      key={item.key}
                      layout="position"
                      className="broken-links__item"
                      data-testid={`broken-links-item-${i}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0, transition: enter }}
                      exit={{ opacity: 0, x: 12, transition: exit }}
                      transition={{ layout: glide }}
                    >
                      <div className="broken-links__line">
                        <span className="broken-links__via">
                          {item.ref.via === "markdown" ? "link" : "attachment"}
                        </span>
                        <span
                          className="broken-links__target"
                          title={refLabel(item.ref)}
                        >
                          /{refLabel(item.ref)}
                        </span>
                        {inTrash ? (
                          <span className="broken-links__trash">
                            <IconTrash aria-hidden className="size-3" />
                            Target is in the Trash
                            <Button
                              size="xs"
                              variant="ghost"
                              data-testid={`broken-links-trash-${i}-button`}
                              onClick={() => {
                                dispatch(uiActions.hubOpened(null));
                                dispatch(uiActions.trashOpenSet(true));
                              }}
                            >
                              Open Trash to restore
                            </Button>
                          </span>
                        ) : null}
                      </div>
                      {list.length ? (
                        <div className="broken-links__fix">
                          <HubSelect
                            className="broken-links__select"
                            ariaLabel="File this link should point at"
                            value={choice}
                            testId={`broken-links-candidate-${i}-input`}
                            onChange={(v) =>
                              setPicked((p) => ({ ...p, [item.key]: v }))
                            }
                            options={list.map((c) => ({
                              value: c.id,
                              label: `/${c.path}`,
                            }))}
                          />
                          <Button
                            size="xs"
                            disabled={busy || !choice}
                            data-testid={`broken-links-repair-${i}-button`}
                            onClick={() =>
                              void run([
                                {
                                  sourceId: item.sourceId,
                                  ref: item.ref,
                                  targetId: choice,
                                },
                              ])
                            }
                          >
                            Repair
                          </Button>
                        </div>
                      ) : (
                        <p className="broken-links__none">
                          No file with a matching name — open the source to fix
                          or remove it by hand.
                        </p>
                      )}
                    </m.div>
                  );
                })}
              </AnimatePresence>
            </MotionItem>
          ))}
        </MotionList>
      )}
    </HealthSection>
  );
}
