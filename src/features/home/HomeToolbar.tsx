import {
  IconArrowsSort,
  IconCheck,
  IconDatabaseExport,
  IconDatabaseImport,
  IconFileExport,
  IconFilePlus,
  IconFolderPlus,
  IconUpload,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HOME_SORT_OPTIONS, type HomeSortKey } from "@/features/home/home-sort";
import { exportWorkspace } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type { NodeType } from "@/store/fs-slice";
import { uiActions } from "@/store/ui-slice";

/**
 * The explorer header's actions, in Home: create (inline card), import,
 * PDF export, workspace backup / restore, and how the cards are sorted.
 * Imports and new items land in the folder Home is showing.
 *
 * Expand / collapse all are left out: they fold the explorer's tree, which
 * Home doesn't show. Sort orders the cards (it doesn't rewrite the tree's
 * manual order the way the explorer's "Sort all folders" does).
 *
 * Uses BEM block `home-view` (`home-view__actions`, `home-view__action`).
 *
 * @param props.folderId - Folder new items and imports go to; null = root.
 * @param props.sort - Card order in use.
 * @param props.onSort - A new order was picked.
 * @param props.onCreate - Start naming a new file / folder (draft card).
 */
export function HomeToolbar({
  folderId,
  sort,
  onSort,
  onCreate,
}: {
  folderId: string | null;
  sort: HomeSortKey;
  onSort: (key: HomeSortKey) => void;
  onCreate: (type: NodeType) => void;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="home-view__actions">
      <ButtonGroup aria-label="Create">
        <HomeAction
          label="New file"
          testId="home-view-new-file-button"
          onClick={() => onCreate("file")}
        >
          <IconFilePlus />
        </HomeAction>
        <HomeAction
          label="New folder"
          testId="home-view-new-folder-button"
          onClick={() => onCreate("folder")}
        >
          <IconFolderPlus />
        </HomeAction>
        <HomeAction
          label="Import files from your computer"
          testId="home-view-import-button"
          onClick={() => dispatch(uiActions.importOpened(folderId))}
        >
          <IconUpload />
        </HomeAction>
        <HomeAction
          label="Export files as one PDF"
          testId="home-view-export-pdf-button"
          onClick={() => dispatch(uiActions.unifiedExportSet(true))}
        >
          <IconFileExport />
        </HomeAction>
        <HomeAction
          label="Export workspace backup (all files and state)"
          testId="home-view-backup-button"
          onClick={() => void dispatch(exportWorkspace())}
        >
          <IconDatabaseExport />
        </HomeAction>
        <HomeAction
          label="Import workspace backup"
          testId="home-view-restore-button"
          onClick={() => dispatch(uiActions.workspaceImportSet(true))}
        >
          <IconDatabaseImport />
        </HomeAction>
      </ButtonGroup>
      <SortMenu sort={sort} onSort={onSort} />
    </div>
  );
}

function SortMenu({
  sort,
  onSort,
}: {
  sort: HomeSortKey;
  onSort: (key: HomeSortKey) => void;
}) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Sort cards"
              data-testid="home-view-sort-button"
              className="home-view__action"
            >
              <IconArrowsSort />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Sort cards</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Sort cards by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {HOME_SORT_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.key}
            data-testid={`home-view-sort-${option.key}-item`}
            onSelect={() => onSort(option.key)}
          >
            {option.label}
            {option.key === sort ? (
              <IconCheck aria-hidden className="home-view__check" />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HomeAction({
  label,
  testId,
  onClick,
  children,
}: {
  label: string;
  testId: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={label}
          data-testid={testId}
          onClick={onClick}
          className="home-view__action"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}
