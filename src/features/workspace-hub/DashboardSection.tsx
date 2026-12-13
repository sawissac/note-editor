import * as React from "react";

import { HubFileList, HubStat } from "@/features/workspace-hub/HubFileList";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import { extensionOf, KIND_LABEL, kindOf } from "@/lib/file-types";
import { formatBytes } from "@/lib/workspace-index";
import { useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { collator, getPath } from "@/store/selectors";
import { HubSelect } from "@/features/workspace-hub/HubSelect";
import {
  AnimatedNumber,
  MotionItem,
  MotionList,
  Rise,
  Swap,
} from "@/features/workspace-hub/hub-motion";

type GroupBy = "none" | "type" | "folder" | "size" | "edited";
type SortBy = "name" | "size" | "modified" | "type";

const DAY = 24 * 60 * 60 * 1000;

const GROUP_LABEL: Record<GroupBy, string> = {
  none: "No grouping",
  type: "Type",
  folder: "Folder",
  size: "Size",
  edited: "Last edit",
};
const SORT_LABEL: Record<SortBy, string> = {
  modified: "Last modified",
  name: "Name",
  size: "Size",
  type: "Type",
};

const SIZE_BUCKETS: { label: string; max: number }[] = [
  { label: "Empty", max: 0 },
  { label: "Under 10 KB", max: 10 * 1024 - 1 },
  { label: "10 KB – 100 KB", max: 100 * 1024 - 1 },
  { label: "100 KB – 1 MB", max: 1024 * 1024 - 1 },
  { label: "Over 1 MB", max: Infinity },
];

const EDIT_BUCKETS = ["Today", "This week", "This month", "Older"];

/** "Under 10 KB" → "under-10-kb", for test ids. */
const slug = (key: string) =>
  key.replace(/\W+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "group";

/** Start of today, local time. */
function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Workspace hub → Files: the workspace at a glance. Stat tiles (files,
 * folders, total size, edited in the last 7 days) over every file, which
 * can be filtered by name or path, grouped by type, folder, size or last
 * edit, and sorted by name, size, last edit or type. Rows open the file
 * (see {@link HubFileList}).
 *
 * Sizes come from the workspace scan; until it lands, size grouping and
 * sorting wait on it.
 *
 * Test ids: `dashboard-section-filter-input`, `-group-select`,
 * `-sort-select`, `-stat-files|folders|size|recent`, `-group-<key>`,
 * file lists `dashboard-section-files-*`.
 *
 * CSS: BEM blocks `hub-section`, `hub-stat`, `hub-form`, `hub-files`
 * (`src/styles/hub-files.css`).
 */
export function DashboardSection() {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const scan = useWorkspaceScan();
  const [filter, setFilter] = React.useState("");
  const [groupBy, setGroupBy] = React.useState<GroupBy>("type");
  const [sortBy, setSortBy] = React.useState<SortBy>("modified");

  const sizes = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const [id, facts] of scan?.files ?? []) map.set(id, facts.size);
    return map;
  }, [scan]);

  const all = React.useMemo(
    () => Object.values(nodes).filter((n) => n.type === "file"),
    [nodes],
  );
  const folders = Object.values(nodes).length - all.length;
  const weekAgo = Date.now() - 7 * DAY;
  const recent = all.filter((n) => n.updatedAt >= weekAgo).length;

  const groups = React.useMemo(() => {
    const q = filter.trim().toLowerCase();
    const files = q
      ? all.filter((n) =>
          getPath(nodes, n.id).join("/").toLowerCase().includes(q),
        )
      : all;
    const compare: Record<SortBy, (a: FsNode, b: FsNode) => number> = {
      name: (a, b) => collator.compare(a.name, b.name),
      size: (a, b) => (sizes.get(b.id) ?? 0) - (sizes.get(a.id) ?? 0),
      modified: (a, b) => b.updatedAt - a.updatedAt,
      type: (a, b) =>
        collator.compare(extensionOf(a.name), extensionOf(b.name)) ||
        collator.compare(a.name, b.name),
    };
    const sorted = [...files].sort(
      (a, b) => compare[sortBy](a, b) || collator.compare(a.name, b.name),
    );
    const today = startOfToday();
    const keyOf = (n: FsNode): string => {
      switch (groupBy) {
        case "none":
          return "All files";
        case "type":
          return KIND_LABEL[kindOf(n.name)];
        case "folder":
          return getPath(nodes, n.parentId).join(" / ") || "Top level";
        case "size": {
          const size = sizes.get(n.id);
          if (size === undefined) return "Measuring…";
          return SIZE_BUCKETS.find((b) => size <= b.max)!.label;
        }
        case "edited":
          return n.updatedAt >= today
            ? EDIT_BUCKETS[0]
            : n.updatedAt >= Date.now() - 7 * DAY
              ? EDIT_BUCKETS[1]
              : n.updatedAt >= Date.now() - 30 * DAY
                ? EDIT_BUCKETS[2]
                : EDIT_BUCKETS[3];
      }
    };
    const map = new Map<string, string[]>();
    for (const n of sorted) {
      const key = keyOf(n);
      const list = map.get(key);
      if (list) list.push(n.id);
      else map.set(key, [n.id]);
    }
    const order =
      groupBy === "size"
        ? SIZE_BUCKETS.map((b) => b.label)
        : groupBy === "edited"
          ? EDIT_BUCKETS
          : null;
    return [...map.entries()].sort(([a, la], [b, lb]) =>
      order
        ? order.indexOf(a) - order.indexOf(b)
        : groupBy === "type"
          ? lb.length - la.length || collator.compare(a, b)
          : collator.compare(a, b),
    );
  }, [all, nodes, filter, groupBy, sortBy, sizes]);

  const shown = groups.reduce((n, [, ids]) => n + ids.length, 0);

  return (
    <section className="hub-section" aria-label="Files">
      <div className="hub-stats">
        <HubStat
          value={all.length}
          label="files"
          testId="dashboard-section-stat-files"
        />
        <HubStat
          value={folders}
          label="folders"
          testId="dashboard-section-stat-folders"
        />
        <HubStat
          value={
            <Swap id={scan ? "ready" : "wait"}>
              {scan ? formatBytes(scan.totalSize) : "…"}
            </Swap>
          }
          label="stored"
          testId="dashboard-section-stat-size"
        />
        <HubStat
          value={recent}
          label="edited in the last 7 days"
          testId="dashboard-section-stat-recent"
        />
      </div>
      <div className="hub-form">
        <input
          type="search"
          className="hub-form__input"
          placeholder="Filter by name or path"
          aria-label="Filter files by name or path"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          data-testid="dashboard-section-filter-input"
        />
        <label className="hub-form__label">
          Group by
          <HubSelect
            className="hub-form__select"
            value={groupBy}
            onChange={(v) => setGroupBy(v as GroupBy)}
            options={(Object.keys(GROUP_LABEL) as GroupBy[]).map((k) => ({
              value: k,
              label: GROUP_LABEL[k],
            }))}
            testId="dashboard-section-group-select"
          />
        </label>
        <label className="hub-form__label">
          Sort by
          <HubSelect
            className="hub-form__select"
            value={sortBy}
            onChange={(v) => setSortBy(v as SortBy)}
            options={(Object.keys(SORT_LABEL) as SortBy[]).map((k) => ({
              value: k,
              label: SORT_LABEL[k],
            }))}
            testId="dashboard-section-sort-select"
          />
        </label>
        <span className="hub-section__count">
          <AnimatedNumber value={shown} />
          {shown === all.length ? " files" : ` of ${all.length}`}
        </span>
      </div>
      {groups.length === 0 ? (
        <Rise>
          <p
            className="hub-files__empty"
            data-testid="dashboard-section-empty-message"
          >
            {all.length ? "No file matches the filter." : "No files yet."}
          </p>
        </Rise>
      ) : (
        <MotionList as="div" key={groupBy} className="hub-section__groups">
          {groups.map(([key, ids], index) => (
            <MotionItem
              as="div"
              key={key}
              index={index}
              testId={`dashboard-section-group-${slug(key)}`}
            >
              {groupBy !== "none" ? (
                <h3 className="hub-section__group-title">
                  {key}
                  <span className="hub-section__count">
                    <AnimatedNumber value={ids.length} />
                  </span>
                </h3>
              ) : null}
              <HubFileList
                ids={ids}
                sizes={sizes}
                hideFolder={groupBy === "folder"}
                testId={`dashboard-section-files-${slug(key)}`}
              />
            </MotionItem>
          ))}
        </MotionList>
      )}
    </section>
  );
}
