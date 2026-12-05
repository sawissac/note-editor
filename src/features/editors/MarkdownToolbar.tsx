import { getPeerDependencyFromEditor } from "@lexical/extension";
import { HistoryExtension } from "@lexical/history";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import {
  allowedHeadingLevels$,
  applyFormat$,
  applyListType$,
  activeEditor$,
  convertSelectionToNode$,
  currentBlockType$,
  currentFormat$,
  currentListType$,
  editorInTable$,
  insertCodeBlock$,
  insertTable$,
  insertThematicBreak$,
  IS_BOLD,
  IS_CODE,
  IS_ITALIC,
  IS_STRIKETHROUGH,
  IS_SUBSCRIPT,
  IS_SUPERSCRIPT,
  IS_UNDERLINE,
  openLinkEditDialog$,
  openNewImageDialog$,
  useCellValue,
  useCellValues,
  usePublisher,
  viewMode$,
  type ViewMode,
} from "@mdxeditor/editor";
import {
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBold,
  IconCode,
  IconFileDiff,
  IconItalic,
  IconLink,
  IconList,
  IconListCheck,
  IconListNumbers,
  IconMarkdown,
  IconPhotoPlus,
  IconSeparatorHorizontal,
  IconSourceCode,
  IconStrikethrough,
  IconSubscript,
  IconSuperscript,
  IconTable,
  IconTypography,
  IconUnderline,
} from "@tabler/icons-react";
import {
  $createParagraphNode,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  REDO_COMMAND,
  type TextFormatType,
  UNDO_COMMAND,
} from "lexical";
import * as React from "react";

import { ScrollRow } from "@/components/scroll-row";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToolbarGroup } from "@/components/ui/toolbar-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { FileBarSlot, useInFileBar } from "@/features/editors/file-bar-slot";

const IS_APPLE =
  typeof navigator !== "undefined" && /Mac|iP(hone|ad|od)/.test(navigator.platform);
const MOD = IS_APPLE ? "⌘" : "Ctrl+";

/**
 * The Markdown editor's toolbar, built from the app's own Button / Select /
 * ToolbarGroup instead of MDXEditor's stock widgets. Rendered by MDXEditor's
 * `toolbarPlugin` (so the realm hooks work) and portalled into the pane's
 * file bar via {@link FileBarSlot}; outside a pane it renders in place.
 *
 * Styles: BEM block `md-format-bar` (`src/styles/md-format-bar.css`).
 */
export function MarkdownToolbar() {
  const viewMode = useCellValue(viewMode$);
  const inFileBar = useInFileBar();

  const tools = (
    <>
      {viewMode === "rich-text" ? (
        <FormatTools />
      ) : (
        <span className="md-format-bar__mode-title">
          {viewMode === "diff" ? "Diff mode" : "Source mode"}
        </span>
      )}
      <ViewModeToggle />
    </>
  );

  return (
    <FileBarSlot className="md-format-bar" data-testid="md-format-toolbar">
      {/* The file bar already scrolls sideways; standalone, scroll here. */}
      {inFileBar ? (
        tools
      ) : (
        <ScrollRow
          className="md-format-bar__scroll"
          contentClassName="md-format-bar__scroll-content"
          align="end"
          label="formatting toolbar"
        >
          {tools}
        </ScrollRow>
      )}
    </FileBarSlot>
  );
}

