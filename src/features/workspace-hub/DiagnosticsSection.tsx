import "@/styles/hub-health.css";

import {
  IconChevronRight,
  IconCircleCheck,
  IconAlertTriangle,
  IconInfoCircle,
  IconRefresh,
} from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { enter, glide } from "@/lib/motion";
import { removeHistory } from "@/lib/file-history";
import {
  isAppFileName,
  isEnvName,
  isImportable,
  KIND_LABEL,
  kindOf,
} from "@/lib/file-types";
import { canSnapshot, snapshotIds } from "@/lib/snapshots";
import { storage } from "@/lib/storage";
import { formatBytes } from "@/lib/workspace-index";
import { deleteNodes } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";
import {
  HealthRow,
  HealthSection,
  plural,
} from "@/features/workspace-hub/health-parts";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import {
  AnimatedNumber,
  Collapse,
  Pulse,
  Swap,
} from "@/features/workspace-hub/hub-motion";

/** Files at least this big are "unusually large". */
const LARGE = 1024 * 1024;
/** Rows listed per card before "Show all". */
const PAGE = 20;

type Tone = "ok" | "info" | "warn";

/**
 * Workspace diagnostics: one card per cleanup opportunity, each with a
 * count and an expandable list —
 *
 * - unusually large files (1 MB and up, biggest first),
 * - unsupported formats (extensions no editor opens; they show as text),
 * - files whose type is switched off in `app.info`,
 * - empty files,
 * - files with no Home preview yet (open them once to picture them),
 * - empty folders (can go to the Trash in one step),
 * - broken links (jumps to the Broken links section),
 * - leftover stored data: content kept in this browser for files that no
 *   longer exist anywhere, not even in the Trash (removable for good,
 *   after an inline confirmation).
 *
 * Re-checks when files change; "Check again" forces a pass.
 *
 * Test ids: `diagnostics-section`, `diagnostics-refresh-button`,
 * `diagnostics-<card>-card`, `diagnostics-<card>-toggle-button`,
 * `diagnostics-empty-folders-trash-button`,
 * `diagnostics-leftover-remove-button`, `diagnostics-leftover-confirm-button`,
 * `diagnostics-leftover-cancel-button`, `diagnostics-broken-open-button`,
 * rows `diagnostics-<card>-<id>-row`.
 *
 * CSS: BEM block `diagnostics` (`src/styles/hub-health.css`).
 */
