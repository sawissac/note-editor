import "@/styles/hub-health.css";

import { IconExternalLink, IconListTree } from "@tabler/icons-react";
import * as React from "react";

import { m } from "motion/react";

import { FilePreviewCard } from "@/components/file-preview-card";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import { enter, exit, glide } from "@/lib/motion";
import { openFile, revealInExplorer } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/**
 * Heading of a hub health section: title, one-line lead, and actions on
 * the right.
 *
 * CSS: BEM block `health-section` (`src/styles/hub-health.css`); the
 * section body goes inside as children.
 */
export function HealthSection({
  title,
  lead,
  actions,
  testId,
  children,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <section className="health-section" data-testid={testId}>
      <m.header
        className="health-section__head"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: enter }}
      >
        <div className="health-section__titles">
          <h2 className="health-section__title">{title}</h2>
          {lead ? <p className="health-section__lead">{lead}</p> : null}
        </div>
        {actions ? (
          <div className="health-section__actions">{actions}</div>
        ) : null}
      </m.header>
      {children}
    </section>
  );
}

/** Opens a file (or reveals a folder) and closes the hub. */
export function useOpenFromHub() {
  const dispatch = useAppDispatch();
  return React.useMemo(
    () => ({
      open: (id: string) => {
        dispatch(uiActions.hubOpened(null));
        dispatch(openFile(id));
      },
      reveal: (id: string) => {
        dispatch(uiActions.hubOpened(null));
        dispatch(revealInExplorer(id));
      },
    }),
    [dispatch],
  );
}

/**
 * One file (or folder) in a hub list: icon, name, folder path, an optional
 * meta column and extra actions, then Open / Show in explorer. Hovering
 * the name shows the file preview card. A click on the name opens a file
 * (folders are revealed).
 *
 * CSS: BEM block `health-row`.
 *
 * @param props.id - The node.
 * @param props.meta - Right-aligned detail (size, date, count).
 * @param props.actions - Extra buttons before Open / Reveal.
 * @param props.testId - Row test id; buttons derive `-open-button`,
 *   `-reveal-button`.
 */
export function HealthRow({
  id,
  meta,
  actions,
  testId,
}: {
  id: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  testId: string;
}) {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const { open, reveal } = useOpenFromHub();
  const node = nodes[id];
  if (!node) return null;
  const folder = getPath(nodes, node.parentId).join("/");
  const isFile = node.type === "file";
  const main = (
    <button
      type="button"
      className="health-row__main"
      onClick={() => (isFile ? open(id) : reveal(id))}
      data-testid={`${testId}-main-button`}
      title={`${folder ? `${folder}/` : ""}${node.name}`}
    >
      {isFile ? <FileIcon name={node.name} /> : <FolderIcon open={false} />}
      <span className="health-row__name">{node.name}</span>
      {folder ? <span className="health-row__path">{folder}</span> : null}
    </button>
  );
  return (
    <m.div
      layout="position"
      className="health-row"
      data-testid={testId}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: enter }}
      exit={{ opacity: 0, x: -8, transition: exit }}
      transition={{ layout: glide }}
    >
      {isFile ? <FilePreviewCard id={id}>{main}</FilePreviewCard> : main}
      {meta ? <span className="health-row__meta">{meta}</span> : null}
      <span className="health-row__actions">
        {actions}
        {isFile ? (
          <RowIcon
            label="Open"
            testId={`${testId}-open-button`}
            onClick={() => open(id)}
          >
            <IconExternalLink />
          </RowIcon>
        ) : null}
        <RowIcon
          label="Show in explorer"
          testId={`${testId}-reveal-button`}
          onClick={() => reveal(id)}
        >
          <IconListTree />
        </RowIcon>
      </span>
    </m.div>
  );
}

/** Small icon button with a tooltip, for row actions. */
export function RowIcon({
  label,
  testId,
  onClick,
  disabled,
  children,
}: {
  label: string;
  testId: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={label}
          data-testid={testId}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** "3 files" / "1 file". */
export const plural = (n: number, word: string, many = `${word}s`) =>
  `${n.toLocaleString()} ${n === 1 ? word : many}`;