function FormatTools() {
  return (
    <>
      <ToolbarGroup aria-label="History">
        <UndoRedo />
      </ToolbarGroup>
      <ToolbarGroup aria-label="Block type">
        <BlockTypeSelect />
      </ToolbarGroup>
      <ToolbarGroup aria-label="Text format">
        <FormatButton format={IS_BOLD} name="bold" label="Bold" shortcut="B" icon={<IconBold />} />
        <FormatButton format={IS_ITALIC} name="italic" label="Italic" shortcut="I" icon={<IconItalic />} />
        <FormatButton format={IS_UNDERLINE} name="underline" label="Underline" shortcut="U" icon={<IconUnderline />} />
        <FormatButton format={IS_CODE} name="code" label="Inline code" icon={<IconCode />} />
        <FormatButton format={IS_STRIKETHROUGH} name="strikethrough" label="Strikethrough" icon={<IconStrikethrough />} />
        <FormatButton format={IS_SUPERSCRIPT} name="superscript" label="Superscript" icon={<IconSuperscript />} />
        <FormatButton format={IS_SUBSCRIPT} name="subscript" label="Subscript" icon={<IconSubscript />} />
      </ToolbarGroup>
      <ToolbarGroup aria-label="Lists">
        <ListButtons />
      </ToolbarGroup>
      <ToolbarGroup aria-label="Insert">
        <InsertButtons />
      </ToolbarGroup>
    </>
  );
}

/**
 * One icon button with a tooltip. Pointer-down is swallowed so the editor
 * keeps focus and its selection while the button is pressed.
 */