export function DiagnosticsSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const trash = useAppSelector((s) => s.trash.entries);
  const disabled = useAppSelector((s) => s.settings.disabledKinds);
  const scan = useWorkspaceScan();
  const [pass, setPass] = React.useState(0);
  const [pictured, setPictured] = React.useState<Set<string> | null>(null);
  const [leftover, setLeftover] = React.useState<string[] | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const [removing, setRemoving] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    void Promise.all([
      snapshotIds(),
      storage.contentKeys().catch(() => [] as string[]),
    ]).then(([snaps, keys]) => {
      if (!live) return;
      setPictured(new Set(snaps));
      const known = new Set(Object.keys(nodes));
      for (const entry of trash) for (const n of entry.nodes) known.add(n.id);
      setLeftover(keys.filter((k) => !known.has(k)));
    });
    return () => {
      live = false;
    };
  }, [nodes, trash, pass]);

  const files = React.useMemo(
    () => Object.values(nodes).filter((n) => n.type === "file"),
    [nodes],
  );
  const sizeOf = (id: string) => scan?.files.get(id)?.size ?? 0;

  const large = scan
    ? files
        .filter((n) => sizeOf(n.id) >= LARGE)
        .sort((a, b) => sizeOf(b.id) - sizeOf(a.id))
    : [];
  const unsupported = files.filter(
    (n) =>
      !isImportable(n.name) && !isEnvName(n.name) && !isAppFileName(n.name),
  );
  const off = new Set<string>(disabled);
  const switchedOff = files.filter((n) => off.has(kindOf(n.name)));
  const empty = scan ? files.filter((n) => scan.files.get(n.id)?.empty) : [];
  const noPreview = pictured
    ? files.filter((n) => canSnapshot(n.name) && !pictured.has(n.id))
    : [];
  const parents = new Set(Object.values(nodes).map((n) => n.parentId));
  const emptyFolders = Object.values(nodes).filter(
    (n) => n.type === "folder" && !parents.has(n.id),
  );
  const broken = scan?.broken.length ?? 0;

  const removeLeftover = async () => {
    if (!leftover?.length) return;
    setRemoving(true);
    await Promise.all(leftover.map((id) => storage.removeContent(id)));
    await removeHistory(leftover);
    setRemoving(false);
    setConfirming(false);
    setPass((p) => p + 1);
  };

  const fileRows = (
    card: string,
    list: { id: string }[],
    meta?: (id: string) => string,
  ) =>
    list.map((n) => (
      <HealthRow
        key={n.id}
        id={n.id}
        testId={`diagnostics-${card}-${n.id}-row`}
        meta={meta?.(n.id)}
      />
    ));

  return (
    <HealthSection
      testId="diagnostics-section"
      title="Diagnostics"
      lead="Things worth a look: big files, formats nothing opens, missing previews, empty files and folders, broken links, and data left behind by files that are gone."
      actions={
        <Button
          size="xs"
          variant="outline"
          data-testid="diagnostics-refresh-button"
          onClick={() => setPass((p) => p + 1)}
        >
          <IconRefresh />
          Check again
        </Button>
      }
    >
      {!scan ? (
        <Pulse
          rows={6}
          label="Checking your workspace…"
          testId="diagnostics-loading-message"
        />
      ) : (
        <div className="diagnostics__grid">
          <Card
            id="large"
            tone={large.length ? "warn" : "ok"}
            title="Unusually large files"
            text={
              large.length
                ? `${plural(large.length, "file")} of 1 MB or more · ${formatBytes(large.reduce((s, n) => s + sizeOf(n.id), 0))} together`
                : "Nothing over 1 MB."
            }
            count={large.length}
          >
            {fileRows("large", large.slice(0, PAGE), (id) =>
              formatBytes(sizeOf(id)),
            )}
          </Card>
          <Card
            id="unsupported"
            tone={unsupported.length ? "warn" : "ok"}
            title="Unsupported formats"
            text={
              unsupported.length
                ? "No editor opens these extensions — they show as plain text."
                : "Every file has an editor."
            }
            count={unsupported.length}
          >
            {fileRows("unsupported", unsupported)}
          </Card>
          <Card
            id="disabled"
            tone={switchedOff.length ? "info" : "ok"}
            title="File types switched off"
            text={
              switchedOff.length
                ? `Their type is off in app.info: ${[...new Set(switchedOff.map((n) => KIND_LABEL[kindOf(n.name)]))].join(", ")}.`
                : "No file uses a switched-off type."
            }
            count={switchedOff.length}
          >
            {fileRows(
              "disabled",
              switchedOff,
              (id) => KIND_LABEL[kindOf(nodes[id].name)],
            )}
          </Card>
          <Card
            id="empty-files"
            tone={empty.length ? "info" : "ok"}
            title="Empty files"
            text={
              empty.length ? "Nothing written in them yet." : "No empty files."
            }
            count={empty.length}
          >
            {fileRows("empty-files", empty)}
          </Card>
          <Card
            id="previews"
            tone={noPreview.length ? "info" : "ok"}
            title="Missing Home previews"
            text={
              !pictured
                ? "Checking…"
                : noPreview.length
                  ? "Home shows an icon for these — open each once to picture it."
                  : "Every file has a preview."
            }
            count={noPreview.length}
          >
            {fileRows("previews", noPreview.slice(0, PAGE * 3))}
          </Card>
          <Card
            id="empty-folders"
            tone={emptyFolders.length ? "info" : "ok"}
            title="Empty folders"
            text={
              emptyFolders.length
                ? "Folders with nothing inside."
                : "No empty folders."
            }
            count={emptyFolders.length}
            actions={
              emptyFolders.length ? (
                <Button
                  size="xs"
                  variant="outline"
                  data-testid="diagnostics-empty-folders-trash-button"
                  onClick={() =>
                    dispatch(deleteNodes(emptyFolders.map((n) => n.id)))
                  }
                >
                  Move {plural(emptyFolders.length, "folder")} to Trash
                </Button>
              ) : null
            }
          >
            {fileRows("empty-folders", emptyFolders)}
          </Card>
          <Card
            id="broken"
            tone={broken ? "warn" : "ok"}
            title="Broken links"
            text={
              broken
                ? "Links and attachments pointing at nothing."
                : "Every link resolves."
            }
            count={broken}
            actions={
              broken ? (
                <Button
                  size="xs"
                  variant="outline"
                  data-testid="diagnostics-broken-open-button"
                  onClick={() => dispatch(uiActions.hubOpened("broken"))}
                >
                  Review and repair
                </Button>
              ) : null
            }
          />
          <Card
            id="leftover"
            tone={leftover?.length ? "warn" : "ok"}
            title="Leftover stored data"
            text={
              !leftover
                ? "Checking…"
                : leftover.length
                  ? `${plural(leftover.length, "entry", "entries")} kept for files that no longer exist, not even in the Trash.`
                  : "Nothing left behind."
            }
            count={leftover?.length ?? 0}
            actions={
              leftover?.length ? (
                <Swap id={confirming ? "confirm" : "idle"}>
                  {confirming ? (
                    <>
                      <span className="diagnostics__confirm">
                        Removes it for good — it can't be brought back.
                      </span>
                      <Button
                        size="xs"
                        variant="destructive"
                        disabled={removing}
                        data-testid="diagnostics-leftover-confirm-button"
                        onClick={() => void removeLeftover()}
                      >
                        <Swap id={removing ? "busy" : "idle"}>
                          {removing ? "Removing…" : "Remove"}
                        </Swap>
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={removing}
                        data-testid="diagnostics-leftover-cancel-button"
                        onClick={() => setConfirming(false)}
                      >
                        Keep
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="xs"
                      variant="outline"
                      data-testid="diagnostics-leftover-remove-button"
                      onClick={() => setConfirming(true)}
                    >
                      Remove leftover data
                    </Button>
                  )}
                </Swap>
              ) : null
            }
          />
        </div>
      )}
    </HealthSection>
  );
}

