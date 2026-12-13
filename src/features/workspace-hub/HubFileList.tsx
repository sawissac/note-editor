import "@/styles/hub-files.css";

import { IconFocus2 } from "@tabler/icons-react";
import { format } from "date-fns";
import * as React from "react";

import { FilePreviewCard } from "@/components/file-preview-card";
import {
  AnimatedNumber,
  MotionItem,
  MotionList,
  Rise,
} from "@/features/workspace-hub/hub-motion";
import { TagDot } from "@/components/tag-chip";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { formatBytes } from "@/lib/workspace-index";
import { openFile, revealInExplorer } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Rows drawn before "Show more". */
const PAGE = 300;

/**
 * A list of workspace files for the Workspace hub: icon, name, folder,
 * tag dots, kind · size · last edit, and a "reveal in explorer" button.
 * A click opens the file and closes the hub; hovering shows its preview
 * card. Draws {@link PAGE} rows at a time.
 *
 * Test ids: `${testId}-list`, `${testId}-row-<id>`, `${testId}-open-<id>-button`,
 * `${testId}-reveal-<id>-button`, `${testId}-more-button`,
 * `${testId}-empty-message`.
 *
 * CSS: BEM block `hub-files` (`src/styles/hub-files.css`).
 *
 * @param props.ids - File ids, in display order. Missing ids are skipped.
 * @param props.sizes - Size per id (from the workspace scan), shown in the meta.
 * @param props.testId - Base test id.
 * @param props.empty - Text shown when `ids` is empty.
 * @param props.hideFolder - Leave out the folder path (lists grouped by folder).
 */
export function HubFileList({
  ids,
  sizes,
  testId,
  empty = "No files.",
  hideFolder = false,
}: {
  ids: readonly string[];
  sizes?: ReadonlyMap<string, number>;
  testId: string;
  empty?: string;
  hideFolder?: boolean;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const [limit, setLimit] = React.useState(PAGE);
  const present = ids.filter((id) => nodes[id]);

  if (!present.length) {
    return (
      <Rise>
        <p className="hub-files__empty" data-testid={`${testId}-empty-message`}>
          {empty}
        </p>
      </Rise>
    );
  }

  return (
    <MotionList className="hub-files" testId={`${testId}-list`}>
      {present.slice(0, limit).map((id, index) => {
        const node = nodes[id];
        const folder = getPath(nodes, node.parentId).join(" / ");
        const size = sizes?.get(id);
        const own = (fileTags[id] ?? []).filter((t) => tags[t]);
        return (
          <MotionItem
            key={id}
            index={index}
            className="hub-files__row"
            testId={`${testId}-row-${id}`}
          >
            <FilePreviewCard id={id}>
              <button
                type="button"
                className="hub-files__open"
                data-testid={`${testId}-open-${id}-button`}
                onClick={() => {
                  dispatch(uiActions.hubOpened(null));
                  dispatch(openFile(id));
                }}
              >
                <FileIcon name={node.name} />
                <span className="hub-files__name">{node.name}</span>
                {!hideFolder ? (
                  <span className="hub-files__folder">
                    {folder || "Top level"}
                  </span>
                ) : null}
                {own.length ? (
                  <span className="hub-files__tags">
                    {own.map((t) => (
                      <TagDot key={t} tag={tags[t]} />
                    ))}
                  </span>
                ) : null}
                <span className="hub-files__meta">
                  {KIND_LABEL[kindOf(node.name)]}
                  {size !== undefined ? ` · ${formatBytes(size)}` : ""} ·{" "}
                  {format(node.updatedAt, "d MMM yyyy")}
                </span>
              </button>
            </FilePreviewCard>
            <button
              type="button"
              className="hub-files__reveal"
              aria-label={`Show ${node.name} in the explorer`}
              title="Show in the explorer"
              data-testid={`${testId}-reveal-${id}-button`}
              onClick={() => {
                dispatch(uiActions.hubOpened(null));
                dispatch(uiActions.homeSet(false));
                dispatch(revealInExplorer(id));
              }}
            >
              <IconFocus2 aria-hidden className="hub-files__reveal-icon" />
            </button>
          </MotionItem>
        );
      })}
      {present.length > limit ? (
        <MotionItem key="more" index={Math.min(limit, 24)}>
          <button
            type="button"
            className="hub-files__more"
            data-testid={`${testId}-more-button`}
            onClick={() => setLimit((n) => n + PAGE)}
          >
            Show {Math.min(PAGE, present.length - limit)} more of{" "}
            {present.length - limit}
          </button>
        </MotionItem>
      ) : null}
    </MotionList>
  );
}

/**
 * A number with a label, for the hub's stat rows.
 *
 * CSS: BEM block `hub-stat`.
 */
export function HubStat({
  value,
  label,
  testId,
}: {
  value: React.ReactNode;
  label: string;
  testId: string;
}) {
  return (
    <div className="hub-stat" data-testid={testId}>
      <span className="hub-stat__value">
        {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
      </span>
      <span className="hub-stat__label">{label}</span>
    </div>
  );
}