function ToolButton({
  label,
  pressed,
  disabled,
  onClick,
  testId,
  children,
}: {
  label: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="md-format-bar__tip">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-pressed={pressed}
            disabled={disabled}
            data-testid={testId}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function UndoRedo() {
  const activeEditor = useCellValue(activeEditor$);
  const [canUndo, setCanUndo] = React.useState(false);
  const [canRedo, setCanRedo] = React.useState(false);

  React.useEffect(() => {
    if (!activeEditor) return;
    // Seed from the current history: the active editor changes when focus
    // moves into (or back out of) a nested editor like a table cell.
    const history = getPeerDependencyFromEditor<typeof HistoryExtension>(
      activeEditor,
      HistoryExtension.name,
    )?.output;
    const state = history?.disabled.value
      ? undefined
      : history?.historyState.value;
    setCanUndo((state?.undoStack.length ?? 0) > 0);
    setCanRedo((state?.redoStack.length ?? 0) > 0);
    const offUndo = activeEditor.registerCommand(
      CAN_UNDO_COMMAND,
      (payload) => {
        setCanUndo(payload);
        return false;
      },
      COMMAND_PRIORITY_CRITICAL,
    );
    const offRedo = activeEditor.registerCommand(
      CAN_REDO_COMMAND,
      (payload) => {
        setCanRedo(payload);
        return false;
      },
      COMMAND_PRIORITY_CRITICAL,
    );
    return () => {
      offUndo();
      offRedo();
    };
  }, [activeEditor]);

  return (
    <>
      <ToolButton
        label={`Undo (${MOD}Z)`}
        disabled={!canUndo}
        onClick={() => activeEditor?.dispatchCommand(UNDO_COMMAND, undefined)}
      >
        <IconArrowBackUp />
      </ToolButton>
      <ToolButton
        label={`Redo (${IS_APPLE ? "⌘⇧Z" : "Ctrl+Y"})`}
        disabled={!canRedo}
        onClick={() => activeEditor?.dispatchCommand(REDO_COMMAND, undefined)}
      >
        <IconArrowForwardUp />
      </ToolButton>
    </>
  );
}

function BlockTypeSelect() {
  const [blockType, headingLevels] = useCellValues(
    currentBlockType$,
    allowedHeadingLevels$,
  );
  const convertSelectionToNode = usePublisher(convertSelectionToNode$);

  return (
    <Select
      // "" (e.g. inside a list) shows the placeholder.
      value={blockType}
      onValueChange={(value) => {
        if (value === "paragraph") {
          convertSelectionToNode(() => $createParagraphNode());
        } else if (value === "quote") {
          convertSelectionToNode(() => $createQuoteNode());
        } else if (/^h[1-6]$/.test(value)) {
          const tag = value as `h${1 | 2 | 3 | 4 | 5 | 6}`;
          convertSelectionToNode(() => $createHeadingNode(tag));
        }
      }}
    >
      <SelectTrigger
        size="sm"
        className="md-format-bar__block-type"
        aria-label="Block type"
        data-testid="md-block-type-select"
      >
        <SelectValue placeholder="Block type" />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectItem value="paragraph">Paragraph</SelectItem>
        <SelectItem value="quote">Quote</SelectItem>
        {headingLevels.map((level) => (
          <SelectItem key={level} value={`h${level}`}>
            Heading {level}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FormatButton({
  format,
  name,
  label,
  shortcut,
  icon,
}: {
  format: number;
  name: TextFormatType;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
}) {
  const currentFormat = useCellValue(currentFormat$);
  const applyFormat = usePublisher(applyFormat$);
  const active = (currentFormat & format) !== 0;
  return (
    <ToolButton
      label={shortcut ? `${label} (${MOD}${shortcut})` : label}
      pressed={active}
      onClick={() => applyFormat(name)}
    >
      {icon}
    </ToolButton>
  );
}

const LISTS = [
  { type: "bullet", label: "Bulleted list", icon: <IconList /> },
  { type: "number", label: "Numbered list", icon: <IconListNumbers /> },
  { type: "check", label: "Check list", icon: <IconListCheck /> },
] as const;

function ListButtons() {
  const [listType, inTable] = useCellValues(currentListType$, editorInTable$);
  const applyListType = usePublisher(applyListType$);
  return (
    <>
      {LISTS.map(({ type, label, icon }) => (
        <ToolButton
          key={type}
          label={label}
          pressed={listType === type}
          disabled={inTable}
          // Clicking the active list type turns the list back into text.
          onClick={() => applyListType(listType === type ? "" : type)}
        >
          {icon}
        </ToolButton>
      ))}
    </>
  );
}

function InsertButtons() {
  const inTable = useCellValue(editorInTable$);
  const openLinkDialog = usePublisher(openLinkEditDialog$);
  const openImageDialog = usePublisher(openNewImageDialog$);
  const insertTable = usePublisher(insertTable$);
  const insertThematicBreak = usePublisher(insertThematicBreak$);
  const insertCodeBlock = usePublisher(insertCodeBlock$);
  return (
    <>
      <ToolButton label={`Link (${MOD}K)`} onClick={() => openLinkDialog()}>
        <IconLink />
      </ToolButton>
      <ToolButton label="Image" onClick={() => openImageDialog()}>
        <IconPhotoPlus />
      </ToolButton>
      <ToolButton
        label="Table"
        disabled={inTable}
        onClick={() => insertTable({ rows: 3, columns: 3 })}
      >
        <IconTable />
      </ToolButton>
      <ToolButton label="Divider" onClick={() => insertThematicBreak()}>
        <IconSeparatorHorizontal />
      </ToolButton>
      <ToolButton label="Code block" onClick={() => insertCodeBlock({})}>
        <IconSourceCode />
      </ToolButton>
    </>
  );
}

const VIEW_MODES: Array<{
  mode: ViewMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { mode: "rich-text", label: "Rich text", icon: <IconTypography /> },
  { mode: "source", label: "Markdown source", icon: <IconMarkdown /> },
  { mode: "diff", label: "Changes since opened", icon: <IconFileDiff /> },
];

function ViewModeToggle() {
  const viewMode = useCellValue(viewMode$);
  const setViewMode = usePublisher(viewMode$);
  return (
    <ToolbarGroup role="radiogroup" aria-label="View mode">
      {VIEW_MODES.map(({ mode, label, icon }) => (
        <Tooltip key={mode}>
          <TooltipTrigger asChild>
            <span className="md-format-bar__tip">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                role="radio"
                aria-label={label}
                aria-checked={viewMode === mode}
                data-testid={`md-view-${mode}`}
                onClick={() => setViewMode(mode)}
              >
                {icon}
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">{label}</TooltipContent>
        </Tooltip>
      ))}
    </ToolbarGroup>
  );
}