/** Card ids in screen order, for the entry stagger. */
const CARD_ORDER = [
  "large",
  "unsupported",
  "disabled",
  "empty-files",
  "previews",
  "empty-folders",
  "broken",
  "leftover",
];

/** One diagnostics card: summary row, actions, and a list that unfolds. */
function Card({
  id,
  tone,
  title,
  text,
  count,
  actions,
  children,
}: {
  id: string;
  tone: Tone;
  title: string;
  text: string;
  count: number;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const index = Math.max(0, CARD_ORDER.indexOf(id));
  const hasList = React.Children.count(children) > 0 && count > 0;
  const Icon =
    tone === "ok"
      ? IconCircleCheck
      : tone === "warn"
        ? IconAlertTriangle
        : IconInfoCircle;
  return (
    <m.div
      layout="position"
      className={cn("diagnostics__card", open && "diagnostics__card--open")}
      data-testid={`diagnostics-${id}-card`}
      initial={{ opacity: 0, y: 8 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { ...enter, delay: index * 0.035 },
      }}
      transition={{ layout: glide }}
    >
      <button
        type="button"
        className="diagnostics__card-head"
        aria-expanded={hasList ? open : undefined}
        disabled={!hasList && !actions}
        data-testid={`diagnostics-${id}-toggle-button`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon
          aria-hidden
          className={cn(
            "diagnostics__icon",
            tone === "warn" && "diagnostics__icon--warn",
            tone === "ok" && "diagnostics__icon--ok",
          )}
        />
        <span className="diagnostics__card-title">{title}</span>
        <span className="health-section__count">
          <AnimatedNumber value={count} />
        </span>
        <span className="diagnostics__card-text">{text}</span>
        {hasList || actions ? (
          <IconChevronRight
            aria-hidden
            className={cn(
              "diagnostics__chevron",
              open && "diagnostics__chevron--open",
            )}
          />
        ) : null}
      </button>
      <Collapse open={open && (hasList || !!actions)}>
        <div className="diagnostics__card-body">
          {actions ? (
            <div className="diagnostics__card-actions">{actions}</div>
          ) : null}
          {hasList ? children : null}
        </div>
      </Collapse>
    </m.div>
  );
}
