# data-testid registry

## SchemaPane
- `schema-pane-builder-content` — SchemaPane / builder root
- `schema-pane-raw-input` — SchemaPane / Monaco raw JSON editor root
- `schema-pane-error-message` — SchemaPane / parse error message
- `schema-pane-raw-button` — SchemaPane / "Fix in raw editor" button

## MermaidPane
- `mermaid-pane-raw-input` — MermaidPane / Monaco source editor root
- `mermaid-pane-preview-content` — MermaidPane / rendered diagram root
- `mermaid-pane-empty-message` — MermaidPane / empty-source message
- `mermaid-pane-error-message` — MermaidPane / syntax error message
- `mermaid-pane-fix-button` — MermaidPane / "Fix with AI" on the syntax error
- `mermaid-pane-draft-message` — MermaidPane / "AI draft — not in the file yet" badge over the preview

## MermaidAiBar
- `mermaid-ai-bar-request-input` — MermaidAiBar / describe a diagram or a change
- `mermaid-ai-bar-type-trigger` — MermaidAiBar / diagram type picker trigger
- `mermaid-ai-bar-type-auto-item` — MermaidAiBar / type menu "Auto"
- `mermaid-ai-bar-type-<id>-item` — MermaidAiBar / type menu row per diagram type (`<id>` from `MERMAID_TYPES`)
- `mermaid-ai-bar-send-button` — MermaidAiBar / send
- `mermaid-ai-bar-voice-button` / `mermaid-ai-bar-voice-error-message` — MermaidAiBar / dictate the request (sent when the words are in), and its error
- `mermaid-ai-bar-voice-mode-button` / `mermaid-ai-bar-voice-mode-normal-item` / `mermaid-ai-bar-voice-mode-enhanced-item` — MicButton / chevron half of the microphone pill, and its Normal (Whisper only) / Enhanced (AI rewrite) choices
- `mermaid-ai-bar-chips` — MermaidAiBar / chip row (ScrollRow; arrows `-scroll-left|right-button`)
- `mermaid-ai-bar-example-<n>-button` — MermaidAiBar / example chip (empty file), fills the box
- `mermaid-ai-bar-change-<n>-button` — MermaidAiBar / quick-change chip (Tidy up, Group parts…), sends at once
- `mermaid-ai-bar-status-message` — MermaidAiBar / status while writing / draft summary
- `mermaid-ai-bar-stop-button` — MermaidAiBar / stop the running request
- `mermaid-ai-bar-keep-button` — MermaidAiBar / keep the draft
- `mermaid-ai-bar-retry-button` — MermaidAiBar / try again (draft or failure)
- `mermaid-ai-bar-discard-button` — MermaidAiBar / discard the draft
- `mermaid-ai-bar-dismiss-button` — MermaidAiBar / dismiss a failure
- `mermaid-ai-bar-error-message` — MermaidAiBar / request failure text
- `mermaid-ai-bar-kept-message` — MermaidAiBar / "Kept in the file" note
- `mermaid-ai-bar-create-key-button` — MermaidAiBar / no key: create keys.gemini
- `mermaid-ai-bar-close-button` — MermaidAiBar / hide the bar
- `mermaid-ai-bar-focus-message` — MermaidAiBar / "Change {where}" chip when a selection aims the request
- `mermaid-ai-bar-focus-clear-button` — MermaidAiBar / drop the selection aim
- `mermaid-ai-stream-content` — MermaidAiStream / streamed lines over the preview

## ChatMermaid
- `chat-mermaid-view-button` — ChatMermaid / Diagram ↔ Code toggle
- `chat-mermaid-copy-button` — ChatMermaid / copy the Mermaid code
- `chat-mermaid-save-button` — ChatMermaid / save as a .mermaid file
- `chat-mermaid-error-message` — ChatMermaid / "Not drawn yet" parse note
- `chat-mermaid-zoom` — ChatMermaid / pan-zoom stage (MermaidZoom, inline)
- `chat-mermaid-zoom-controls` — ChatMermaid / zoom bar
- `chat-mermaid-zoom-out-button` — ChatMermaid / zoom out
- `chat-mermaid-zoom-reset-button` — ChatMermaid / level, reset to 100%
- `chat-mermaid-zoom-in-button` — ChatMermaid / zoom in
- `chat-mermaid-zoom-fit-button` — ChatMermaid / fit to view

## CsvPane
- `csv-raw-editor` — CsvPane / Monaco raw CSV editor root
- `csv-pane-fake-data-button` — CsvPane / file-bar "Mock data" button (opens FakeDataDialog)
- `csv-viewer-empty-message` — CsvViewer / empty table state
- `csv-viewer-empty-upload-button` — CsvViewer / empty state "Upload CSV" button

## TextPane (EditorArea)
- `text-editor` — TextPane (.log and unknown types) and StringBuilderPane (.txt) / Monaco plain-text editor root

## StringBuilderPane (.txt)
- `string-builder-toggle-button` — StringBuilderPane / toggle button for the builder panel
- `string-builder-format-button` — StringBuilderPane / Format (file bar, while the builder is open; disabled when there is nothing to tidy)

## StringBuilderPanel (StringBuilderPane, right side)
- `string-builder-panel` — StringBuilderPanel / root
- `string-builder-copies-decrease-button` — StringBuilderPanel / copies minus
- `string-builder-copies-input` — StringBuilderPanel / copies count field
- `string-builder-copies-increase-button` — StringBuilderPanel / copies plus
- `string-builder-build-button` — StringBuilderPanel / build the string

## BuildResult (StringBuilderPanel)
- `build-result-text` — BuildResult / built text
- `build-result-problems-list` — BuildResult / problems list
- `build-result-problem-<offset>-button` — BuildResult / one problem, jumps to it; `<offset>` is the problem's place in the text (its start offset)
- `build-result-size-message` — BuildResult / size line
- `build-result-stale-message` — BuildResult / result is out of date
- `build-result-copy-button` — BuildResult / copy
- `build-result-save-button` — BuildResult / save
- `build-result-replace-button` — BuildResult / replace
- `build-result-steps-list` — BuildResult / steps list
- `build-result-example-button` — BuildResult / example

## BuilderGuide (StringBuilderPanel)
- `builder-guide-list` — BuilderGuide / rows container
- `builder-guide-search-input` — BuilderGuide / "Find a piece or a change" field
- `builder-guide-empty-message` — BuilderGuide / search with no matches
- `builder-guide-row-<id>` — BuilderGuide / one row; `<id>` is `repeat`, `make-<piece>`, `change-<piece>`, `example-<example>` or `rule-<rule>`
- `builder-guide-<tab>-tab` — BuilderGuide / tab; `<tab>` is `basics`, `pieces`, `changes` or `examples`
- `builder-guide-target-message` — BuilderGuide / line saying what a click will do at the cursor
- `builder-guide-group-<group>-button` — BuilderGuide / group chip; `<group>` is the group's name in small letters with dashes, e.g. `common`, `random-text`, `all`

## PieceEditor (StringBuilderPanel)
- `piece-editor` — PieceEditor / root section ("Piece at your cursor")
- `piece-editor-note-message` — PieceEditor / note in place of the form (no piece at the cursor, or why there is no form)
- `piece-editor-change-text-button` — PieceEditor / "Change this text" (plain text selected)
- `piece-editor-remove-button` — PieceEditor / take the piece out of the text, or stop repeating
- `piece-editor-setting-<part>-<place>` — PieceEditor / one setting field, or the button that shows a setting worked out by code; `<part>` is 0 for the piece, changes follow; `<place>` counts from 0
- `piece-editor-setting-<part>-<place>-remove-button` — PieceEditor / × on one option of a repeating setting
- `piece-editor-add-option-button` — PieceEditor / "Add an option"
- `piece-editor-between-<id>-button` — PieceEditor / "Between" choice of a repeat; `<id>` is `line`, `comma`, `space` or `nothing`
- `piece-editor-changes-list` — PieceEditor / list of the changes
- `piece-editor-change-<place>-up-button` — PieceEditor / move a change one step earlier; `<place>` is its position (first change is 1)
- `piece-editor-change-<place>-remove-button` — PieceEditor / remove that change
- `piece-editor-add-change-button` — PieceEditor / "Add a change"
- `piece-editor-show-text-button` — PieceEditor / "Select the repeated text" (repeat)
- `piece-editor-repeat-button` — PieceEditor / "Edit the repeat around it"

## MarkdownPane (EditorArea)
- `markdown-skeleton` — MarkdownSkeleton / loading placeholder until the rich editor is ready

## StartScreen (EditorArea, nothing open)
- `start-screen` — the start screen
- `start-screen-search` — the file search field above the shortcuts toggle
- `start-screen-search-input` — its text box; typing hands the text to quick open's file search
- `start-screen-shortcuts-toggle-button` — shows / hides the keyboard shortcuts (closed by default)
- `start-screen-shortcuts-list` — the shortcuts list, while shown

## Loading skeletons
- `pane-skeleton` — PaneSkeleton / per-kind placeholder while a file is read or its pane chunk loads
- `code-skeleton` — CodeSkeleton / placeholder while Monaco downloads and boots
- `diff-lines-skeleton` — DiffLinesSkeleton / diff rows while both files are read
- `diagram-skeleton` — DiagramSkeleton / Mermaid preview before its first render
- `page-skeleton` — PageSkeleton / Word page while the editor parses the file
- `sheet-skeleton` — SheetSkeleton / spreadsheet grid while the workbook is parsed

## MermaidPane (image download)
- `mermaid-pane-download-png-button` — MermaidPane / download PNG button
- `mermaid-pane-download-svg-button` — MermaidPane / download SVG button
- `mermaid-pane-image-error-message` — MermaidPane / image export error

## UnifiedExportDialog
- `unified-export-dialog` — UnifiedExportDialog / dialog root
- `unified-export-dialog-title-input` — UnifiedExportDialog / PDF title field
- `unified-export-dialog-page-size-a4-button` — UnifiedExportDialog / A4 page size
- `unified-export-dialog-page-size-letter-button` — UnifiedExportDialog / Letter page size
- `unified-export-dialog-contents-checkbox` — UnifiedExportDialog / contents page toggle
- `unified-export-dialog-count-message` — UnifiedExportDialog / "n of m selected"
- `unified-export-dialog-reset-order-button` — UnifiedExportDialog / back to explorer order
- `unified-export-dialog-select-all-button` — UnifiedExportDialog / select all
- `unified-export-dialog-clear-button` — UnifiedExportDialog / clear selection
- `unified-export-dialog-list` — UnifiedExportDialog / file list
- `unified-export-dialog-empty-message` — UnifiedExportDialog / no exportable files
- `unified-export-dialog-progress` — UnifiedExportDialog / conversion progress
- `unified-export-dialog-error-message` — UnifiedExportDialog / export failure
- `unified-export-dialog-result-message` — UnifiedExportDialog / download result
- `unified-export-dialog-failure-list` — UnifiedExportDialog / per-file failures in preview
- `unified-export-dialog-preview-content` — UnifiedExportDialog / PDF preview root
- `unified-export-dialog-cancel-button` — UnifiedExportDialog / close
- `unified-export-dialog-preview-button` — UnifiedExportDialog / preview PDF
- `unified-export-dialog-export-button` — UnifiedExportDialog / export (download) PDF
- `unified-export-dialog-back-button` — UnifiedExportDialog / back from preview
- `unified-export-dialog-download-button` — UnifiedExportDialog / download from preview

## UnifiedExportRow
- `unified-export-row-<id>` — UnifiedExportRow / row
- `unified-export-row-checkbox-<id>` — UnifiedExportRow / include checkbox
- `unified-export-row-drag-handle-<id>` — UnifiedExportRow / drag handle
- `unified-export-row-move-up-button-<id>` — UnifiedExportRow / move up
- `unified-export-row-move-down-button-<id>` — UnifiedExportRow / move down

## CalendarPane
- `calendar-pane` — CalendarPane / root (focus target for shortcuts)
- `calendar-pane-title` — CalendarPane / period title ("November 2026")
- `calendar-pane-view-day-button` — CalendarPane / Day view button
- `calendar-pane-view-week-button` — CalendarPane / Week view button
- `calendar-pane-view-month-button` — CalendarPane / Month view button
- `calendar-pane-view-year-button` — CalendarPane / Year view button
- `calendar-pane-prev-button` — CalendarPane / previous period
- `calendar-pane-today-button` — CalendarPane / Today
- `calendar-pane-next-button` — CalendarPane / next period
- `calendar-pane-new-button` — CalendarPane / new event
- `calendar-pane-import-button` — CalendarPane / Import (file bar, opens CalendarImportDialog)
- `calendar-pane-ics-button` — CalendarPane / download .ics (file bar)
- `calendar-pane-error-message` — CalendarPane / invalid file message
- `calendar-pane-reset-button` — CalendarPane / "Start an empty calendar"

## CalendarImportDialog (CalendarPane)
- `calendar-import-dialog` — CalendarImportDialog / dialog root
- `calendar-import-dialog-header` — CalendarImportDialog / title bar
- `calendar-import-dialog-header-close-button` — CalendarImportDialog / close X
- `calendar-import-dialog-dropzone` — CalendarImportDialog / file dropzone
- `calendar-import-dialog-dropzone-input` — CalendarImportDialog / hidden file input
- `calendar-import-dialog-paste-input` — CalendarImportDialog / paste JSON or .ics textarea
- `calendar-import-dialog-status-message` — CalendarImportDialog / parse summary line
- `calendar-import-dialog-error-message` — CalendarImportDialog / parse or file error
- `calendar-import-dialog-mode-merge-button` — CalendarImportDialog / "Add to calendar" mode
- `calendar-import-dialog-mode-replace-button` — CalendarImportDialog / "Replace all events" mode
- `calendar-import-dialog-color-file-button` — CalendarImportDialog / "As in file" colour
- `calendar-import-dialog-color-<color>-button` — CalendarImportDialog / colour swatch
- `calendar-import-dialog-ai-trigger` — CalendarImportDialog / "Generate with AI" toggle
- `calendar-import-dialog-ai-chip-<id>-button` — CalendarImportDialog / quick request chip (holidays, school, observances)
- `calendar-import-dialog-ai-request-input` — CalendarImportDialog / "What should it make?" field
- `calendar-import-dialog-ai-prompt-output` — CalendarImportDialog / generated prompt (read-only)
- `calendar-import-dialog-copy-button` — CalendarImportDialog / Copy prompt
- `calendar-import-dialog-cancel-button` — CalendarImportDialog / Cancel
- `calendar-import-dialog-import-button` — CalendarImportDialog / Import N events

## MonthView (CalendarPane)
- `calendar-month-view` — MonthView / root
- `calendar-month-view-day-<YYYY-MM-DD>` — MonthView / day cell
- `calendar-month-view-day-<YYYY-MM-DD>-button` — MonthView / day number (opens Day view)
- `calendar-month-view-event-<eventId>` — MonthView / event chip
- `calendar-month-view-more-<YYYY-MM-DD>-button` — MonthView / "N more"

## TimeGridView (CalendarPane, Day + Week)
- `calendar-time-grid` — TimeGridView / root
- `calendar-time-grid-day-<YYYY-MM-DD>-button` — TimeGridView / day header
- `calendar-time-grid-column-<YYYY-MM-DD>` — TimeGridView / day column (drag / double-click to create)
- `calendar-time-grid-event-<eventId>-<YYYY-MM-DD>` — TimeGridView / timed event block
- `calendar-time-grid-event-<eventId>-<YYYY-MM-DD>-resize` — TimeGridView / resize handle
- `calendar-time-grid-allday-<eventId>-<YYYY-MM-DD>` — TimeGridView / all-day chip

## YearView (CalendarPane)
- `calendar-year-view` — YearView / root
- `calendar-year-view-month-<1-12>-button` — YearView / month title
- `calendar-year-view-day-<YYYY-MM-DD>-button` — YearView / day

## EventEditor (CalendarPane)
- `calendar-event-editor` — EventEditor / popover content
- `calendar-event-editor-title-input` — EventEditor / title
- `calendar-event-editor-emoji-button` — EventEditor / icon (emoji) button left of the title
- `calendar-event-editor-emoji-picker` — EventEditor / emoji picker popover
- `calendar-event-editor-emoji-search-input` — EmojiPickerPanel / search
- `calendar-event-editor-emoji-list` — EmojiPickerPanel / emoji grid
- `calendar-event-editor-emoji-<label>-button` — EmojiPickerPanel / one emoji (label kebab-cased, e.g. `grinning-face`)
- `calendar-event-editor-emoji-remove-button` — EventEditor / remove icon
- `calendar-event-editor-location-input` — EventEditor / location
- `calendar-event-editor-summary-message` — EventEditor / time summary line
- `calendar-event-editor-allday-input` — EventEditor / all-day checkbox
- `calendar-event-editor-start-date-input` — EventEditor / start date
- `calendar-event-editor-start-time-input` — EventEditor / start time
- `calendar-event-editor-end-date-input` — EventEditor / end date
- `calendar-event-editor-end-time-input` — EventEditor / end time
- `calendar-event-editor-color-<color>-button` — EventEditor / colour swatch
- `calendar-event-editor-notes-input` — EventEditor / notes
- `calendar-event-editor-attachments` / `-add-attachment-button` — EventEditor / attached files and file picker trigger
- `calendar-event-editor-attachment-<fileId>-open-button` / `-remove-button` — EventEditor / open or remove one attachment
- `calendar-event-editor-attachment-picker-dialog` / `-attachment-picker-search-input` — EventEditor / select any workspace file
- `calendar-event-editor-attachment-picker-option-<fileId>-button` / `-attachment-picker-empty-message` — EventEditor / choose a file or show no matches
- `calendar-event-editor-delete-button` — EventEditor / delete

## DataPane (.json / .yaml / .toml)
- `data-pane-status-message` — DataPane / first parse error (file bar; absent when the file parses)
- `data-pane-format-button` — DataPane / Format (JSON, YAML, TOML)
- `data-pane-mock-data-button` — DataPane / file-bar "Mock data" button, plain `.json` only (opens FakeDataDialog in JSON mode)
- `data-pane-source-input` — DataPane / Monaco source editor root

## SqlPane
- `sql-pane-run-button` — SqlPane / Run (file bar)
- `sql-pane-source-input` — SqlPane / Monaco SQL editor root
- `sql-pane-idle-message` — SqlPane / before first run / running
- `sql-pane-error-message` — SqlPane / SQLite error
- `sql-pane-results` — SqlPane / results root
- `sql-pane-summary-message` — SqlPane / timing + counts line
- `sql-pane-result-<n>-table` — SqlPane / nth result set (statement order)

## TspPane (`.tsp` TypeScript playground)
- `tsp-pane-run-button` — TspPane / Run (file bar)
- `tsp-pane-stop-button` — TspPane / Stop, while code runs (file bar)
- `tsp-pane-errors-button` — TspPane / "n errors" — opens Problems (file bar)
- `tsp-pane-inlay-toggle-button` — TspPane / inline type hints on/off (file bar)
- `tsp-pane-output-toggle-button` — TspPane / console panel show/hide (file bar)
- `tsp-pane-source-input` — TspPane / Monaco TypeScript editor root
- `tsp-pane-output` — TspPane / output panel root
- `tsp-pane-console-tab` — TspPane / Console tab
- `tsp-pane-problems-tab` — TspPane / Problems tab
- `tsp-pane-js-tab` — TspPane / JavaScript tab
- `tsp-pane-status-message` — TspPane / compiling / running / finished line
- `tsp-pane-clear-button` — TspPane / clear console
- `tsp-pane-console-content` — TspPane / console lines
- `tsp-pane-console-empty-message` — TspPane / console before a run or with no output
- `tsp-pane-problems-list` — TspPane / type errors and warnings
- `tsp-pane-problems-empty-message` — TspPane / no type errors
- `tsp-pane-problem-<n>-button` — TspPane / nth problem, jumps to it
- `tsp-pane-js-content` — TspPane / compiled JavaScript

## EnvPane (.env)
- `env-pane-source-input` — EnvPane / Monaco dotenv editor root
- `env-pane-status-message` — EnvPane / file-bar problem count button (absent when there are none); opens the problem list
- `env-pane-format-button` — EnvPane / Format (file bar; disabled while the file has syntax errors)
- `env-pane-problems-list` — EnvPane / popover listing every problem as "L<n> message" (touch has no Monaco hover)
- `env-pane-problem-<index>-button` — EnvPane / one problem; selects its line in the editor

## RegexPane (.regex)
- `regex-pane-text-input` — RegexPane / Monaco test-text editor root (left)
- `regex-pane-pattern-input` — RegexPane / one-line Monaco regex editor root
- `regex-pane-error-message` — RegexPane / pattern syntax error
- `regex-pane-copy-button` — RegexPane / copy `/pattern/flags` (file bar)

## RegexStatus (RegexPane, file bar)
- `regex-status-message` — RegexStatus / match count, "Invalid pattern", "Timed out"

## RegexFlags (RegexPane)
- `regex-flags-<flag>-button` — RegexFlags / flag toggle (g, i, m, s, u, y)

## RegexPanel (RegexPane, collapsible block)
- `regex-panel-<id>-toggle-button` — RegexPanel / collapse / expand (id: usage, suggestions)

## RegexUsage (RegexPane)
- `regex-usage-explain-button` — RegexUsage / show the explanation
- `regex-usage-matches-button` — RegexUsage / show the matches
- `regex-usage-count-message` — RegexUsage / total matches (inside the Matches switch)

## RegexExplain (RegexUsage)
- `regex-explain-list` — RegexExplain / rows container
- `regex-explain-row-<start>-<end>` — RegexExplain / one part (selects it in the expression)
- `regex-explain-empty-message` — RegexExplain / no pattern or unexplainable pattern

## RegexMatches (RegexUsage)
- `regex-matches-list` — RegexMatches / matches container
- `regex-matches-row-<startOffset>` — RegexMatches / one match (jumps to it)
- `regex-matches-empty-message` — RegexMatches / no matches, invalid, timed out

## RegexSuggestions (RegexPane)
- `regex-suggestions-count-message` — RegexSuggestions / number of hints (title bar)
- `regex-suggestions-list` — RegexSuggestions / hints container
- `regex-suggestions-<tipId>-item` — RegexSuggestions / one hint
- `regex-suggestions-<tipId>-button` — RegexSuggestions / hint's one-click fix
- `regex-suggestions-empty-message` — RegexSuggestions / no hints
- `regex-suggestions-recipe-<recipeId>-button` — RegexSuggestions / ready-made pattern

## CanvasPane (.canvas)
- `canvas-pane` — CanvasPane / root
- `canvas-pane-stage` — CanvasPane / Konva board (focusable)
- `canvas-pane-empty-message` — CanvasPane / hint on an empty board
- `canvas-pane-view-toolbar` — CanvasPane / history + zoom island (bottom left)
- `canvas-pane-undo-button` / `canvas-pane-redo-button` — CanvasPane / history
- `canvas-pane-zoom-out-button` / `canvas-pane-zoom-reset-button` / `canvas-pane-zoom-in-button` / `canvas-pane-fit-button` — CanvasPane / zoom
- `canvas-pane-export-png-button` — CanvasPane / download PNG (bottom right)
- `canvas-pane-tool-toolbar` — CanvasPane / tool bar (top centre)
- `canvas-pane-tool-{select|hand|pen|rect|ellipse|arrow|line|text|eraser}-button` — CanvasPane / tool
- `canvas-pane-image-button` — CanvasPane / add image (opens the file picker; also I, paste, drop)
- `canvas-pane-image-input` — CanvasPane / hidden image file input
- `canvas-pane-style-toolbar` — CanvasPane / style panel (left; shown for drawing tools or a selection)
- `canvas-pane-color-{ink|hex}-button` — CanvasPane / colour swatch
- `canvas-pane-width-{s|m|l}-button` — CanvasPane / stroke width
- `canvas-pane-fill-{none|tint}-button` — CanvasPane / fill (boxes)
- `canvas-pane-front-button` / `canvas-pane-back-button` — CanvasPane / bring to front, send to back (selection)
- `canvas-pane-open-image-source-button` — CanvasPane / open the source image for a placed image
- `canvas-pane-duplicate-button` / `canvas-pane-delete-button` — CanvasPane / duplicate, delete (selection)
- `canvas-pane-text-input` — CanvasPane / text being typed
- `canvas-pane-error-message` — CanvasPane / invalid file message
- `canvas-pane-reset-button` — CanvasPane / "Start a blank canvas"

## KanbanPane (.kanban)
- `kanban-pane` — KanbanPane / root
- `kanban-pane-count-message` — KanbanPane / "N columns · N cards" (file bar)
- `kanban-pane-error-message` — KanbanPane / invalid file message
- `kanban-pane-reset-button` — KanbanPane / "Start a new board"
- `kanban-pane-column-list` — KanbanPane / columns container
- `kanban-pane-add-column-button` — KanbanPane / "Add column"
- `kanban-pane-add-column-input` — KanbanPane / new column name

## ColumnView (KanbanPane)
- `kanban-pane-column-<columnId>` — ColumnView / column root (drag by header)
- `kanban-pane-column-<columnId>-title-input` — ColumnView / rename input
- `kanban-pane-column-<columnId>-count-message` — ColumnView / card count
- `kanban-pane-column-<columnId>-menu-trigger` — ColumnView / "…" menu
- `kanban-pane-column-<columnId>-rename-item` — ColumnView / Rename
- `kanban-pane-column-<columnId>-done-item` — ColumnView / mark as done column
- `kanban-pane-column-<columnId>-delete-item` — ColumnView / Delete column
- `kanban-pane-column-<columnId>-card-list` — ColumnView / cards container
- `kanban-pane-column-<columnId>-add-card-button` — AddCard / "Add card"
- `kanban-pane-column-<columnId>-add-card-input` — AddCard / new card title

## SortableCard (KanbanPane)
- `kanban-pane-card-<cardId>` — SortableCard / card (drag; click to edit)
- `kanban-pane-card-<cardId>-initial-message` — CardFace / initial date
- `kanban-pane-card-<cardId>-dates-message` — CardFace / start – due line
- `kanban-pane-card-<cardId>-end-message` — CardFace / end date (red when after due)

## CardEditor (KanbanPane)
- `kanban-card-editor` — CardEditor / popover content
- `kanban-card-editor-title-input` — CardEditor / title
- `kanban-card-editor-notes-input` — CardEditor / notes
- `kanban-card-editor-attachments` / `-add-attachment-button` — CardEditor / attached files and file picker trigger
- `kanban-card-editor-attachment-<fileId>-open-button` / `-remove-button` — CardEditor / open or remove one attachment
- `kanban-card-editor-attachment-picker-dialog` / `-attachment-picker-search-input` — CardEditor / select any workspace file
- `kanban-card-editor-attachment-picker-option-<fileId>-button` / `-attachment-picker-empty-message` — CardEditor / choose a file or show no matches
- `kanban-card-editor-initial-input` — CardDateField / initial date
- `kanban-card-editor-start-input` — CardDateField / start date
- `kanban-card-editor-end-input` — CardDateField / end date
- `kanban-card-editor-due-input` — CardDateField / due date
- `kanban-card-editor-color-none-button` — CardEditor / no label
- `kanban-card-editor-color-<color>-button` — CardEditor / label colour
- `kanban-card-editor-delete-button` — CardEditor / delete

## NameInput (explorer create / rename)
- `tree-create-input-option-<index>` — NameInput / suggested name in the create list
- `tree-rename-input-<id>-suggestions` — NameInput / suggested-names list while renaming
- `tree-rename-input-<id>-option-<index>` — NameInput / suggested name in the rename list

## Explorer footer
- `explorer-notice-dismiss-button` — Explorer / dismiss "Skipped unsupported" notice
- `explorer-flash-message` — Explorer footer / short-lived "Copied path" confirmation
- `explorer-spare-area` — Explorer / empty space below the last row (click clears the selection, double-click names a new file)

## ExplorerSearch (explorer search bar)
- `explorer-search` — ExplorerSearch / root under the explorer header
- `explorer-search-input` — ExplorerSearch / filter-by-name or search-inside-files field
- `explorer-search-input-clear-button` — ExplorerSearch / clear the query
- `explorer-search-summary-message` — ExplorerSearch / "N of M files" while the name / type filter is on
- `explorer-search-options-trigger` — ExplorerSearch / the one search-and-filter options button
- `explorer-search-options-count-message` — ExplorerSearch / badge: how many options are on (contents search + each type)
- `explorer-search-options-content` — ExplorerSearch / options menu
- `explorer-search-options-name-item` — options menu / search file names
- `explorer-search-options-content-item` — options menu / search file contents
- `explorer-search-options-kind-<kind>-item` — options menu / keep only this file type (`<kind>`: a `FileKind`, e.g. `markdown`)
- `explorer-search-options-reset-item` — options menu / back to names, every type

## Explorer filter / content results
- `explorer-no-matches-message` — Explorer / the name or type filter left no row
- `explorer-no-matches-clear-button` — Explorer / clear that filter
- `explorer-results-list` — ContentResults / list of matches inside files
- `explorer-results-summary-message` — ContentResults / "N matches in M files"
- `explorer-results-busy-message` — ContentResults / "Searching…" before the first hit
- `explorer-results-empty-message` — ContentResults / nothing matched
- `explorer-results-clear-button` — ContentResults / clear the search
- `explorer-results-group-<fileId>` — ContentResults / one file's group
- `explorer-results-file-<fileId>-button` — ContentResults / file header (click folds, double-click opens)
- `explorer-results-hit-<hitId>-button` — ContentResults / one matching line (opens the file)

## NodeMenu copy actions
- `node-menu-copy-name-item` — NodeMenu / copy the row's name
- `node-menu-copy-path-item` — NodeMenu / copy the row's path (⌘⇧C in the tree)
- `node-menu-copy-paths-item` — NodeMenu (multi-selection) / copy every selected path

## StatusBar
- `status-bar` — StatusBar / root
- `status-bar-quick-open-button` — StatusBar / "Go to file" (quick open)
- `status-bar-folder` — StatusBar / folder of the open file (hidden below `md`)
- `status-bar-save-state` — StatusBar / Saved · Saving… · Not saved, for the open file
- `status-bar-workspace-count` — StatusBar / file and folder counts, while nothing is open
- `status-bar-selected` — StatusBar / item selected in the explorer, while nothing is open

## PaneToolbar (EditorArea)
- `pane-download-button` — PaneToolbar / download the active file
- `pane-save-error-message` — PaneToolbar / "Not saved" warning, shown only when a save fails

## Explorer multi-select
- `explorer-selection-count` — Explorer footer / "N selected" when several rows are selected
- `node-menu-clear-selection-item` — NodeMenu (multi-selection) / select only this row
- `node-menu-delete-selection-item` — NodeMenu (multi-selection) / delete every selected row

## Explorer sort
- `explorer-sort-button` — Explorer header / "Sort all folders" dropdown trigger
- `explorer-sort-{key}-item` — Explorer header sort dropdown / sort every folder; `{key}`: `name`, `name-desc`, `modified`, `created`, `type`
- `node-menu-sort-trigger` — NodeMenu / "Sort contents by" (folder) or "Sort folder by" (file) submenu trigger
- `node-menu-sort-{key}-item` — NodeMenu sort submenu / sort that folder's direct contents; same `{key}` values

## Explorer header "More" menu (narrow sidebar)
Actions fold in here as the sidebar narrows (`FOLD` in Explorer.tsx); each item exists only once its action has left the row.
- `explorer-more-button` — Explorer header / "More actions" dropdown trigger
- `explorer-more-new-folder-item` — More menu / new folder (narrowest)
- `explorer-more-import-item` — More menu / import files from the computer
- `explorer-more-hub-item` — More menu / open the workspace hub
- `explorer-more-export-pdf-item` — More menu / export files as one PDF
- `explorer-more-backup-item` — More menu / export workspace backup
- `explorer-more-restore-item` — More menu / import workspace backup
- `explorer-more-expand-item` — More menu / expand all folders
- `explorer-more-collapse-item` — More menu / collapse all folders
- `explorer-more-sort-item` — More menu / "Sort all folders by" submenu trigger
- `explorer-more-sort-{key}-item` — More menu sort submenu / sort every folder; same `{key}` values

## DiffPane (.diff)
- `diff-pane-picker` — DiffPane / file picker card (shown until two files are chosen)
- `diff-pane-left-slot-button` — DiffPane / Original slot (click to fill it next)
- `diff-pane-right-slot-button` — DiffPane / Changed slot (click to fill it next)
- `diff-pane-left-clear-button` — DiffPane / clear the Original pick
- `diff-pane-right-clear-button` — DiffPane / clear the Changed pick
- `diff-pane-picker-swap-button` — DiffPane / swap the two picks
- `diff-pane-search-input` — DiffPane / filter the file list
- `diff-pane-option-<fileId>` — DiffPane / file row (fills the active slot)
- `diff-pane-compare-button` — DiffPane / start the comparison
- `diff-pane-cancel-button` — DiffPane / leave the picker, keep current pair
- `diff-pane-missing-message` — DiffPane / a compared file was deleted
- `diff-pane-view` — DiffPane / diff body
- `diff-pane-identical-message` — DiffPane / files have no differences
- `diff-pane-stats` — DiffPane / +added −removed counts (file bar)
- `diff-pane-layout-split-button` — DiffPane / side-by-side layout (file bar)
- `diff-pane-layout-unified-button` — DiffPane / inline layout (file bar)
- `diff-pane-whitespace-button` — DiffPane / ignore whitespace toggle (file bar)
- `diff-pane-copy-button` — DiffPane / copy unified patch (file bar)
- `diff-pane-download-button` — DiffPane / download .patch (file bar)
- `diff-pane-swap-button` — DiffPane / swap original and changed (file bar)
- `diff-pane-change-button` — DiffPane / reopen the picker (file bar)
- `diff-pane-open-left-button` — DiffPane / open the original file
- `diff-pane-open-right-button` — DiffPane / open the changed file

## QuickOpen
- `quick-open-dialog` — QuickOpen / dialog root
- `quick-open-search-input` — QuickOpen / search field
- `quick-open-result-list` — QuickOpen / results list
- `quick-open-file-item-<id>` — QuickOpen / file row (per node id)
- `quick-open-folder-item-<id>` — QuickOpen / folder row (per node id)
- `quick-open-create-file-item-<ext>` — QuickOpen / create-file row, one per suggested format (`md`, `csv`, …)
- `quick-open-create-folder-item` — QuickOpen / "Create folder …" row
- `quick-open-create-file-item-<ext>-error-message` / `quick-open-create-folder-item-error-message` — QuickOpen / why the typed path can't be created
- `quick-open-command-item-<command-id>` — QuickOpen / command row (`:` mode)
- `quick-open-content-item-<file-id>:<line>` — QuickOpen / search-in-files hit (`#` mode)
- `quick-open-content-hint-message` — QuickOpen / `#` mode hint before typing
- `quick-open-busy-message` — QuickOpen / "Searching…" status
- `quick-open-help-item-<mode>` — QuickOpen / mode row (`?` mode)
- `quick-open-create-usage-message` — QuickOpen / `:create` syntax line
- `quick-open-cmd-usage-message` — QuickOpen / `:cmd` syntax line
- `quick-open-cmd-run-item` — QuickOpen / `:cmd` "Run N commands" row
- `quick-open-cmd-step-item-<index>` — QuickOpen / `:cmd` one step and what it will do
- `quick-open-cmd-step-item-<index>-error-message` — QuickOpen / `:cmd` why that step can't run
- `quick-open-create-open-item-<id>` — QuickOpen / `:create` name already taken: open that file
- `quick-open-link-usage-message` — QuickOpen / `:link` syntax line
- `quick-open-link-source-error-message` — QuickOpen / `:link` source can't be used
- `quick-open-link-file-item-<id>` — QuickOpen / `:link` existing-file completion (source or target)
- `quick-open-link-new-item-<name>` — QuickOpen / `:link` new-target completion
- `quick-open-link-error-item-<index>` — QuickOpen / `:link` target problem row
- `quick-open-link-create-item` — QuickOpen / `:link` "Create link" row
- `quick-open-empty-message` — QuickOpen / animated empty state of the current mode
- `quick-open-empty-create-button` / `quick-open-empty-link-button` / `quick-open-empty-cmd-button` / `quick-open-empty-math-button` / `quick-open-empty-timer-button` / `quick-open-empty-ask-button` / `quick-open-empty-help-button` — QuickOpen / `:` mode empty state: try `:create`, `:link`, `:cmd`, `:math`, `:timer`, `:ask`, `?`
- `quick-open-<command>-token` — QuickOpen / command chip at the start of the search field (`cmd`, `create`, `math`, `link`, `convert`, `theme`, `timer`, `random`, `ask`)
- `quick-open-convert-usage-message` — QuickOpenTools / `:convert` syntax line
- `quick-open-convert-no-file-message` / `quick-open-convert-no-targets-message` — QuickOpenTools / `:convert` with no active file / a file with no conversions
- `quick-open-convert-item-<target-id>` — QuickOpenTools / `:convert` target row (`yml`, `csv`, `pdf`, `img-png`, …)
- `quick-open-convert-item-<target-id>-error-message` — QuickOpenTools / why that target can't hold the file
- `quick-open-theme-usage-message` — QuickOpenTools / `:theme` syntax line
- `quick-open-theme-default-item` — QuickOpenTools / `:theme` "Default app theme" row
- `quick-open-theme-item-<id>` — QuickOpenTools / `:theme` `.theme` file row (per node id)
- `quick-open-theme-active-message` — QuickOpenTools / "active" badge on the theme in use
- `quick-open-theme-create-item` — QuickOpenTools / `:theme` "Create a .theme file…" row (no themes yet)
- `quick-open-timer-usage-message` — QuickOpenTools / `:timer` syntax line
- `quick-open-timer-hint-message` / `quick-open-timer-try-<text>-button` — QuickOpenTools / `:timer` examples before a time is typed
- `quick-open-timer-error-message` — QuickOpenTools / why the typed text isn't a time
- `quick-open-timer-start-item` — QuickOpenTools / `:timer` "Start …" row
- `quick-open-timer-save-item` / `quick-open-timer-create-item` / `quick-open-timer-create-item-error-message` — QuickOpenTools / `:timer` save to `.timer` rows
- `quick-open-random-usage-message` — QuickOpenTools / `:random` syntax line
- `quick-open-random-hint-message` / `quick-open-random-try-<text>-button` — QuickOpenTools / `:random` examples before anything is typed
- `quick-open-random-error-message` — QuickOpenTools / why the typed text can't be drawn from
- `quick-open-random-answer-item` / `quick-open-random-answer-message` — QuickOpenTools / `:random` draw card (Enter copies) and the drawn value
- `quick-open-random-again-item` — QuickOpenTools / `:random` "Draw again" row
- `quick-open-random-save-item` / `quick-open-random-create-item` / `quick-open-random-create-item-error-message` — QuickOpenTools / `:random` save to `.random` rows
- `quick-open-ask-usage-message` — QuickOpenTools / `:ask` syntax line
- `quick-open-ask-hint-message` — QuickOpenTools / `:ask` hint before a question is typed
- `quick-open-ask-no-key-message` — QuickOpenTools / no `.gemini` / `.openrouter` key file yet
- `quick-open-ask-new-item` / `quick-open-ask-about-item` — QuickOpenTools / "Ask in a new chat" / "Ask about <file>" rows
- `quick-open-math-usage-message` — QuickOpen / `:math` syntax line
- `quick-open-math-hint-message` — QuickOpen / `:math` hint before an expression is typed
- `quick-open-math-try-<expr>-button` — QuickOpen / `:math` example chip (`1-1`, `5-km-to-mile`, `20-of-80`) that fills in the expression
- `quick-open-math-answer-item` — QuickOpen / `:math` answer row (Enter copies)
- `quick-open-math-answer-message` — QuickOpen / `:math` answer or error text
- `quick-open-math-save-item` — QuickOpen / `:math` "Save to a .math file…" row (completes `> `)
- `quick-open-math-create-item` — QuickOpen / `:math … > name` "Create name.math" row
- `quick-open-math-create-item-error-message` — QuickOpen / why that .math file can't be created
- `quick-open-footer-scroll-left-button` / `quick-open-footer-scroll-right-button` — QuickOpen / footer ‹ › scroll arrows (ScrollRow `quick-open-footer`; only while it overflows that way)
- `quick-open-files-button` — QuickOpen / footer "Files" mode button
- `quick-open-commands-button` — QuickOpen / footer "Commands" mode button
- `quick-open-search-button` — QuickOpen / footer "Search in files" mode button
- `quick-open-help-button` — QuickOpen / footer "Help" mode button

## QrPane
- `qr-pane` — QrPane / root
- `qr-pane-format-select` — QrPane / download format (file bar)
- `qr-pane-copy-button` — QrPane / copy PNG to clipboard
- `qr-pane-download-button` — QrPane / download image
- `qr-pane-preview-content` — QrPane / rendered QR code
- `qr-pane-data-message` — QrPane / encoded string
- `qr-pane-parse-error-message` — QrPane / invalid file
- `qr-pane-action-error-message` — QrPane / copy / download / logo error
- `qr-pane-kind-<text|wifi|email|phone|sms>-button` — QrPane / content type
- `qr-pane-text-input` / `qr-pane-ssid-input` / `qr-pane-password-input` / `qr-pane-email-input` / `qr-pane-subject-input` / `qr-pane-body-input` / `qr-pane-phone-input` / `qr-pane-message-input` — QrPane / content fields
- `qr-pane-security-select` / `qr-pane-hidden-checkbox` — QrPane / Wi-Fi options
- `qr-pane-dot-type-select` / `qr-pane-gradient-checkbox` / `qr-pane-gradient-type-select` / `qr-pane-gradient-angle-input` — QrPane / dots
- `qr-pane-corner-square-type-select` / `qr-pane-corner-dot-type-select` — QrPane / corners
- `qr-pane-<dot|gradient|corner-square|corner-dot|background>-color-picker-input` — QrPane / colour picker
- `qr-pane-<dot|gradient|corner-square|corner-dot|background>-color-hex-input` — QrPane / colour hex field
- `qr-pane-transparent-checkbox` — QrPane / transparent background
- `qr-pane-background-round-input` — QrPane / background corner radius
- `qr-pane-logo-file-input` / `qr-pane-logo-button` / `qr-pane-logo-remove-button` — QrPane / logo
- `qr-pane-logo-size-input` / `qr-pane-logo-margin-input` / `qr-pane-logo-hide-dots-checkbox` — QrPane / logo options
- `qr-pane-size-input` / `qr-pane-margin-input` / `qr-pane-error-correction-select` / `qr-pane-shape-select` — QrPane / output
- `qr-pane-reset-button` — QrPane / reset style

## TimerPane
- `timer-pane` — TimerPane / root (Space = play / pause)
- `timer-pane-loop-button` / `timer-pane-sound-button` — TimerPane / queue options (file bar)
- `timer-pane-parse-error-message` — TimerPane / invalid file
- `timer-pane-countdown` — Countdown / ring root
- `timer-pane-hero-label-message` / `timer-pane-clock-message` / `timer-pane-caption-message` — Countdown / label, time, queue position
- `timer-pane-play-button` / `timer-pane-reset-button` / `timer-pane-skip-button` — Countdown / play-pause, stop, skip
- `timer-pane-summary-message` / `timer-pane-empty-message` — TimerPane / queue summary, no timers
- `timer-pane-list` — TimerPane / queue rows
- `timer-pane-timer-<id>-item` — QueueRow / row (click to select)
- `timer-pane-timer-<id>-label-input` / `-h-input` / `-m-input` / `-s-input` — QueueRow / name and duration
- `timer-pane-timer-<id>-clock-message` — QueueRow / remaining time while running
- `timer-pane-timer-<id>-start-button` / `-pause-button` / `-resume-button` / `-reset-button` — QueueRow / run this timer alone
- `timer-pane-timer-<id>-drag-button` — QueueRow / drag handle (also Space + arrow keys)
- `timer-pane-timer-<id>-delete-button` — QueueRow / delete
- `timer-pane-add-<minutes>-button` — TimerPane / add preset timer
- `timer-pane-alerts-button` — TimerPane / enable desktop notifications

## TimerDock
- `timer-dock` — TimerDock / root (bottom-right)
- `timer-dock-collapse-button` / `timer-dock-expand-button` — TimerDock / minimise ⇄ pill
- `timer-dock-run-<run-key>-item` — TimerDock / live timer toast
- `timer-dock-run-<run-key>-pause-button` / `-resume-button` / `-stop-button` / `-open-button` — TimerDock / live controls
- `timer-dock-notice-<notice-id>-item` — TimerDock / "time's up" toast
- `timer-dock-notice-<notice-id>-dismiss-button` / `-open-button` — TimerDock / notice actions

## ChatPane
- `chat-pane-compact-button` — ChatPane / token meter beside Send; folds older messages ("Compact")
- `chat-pane-memory-message` — ChatPane / "Earlier messages are summarized" divider
- `chat-pane-memory-toggle-button` — ChatPane / view / hide the summary
- `chat-pane-memory-undo-button` — ChatPane / undo the compact
- `chat-pane-title-message` — ChatPane / "Name this chat …?" banner
- `chat-pane-title-rename-button` — ChatPane / rename to the suggested name
- `chat-pane-title-dismiss-button` — ChatPane / keep the current name
- `chat-pane` — ChatPane / root
- `chat-setup-trigger` / `chat-setup-content` — ChatSetup / file-bar button (provider · key · model) and its popover
- `chat-setup-provider-<gemini|openrouter>-item` — ChatSetup / provider radio
- `chat-setup-key-<fileId>-<name>-item` / `chat-setup-manage-keys-button` — ChatSetup / API key radio and manage button
- `chat-setup-model-search-input` / `chat-setup-model-list` / `chat-setup-model-custom-item` — ChatSetup / model combobox
- `chat-setup-agent-none-item` / `chat-setup-agent-<fileId>-item` / `chat-setup-agent-<fileId>-edit-button` / `chat-setup-agent-new-button` — ChatSetup / agent rules (`agent.md`) radio, open-to-edit pencil, and "New agent.md" (only while the workspace has none)
- `<prefix>-prompt-editor` / `<prefix>-prompt-name-input` / `<prefix>-prompt-text-input` / `<prefix>-prompt-save-button` / `<prefix>-prompt-cancel-button` / `<prefix>-prompt-delete-button` / `<prefix>-prompt-error-message` — PromptEditor / write a prompt into its `.prompt` file
- `<prefix>-prompt-ai-button` / `<prefix>-prompt-ai-stop-button` / `<prefix>-prompt-ai-undo-button` / `<prefix>-prompt-ai-message` — PromptEditor / AI "Improve" / "Write it", stop, undo, and the token size note
- `<prefix>-prompt-voice-button` / `<prefix>-prompt-voice-error-message` — PromptEditor / dictate into the prompt text, and its error
- `<prefix>-prompt-voice-mode-button` / `<prefix>-prompt-voice-mode-normal-item` / `<prefix>-prompt-voice-mode-enhanced-item` — MicButton / chevron half of the microphone pill, and its Normal / Enhanced choices
- `ask-ai-panel-question-<id>-prompt` — AskAiPanel / name of the saved prompt a question was sent with
- `ask-ai-panel-insert-button` — AskAiPanel / "Insert": put the answer at the file's cursor (whole-file asks in editors that can take text)
- `ask-ai-panel-voice-button` / `ask-ai-panel-voice-error-message` — AskAiPanel / dictate a question (asked when the words are in), and its error
- `ask-ai-panel-voice-mode-button` / `ask-ai-panel-voice-mode-normal-item` / `ask-ai-panel-voice-mode-enhanced-item` — MicButton / chevron half of the microphone pill, and its Normal / Enhanced choices
- `ask-ai-panel-model-button` — AskAiPanel / footer "Provider · model · key" button; opens the picker
- `<prefix>-picker` / `<prefix>-picker-provider-<gemini|openrouter>-item` / `<prefix>-picker-key-<fileId>-<name>-item` / `<prefix>-picker-manage-keys-button` — AiPicker / provider and key radios, manage keys (prefix `ask-ai-panel`)
- `<prefix>-picker-model-search-input` / `<prefix>-picker-model-list` / `<prefix>-picker-model-custom-item` — AiPicker / model combobox (prefix `ask-ai-panel`)
- `<prefix>-quick-<slug>-button` / `<prefix>-prompt-<fileId>-<name>-button` / `<prefix>-prompt-<fileId>-<name>-edit-button` / `<prefix>-prompt-new-button` — PromptChips / built-in quick question (only while no `.prompt` entries exist), workspace prompt chip (sends the prompt), its edit pencil, and "+" for a new one (prefix `ask-ai-panel`, `chat-pane`)
- `chat-setup-temperature-input` — ChatSetup / temperature
- `chat-pane-clear-button` — ChatPane / file-bar clear action
- `chat-pane-save-button` — ChatPane / file-bar "Save conversation" (opens ChatSaveDialog)
- `chat-pane-transcript-button` — ChatPane / file-bar open the Markdown note the chat was saved to
- `chat-save-dialog` — ChatSaveDialog / root
- `chat-save-dialog-name-input` — ChatSaveDialog / note file name (`.md` added when missing)
- `chat-save-dialog-search-input` / `chat-save-dialog-folder-<id|root>-item` — ChatSaveDialog / folder filter and folder rows
- `chat-save-dialog-new-folder-button` / `-new-folder-input` / `-new-folder-create-button` / `-new-folder-cancel-button` — ChatSaveDialog / make a folder inside the picked one
- `chat-save-dialog-path` / `chat-save-dialog-error-message` — ChatSaveDialog / where the note lands, and why it can't be saved
- `chat-save-dialog-cancel-button` / `chat-save-dialog-save-button` — ChatSaveDialog / footer actions
- `chat-pane-context` — ChatContext / compact live context chips for `@` file references
- `chat-pane-context-<fileId>-remove-button` — ChatContext / remove a referenced file from the draft context
- `chat-pane-context-<fileId>-part-button` — ChatContext / which prompt of a `.prompter` file to send (shown with 2+)
- `chat-pane-context-<fileId>-part-<promptId|all>-item` — ChatContext / one choice of that menu
- `chat-pane-context-<fileId>-note-message` — ChatContext / the prompt file is empty or can't be read
- `chat-pane-message-list` — ChatPane / messages
- `chat-pane-message-<id>-item` — ChatPane / message
- `chat-pane-message-<id>-attachments` / `-sources` — ChatPane / file context on a user message and linked sources on the answer
- `chat-pane-message-<id>-prompt` — ChatPane / name of the saved prompt a user message was sent with
- `chat-pane-message-<id>-source-<index>-button` — ChatPane / open a source file from an answer
- `chat-pane-message-<id>-copy-button` / `-regenerate-button` / `-delete-button` — ChatPane / message actions
- `chat-pane-no-key-message` / `chat-pane-create-key-button` — ChatPane / no API key state
- `chat-pane-empty-message` / `chat-pane-parse-error-message` — ChatPane / status text
- `chat-pane-pending-message` — ChatPane / "Thinking · Ns" while a reply has not started
- `chat-composer` — ChatComposer / rich-text message box root
- `chat-pane-voice-button` — ChatPane (MicButton) / microphone toggle: dictate a message, press again to stop and transcribe; a spinner that cancels while transcribing / rewriting (only with an API key; hidden while the voice model downloads)
- `chat-pane-voice-mode-button` / `chat-pane-voice-mode-normal-item` / `chat-pane-voice-mode-enhanced-item` — MicButton / chevron half of the microphone pill: Normal (Whisper only, on the device) or Enhanced (Whisper, then the AI rewrites it); shared by every microphone
- `chat-pane-voice-heard-message` — ChatPane / debug: Whisper's raw words before the rewrite (while `DEBUG_HIDE_VOICE_LINE`)
- `chat-pane-voice-hint-message` — ChatPane / "English only" note while dictating
- `chat-pane-send-button` / `chat-pane-stop-button` — ChatPane / composer actions (round, icon-only)
- `chat-pane-prompt-chips` / `chat-pane-prompt-chips-scroll-left-button` / `chat-pane-prompt-chips-scroll-right-button` — ChatPane / scrolling prompt chip row (PromptChips `scroll`) and its arrows

## AppInfoPane (`app.info`)
- `app-info-pane` — AppInfoPane / root
- `app-info-pane-sort-button` — AppInfoPane / by type ⇄ A→Z (file bar)
- `app-info-pane-replay-button` — AppInfoPane / replay list animation (file bar)
- `app-info-pane-list` — AppInfoPane / file-type list
- `app-info-pane-row-<kind>` — AppInfoPane / one file type: icon, extensions, library chips

## AppStatePane (`app.state`)
- `app-state-pane` — AppStatePane / root
- `app-state-pane-pause-button` — AppStatePane / pause ⇄ resume live updates (file bar)
- `app-state-pane-expand-button` — AppStatePane / expand all (file bar)
- `app-state-pane-collapse-button` — AppStatePane / collapse to slices (file bar)
- `app-state-pane-fit-button` — AppStatePane / fit tree to view (file bar)
- `app-state-pane-graph` — AppStatePane / d3 tree SVG
- `app-state-pane-node-<path>` — AppStatePane / tree node, e.g. `app-state-pane-node-$.fs.nodes`
- `app-state-pane-<files|folders|tabs|updates>-count-message` — AppStatePane / store counter
- `app-state-pane-detail-content` — AppStatePane / selected value JSON

## UnifiedExportDialog (redesign additions)
- `unified-export-dialog-new-note-button` — UnifiedExportDialog / empty state "New note"
- `unified-export-dialog-import-button` — UnifiedExportDialog / empty state "Import files"
- `unified-export-dialog-summary-message` — UnifiedExportDialog / footer "2 Text · 1 Table" summary

## ImagePane (`.img` files)
- `image-pane-import` — ImagePane / importer root (empty `.img`, or Replace)
- `image-pane-import-upload` — ImagePane / image drop zone
- `image-pane-import-error-message` — ImagePane / unreadable or rejected file
- `image-pane-import-cancel-button` — ImagePane / keep current image (Replace)
- `image-pane` — ImagePane / editor root
- `image-pane-error-message` — ImagePane / decode failure
- `image-pane-error-replace-button` — ImagePane / import another image after a failure
- `image-pane-undo-button` / `image-pane-redo-button` — ImagePane / history (file bar)
- `image-pane-zoom-out-button` / `image-pane-zoom-button` / `image-pane-zoom-in-button` — ImagePane / zoom (file bar; middle toggles Fit ⇄ 100%)
- `image-pane-replace-button` — ImagePane / import a different image (file bar)
- `image-pane-copy-button` — ImagePane / copy edited image as PNG (file bar)
- `image-pane-send-to-board-button` — ImagePane / open the board handoff menu
- `image-pane-send-canvas-item` / `image-pane-send-moodboard-item` — ImagePane / create a canvas or moodboard with the edited image and a source link
- `image-pane-save-button` — ImagePane / save edits (file bar)
- `image-pane-preview-content` — ImagePane / image frame (click copies the pixel colour)
- `image-pane-status` — ImagePane / status line
- `image-pane-size-message` — ImagePane / size · format · bytes
- `image-pane-readout-message` — ImagePane / hovered pixel colour + position
- `image-pane-notice-message` — ImagePane / info or error notice
- `image-pane-save-format-message` — ImagePane / edits saved in another format
- `image-pane-edit-tab-trigger` / `image-pane-adjust-tab-trigger` / `image-pane-export-tab-trigger` — ImagePane / tool tabs
- `image-pane-aspect-<free|original|1-1|4-3|3-2|16-9|4-5|9-16>-button` — ImagePane / crop aspect
- `image-pane-crop-button` / `image-pane-crop-apply-button` / `image-pane-crop-cancel-button` — ImagePane / crop
- `image-pane-crop-x-input` / `-y-input` / `-width-input` / `-height-input` — ImagePane / crop rectangle in px
- `image-pane-rotate-left-button` / `image-pane-rotate-right-button` / `image-pane-flip-horizontal-button` / `image-pane-flip-vertical-button` / `image-pane-trim-button` — ImagePane / transform
- `image-pane-resize-width-input` / `image-pane-resize-height-input` / `image-pane-lock-ratio-switch` / `image-pane-scale-<25|50|200>-button` / `image-pane-resize-apply-button` — ImagePane / resize
- `image-pane-revert-button` — ImagePane / revert to original
- `image-pane-preset-<none|mono|noir|sepia|vintage|vivid|warm|cool|fade>-button` — ImagePane / adjustment presets
- `image-pane-<brightness|contrast|saturation|temperature|hue|grayscale|sepia|blur|sharpen|vignette>-slider` — ImagePane / adjustments (thumb: `…-slider-thumb`)
- `image-pane-invert-switch` / `image-pane-adjust-reset-button` — ImagePane / invert, reset adjustments
- `image-pane-format-select` / `image-pane-quality-slider` / `image-pane-background-input` — ImagePane / export settings
- `image-pane-export-download-button` / `image-pane-export-convert-button` / `image-pane-export-save-copy-button` — ImagePane / download, convert this file, save as new `.img`

## ConvertMenu (NodeMenu "Convert to" submenu)
- `node-menu-convert-{id}` — ConvertMenu / "Convert to" submenu trigger for file `{id}`
- `node-menu-convert-{target}-item` — ConvertMenu / one target: `json`, `yml`, `yaml`, `toml`, `env`, `csv`, `md`, `txt`, `pdf`, `img-{format}` (e.g. `img-png`)
- `node-menu-convert-problem-message` — ConvertMenu / why a target is unavailable
Note: `explorer-notice-dismiss-button` also shows a failed conversion (Explorer footer)

## BookmarkPane
- `bookmark-pane` — BookmarkPane / root (paste or drop a link to save it, `/` focuses search)
- `bookmark-pane-previews-button` / `bookmark-pane-import-button` / `bookmark-pane-import-input` — BookmarkPane / fetch missing previews, import browser bookmarks.html (file bar)
- `bookmark-pane-grid-view-button` / `bookmark-pane-list-view-button` / `bookmark-pane-add-button` — BookmarkPane / view toggle, add (file bar)
- `bookmark-pane-all-button` / `bookmark-pane-favorites-button` / `bookmark-pane-unsorted-button` — BookmarkPane / collections (drop a card on favorites / unsorted)
- `bookmark-pane-add-folder-button` / `bookmark-pane-folder-list` — BookmarkPane / new top-level folder, folder tree
- `bookmark-pane-tag-list` / `bookmark-pane-tag-<tag>-button` — BookmarkPane / tag filter toggles
- `bookmark-pane-search-input` / `bookmark-pane-sort-select` — BookmarkPane / search, sort
- `bookmark-pane-active-tag-<tag>-button` — BookmarkPane / remove an active tag filter
- `bookmark-pane-parse-error-message` — BookmarkPane / invalid file
- `bookmark-pane-notice-message` / `bookmark-pane-notice-undo-button` / `bookmark-pane-notice-dismiss-button` — BookmarkPane / status notice, undo delete
- `bookmark-pane-list` / `bookmark-pane-empty-message` / `bookmark-pane-clear-filters-button` — BookmarkPane / cards, empty state
- `bookmark-pane-empty-add-button` — BookmarkPane / empty state: open the Add bookmark dialog

## BookmarkFolderRow
- `bookmark-folder-row-<id>-item` / `-button` — BookmarkFolderRow / row, open folder (double-click renames; drop a card to move it)
- `bookmark-folder-row-<id>-name-input` — BookmarkFolderRow / rename field
- `bookmark-folder-row-<id>-add-button` / `-rename-button` / `-delete-button` — BookmarkFolderRow / sub-folder, rename, delete

## BookmarkCard
- `bookmark-card-<id>-item` — BookmarkCard / card or list row (draggable)
- `bookmark-card-<id>-link` — BookmarkCard / title link (new tab)
- `bookmark-card-<id>-tag-<tag>-button` — BookmarkCard / filter by tag
- `bookmark-card-<id>-favorite-button` / `-copy-button` / `-refresh-button` / `-edit-button` / `-delete-button` — BookmarkCard / actions

## BookmarkDialog
- `bookmark-dialog` — BookmarkDialog / add / edit dialog root
- `bookmark-dialog-url-input` / `bookmark-dialog-title-input` / `bookmark-dialog-description-input` — BookmarkDialog / fields
- `bookmark-dialog-folder-select` / `bookmark-dialog-favorite-button` — BookmarkDialog / folder, favorite
- `bookmark-dialog-tags-input` / `bookmark-dialog-tag-<tag>-remove-button` — BookmarkDialog / tags
- `bookmark-dialog-preview-content` / `bookmark-dialog-preview-button` — BookmarkDialog / website preview, fetch / refresh
- `bookmark-dialog-error-message` / `bookmark-dialog-duplicate-message` — BookmarkDialog / invalid address, already saved
- `bookmark-dialog-cancel-button` / `bookmark-dialog-save-button` — BookmarkDialog / actions

## PptxPane
- `pptx-pane` — PptxPane / root
- `pptx-pane-undo-button` / `pptx-pane-redo-button` — PptxPane / history (file bar)
- `pptx-pane-add-text-button` / `pptx-pane-shape-trigger` / `pptx-pane-shape-<kind>-item` / `pptx-pane-add-image-button` — PptxPane / insert text box, shape (`rect`, `rounded`, `ellipse`, `triangle`, `diamond`, `star`, `line`, `arrow`), picture (file bar)
- `pptx-pane-image-input` — PptxPane / hidden picture file input
- `pptx-pane-present-button` — PptxPane / start the slide show (file bar)
- `pptx-pane-slide-list` / `pptx-pane-add-slide-button` — PptxPane / slide thumbnails, new slide
- `pptx-pane-workspace` — PptxPane / focusable slide area (keyboard, paste, drop pictures)
- `pptx-pane-parse-error-message` — PptxPane / invalid file
- `pptx-pane-notice-message` / `pptx-pane-notice-dismiss-button` — PptxPane / picture or export error

## PptxSlideRow
- `pptx-slide-row-<id>-item` / `-button` — PptxSlideRow / row, open slide (drag to reorder)
- `pptx-slide-row-<id>-duplicate-button` / `-delete-button` — PptxSlideRow / actions on the open slide

## PptxStage
- `pptx-stage` — PptxStage / Konva canvas host

## PptxTextEditor
- `pptx-text-editor-input` — PptxTextEditor / in-place text field

## PptxInspector
- `pptx-inspector-background-picker-input` / `-hex-input` / `-swatch-<rrggbb>-button` — PptxInspector / slide background
- `pptx-inspector-background-all-button` / `pptx-inspector-notes-input` — PptxInspector / background on every slide, speaker notes
- `pptx-inspector-font-select` / `pptx-inspector-font-size-input` — PptxInspector / font, size
- `pptx-inspector-style-<bold|italic|underline>-button` — PptxInspector / text style
- `pptx-inspector-align-<left|center|right>-button` / `pptx-inspector-valign-<top|middle|bottom>-button` — PptxInspector / alignment
- `pptx-inspector-text-color-*` / `pptx-inspector-text-fill-*` — PptxInspector / text colour, box fill (`-picker-input`, `-hex-input`, `-none-checkbox` on fill, `-swatch-<rrggbb>-button`)
- `pptx-inspector-shape-select` — PptxInspector / shape kind
- `pptx-inspector-fill-*` / `pptx-inspector-stroke-*` — PptxInspector / shape fill, outline (same parts as above)
- `pptx-inspector-stroke-width-input` / `pptx-inspector-opacity-input` — PptxInspector / sliders
- `pptx-inspector-arrange-<front|forward|backward|back>-button` — PptxInspector / stacking order
- `pptx-inspector-x-input` / `-y-input` / `-width-input` / `-height-input` / `-rotation-input` — PptxInspector / exact box (single selection)
- `pptx-inspector-duplicate-button` / `pptx-inspector-delete-button` — PptxInspector / selection actions

- `pptx-inspector-edit-text-button` — PptxInspector / Text section "Edit text" (opens the text editor; the touch/double-click-free route)
- `pptx-inspector-select-all-button` — PptxInspector / Slide section "Select all" elements (multi-select without Shift / ⌘A)

## PptxShow
- `pptx-show` — PptxShow / full-screen slide show root (click advances)
- `pptx-show-slide-content` / `pptx-show-count-message` / `pptx-show-close-button` — PptxShow / slide, position, exit

## DocxEditor (.docx)
- `docx-editor-import-button` — DocxEditor file bar / "Import": replace the document with a DOCX file

## App shell (tablet / narrow layout)
- `explorer-drawer` — App / explorer overlay drawer, shown instead of the docked sidebar below 1024px wide
- `explorer-drawer-scrim` — App / dimmed backdrop behind the drawer; tap closes it

## TabBar
- `tab-bar-home-button` — TabBar / "Home" button while the explorer is hidden after a file was opened from Home
- `tab-bar-show-explorer-button` — TabBar / "Show explorer" toggle while the explorer is hidden in explorer mode

## XlsxContextMenu (xlsx editor / viewer)
- `xlsx-context-menu-<action-id>-item` — xlsx context menu / one row per library action id (cut, copy, merge, …); 40px on touch

## PdfEditor panels (touch additions)
- `pdf-editor-outline-toggle-button` — Outline panel / expand or collapse one bookmark
- `pdf-editor-stamp-remove-button` — Stamps panel / remove a custom stamp (always visible on touch)
- `pdf-editor-pages-goto-button` — Pages panel / go to the selected page (touch only; replaces double-click)

## NotAvailable
- `not-available-screen` — NotAvailable / screen shown instead of the app on phones, tablets and narrow windows
- `not-available-title` — NotAvailable / heading (what is missing on this device)
- `not-available-address` — NotAvailable / Bento's address in the drawn window (phones and tablets)
- `not-available-width-message` — NotAvailable / live "820 px wide now, 1024 px needed" (narrow windows)
- `not-available-share-button` — NotAvailable / send the link: share sheet, or copy where there is none
- `not-available-share-message` — NotAvailable / result of copying the link
- `not-available-welcome-link` — NotAvailable / back to the landing page

## LinkPane
- `link-pane-picker` — LinkPane / file picker card (shown until a source and a target are chosen)
- `link-pane-source-slot-button` — LinkPane / Source slot (click to pick the source next)
- `link-pane-targets-slot-button` — LinkPane / Generate slot (click to pick targets next)
- `link-pane-source-clear-button` — LinkPane / clear the source pick
- `link-pane-new-<format>-button` — LinkPane / create a new target next to the source (json, yaml, yml, toml, env, md, csv, mermaid)
- `link-pane-search-input` — LinkPane / picker file filter
- `link-pane-option-<fileId>` — LinkPane / picker file row
- `link-pane-done-button` — LinkPane / picker Done
- `link-pane-cancel-button` — LinkPane / picker Cancel
- `link-pane-missing-message` — LinkPane / notice that a picked file was deleted
- `link-pane-view` — LinkPane / source → targets overview root
- `link-pane-summary-message` — LinkPane / file-bar summary ("All up to date", "Generating…", "1 can't be generated")
- `link-pane-change-button` — LinkPane / file-bar "Files" (back to the picker)
- `link-pane-open-source-button` — LinkPane / open the source file
- `link-pane-target-list` — LinkPane / target list
- `link-pane-target-row-<fileId>` — LinkPane / target row
- `link-pane-open-<fileId>-button` — LinkPane / open a target file
- `link-pane-remove-<fileId>-button` — LinkPane / stop generating a target

## ChunkPane (.chunkpdf)
- `chunk-pane` — ChunkPane / root
- `chunk-pane-dropzone` — ChunkPane / upload field for the original PDF (its file input is `chunk-pane-dropzone-input`)
- `chunk-pane-source-row` — ChunkPane / picked PDF
- `chunk-pane-source-remove-button` — ChunkPane / remove the picked PDF
- `chunk-pane-size-input` — ChunkPane / largest chunk size in MB
- `chunk-pane-size-<mb>-button` — ChunkPane / size preset
- `chunk-pane-size-message` — ChunkPane / estimate, or what is wrong with the size
- `chunk-pane-split-button` — ChunkPane / "Split"
- `chunk-pane-cancel-button` — ChunkPane / stop a running split
- `chunk-pane-progress-content` — ChunkPane / progress bar
- `chunk-pane-error-message` — ChunkPane / the file could not be split
- `chunk-pane-over-message` — ChunkPane / notice: chunks larger than the limit
- `chunk-pane-chunk-list` — ChunkPane / finished chunks
- `chunk-pane-chunk-row-<first>` — ChunkPane / one chunk, by its first page
- `chunk-pane-download-<first>-button` — ChunkPane / download one chunk
- `chunk-pane-download-all-button` — ChunkPane / download every chunk as a ZIP
- `chunk-pane-save-button` — ChunkPane / save the chunks to a workspace folder
- `chunk-pane-result-message` — ChunkPane / outcome of download all / save

## LoggerPane (.logger)
- `logger-pane` — LoggerPane / root
- `logger-pane-status-message` — LoggerPane / file bar status ("Logging to x.log" / "Paused" / "Pick a log file")
- `logger-pane-enabled-switch` — LoggerPane / file bar on ⇄ paused switch
- `logger-pane-file-list` — LoggerPane / radio list of the workspace's `.log` files
- `logger-pane-file-<fileId>-option` — LoggerPane / one `.log` file (pick as the target)
- `logger-pane-new-log-button` — LoggerPane / "New .log file" (creates one next to the logger and picks it)
- `logger-pane-missing-message` — LoggerPane / the picked log file is gone
- `logger-pane-scope-all-button` — LoggerPane / "Which files": All files
- `logger-pane-scope-picked-button` — LoggerPane / "Which files": Only files I pick
- `logger-pane-watch-list` — LoggerPane / picked files and folders
- `logger-pane-watch-<fileId>-row` — LoggerPane / one picked file or folder
- `logger-pane-watch-<fileId>-remove-button` — LoggerPane / stop logging a picked file
- `logger-pane-watch-add-button` — LoggerPane / "Add a file or folder" (opens the picker)
- `logger-pane-watch-search-input` — LoggerPane / picker search
- `logger-pane-watch-option-<fileId>` — LoggerPane / picker option
- `logger-pane-<files|tabs|edits|workspace>-switch` — LoggerPane / "What to log" category switch
- `logger-pane-open-log-button` — LoggerPane file bar / "Open x.log"
## StoragePane (.storage)
- `storage-pane` — StoragePane / root
- `storage-pane-status-message` — StoragePane / file bar status ("Not connected" / "Signed out" / "Signed in as x")
- `storage-pane-error-message` — StoragePane / sign-in, upload, download, sync or delete failed
- `storage-pane-setup-form` — SetupView / the three setup steps
- `storage-pane-copy-sql-button` — SetupView / "Copy script"
- `storage-pane-sql-editor-link` — SetupView / "SQL editor" (Supabase)
- `storage-pane-providers-link` — SetupView / "Sign-in providers" (Supabase)
- `storage-pane-project-link` — SetupView / "Connect window" (Supabase)
- `storage-pane-env-input` — SetupView / paste box for the project's .env text
- `storage-pane-env-message` — SetupView / what the pasted text filled in
- `storage-pane-entry-mode-button` — SetupView / "Type the URL and key instead" or "Paste .env text instead"
- `storage-pane-new-project-link` — SetupView / "Create a free one" (Supabase)
- `storage-pane-step-<1|2|3>-marker` — SetupStep / number, tick or warning
- `storage-pane-step-<1|2|3>-error-message` — SetupStep / what is still missing
- `storage-pane-url-input` — SetupView / project URL
- `storage-pane-key-input` — SetupView / publishable key
- `storage-pane-connect-button` — SetupView / check the project and save it
- `storage-pane-connect-cancel-button` — SetupView / back to the connected project
- `storage-pane-sign-in-form` — SignInView / sign-in form
- `storage-pane-username-input` — SignInView / username
- `storage-pane-password-input` — SignInView / password
- `storage-pane-confirm-password-input` — SignInView / password again, when creating an account
- `storage-pane-sign-in-button` — SignInView / "Sign in"
- `storage-pane-sign-up-button` — SignInView / "Create account"
- `storage-pane-switch-mode-button` — SignInView / "Create an account" or "I have an account"
- `storage-pane-change-project-button` — SignInView / "Change project"
- `storage-pane-usage-message` — CloudView / space used and project
- `storage-pane-sign-out-button` — CloudView / "Sign out"
- `storage-pane-sync-button` — CloudView / "Sync"
- `storage-pane-upload-button` — CloudView / "Upload"
- `storage-pane-download-button` — CloudView / "Download"
- `storage-pane-progress-message` — CloudView / what the running upload, download or sync is doing
- `storage-pane-result-message` — CloudView / what the last upload, download or sync did
- `storage-pane-check-button` — CloudView / "Check again"
- `storage-pane-summary-message` — CloudView / headline: how this device and the cloud compare
- `storage-pane-last-run-message` — CloudView / when this device last synced, uploaded or downloaded
- `storage-pane-<here|cloud|both>-list` — ChangeGroup / files to upload, to download, or changed in both places
- `storage-pane-<here|cloud|both>-more-button` — ChangeGroup / "Show all N"
- `storage-pane-change-<fileId>-row` — ChangeGroup / one file or folder
- `storage-pane-secrets-switch` — CloudView / "Include .env and API key files"
- `storage-pane-dashboard-link` — CloudView / "Open Supabase"
- `storage-pane-wipe-button` — CloudView / "Delete all…" (everything in the cloud)
- `storage-pane-wipe-dialog` — WipeDialog / root
- `storage-pane-wipe-warning-message` — WipeDialog / files that only the cloud has
- `storage-pane-wipe-input` — WipeDialog / username, typed to confirm
- `storage-pane-wipe-cancel-button` — WipeDialog / "Cancel"
- `storage-pane-wipe-confirm-button` — WipeDialog / "Delete all files"
- `storage-pane-confirm-dialog` — CloudView / files would be deleted from the cloud
- `storage-pane-confirm-cancel-button` — CloudView / "Keep in the cloud"
- `storage-pane-confirm-delete-button` — CloudView / "Delete from the cloud"

## MathPane (.math)
- `math-pane` — MathPane / root
- `math-pane-source-input` — MathPane / expression textarea
- `math-pane-answer-<line>-button` — MathPane / inline `// answer:` value (0-based line), click copies
- `math-pane-total-button` — MathPane / Σ total of the caret's block (file bar), click copies
- `math-pane-errors-button` — MathPane / error count (file bar), jumps to the first error
- `math-pane-copy-button` — MathPane / Copy menu trigger (file bar)
- `math-pane-copy-answers-item` — MathPane / Copy menu: text with `// answer:` comments
- `math-pane-copy-latex-item` — MathPane / Copy menu: LaTeX equations (`aligned` blocks)
- `math-pane-copy-markdown-item` — MathPane / Copy menu: Markdown with ```math blocks
- `math-pane-save-markdown-item` — MathPane / Copy menu: save a `.md` copy next to the file
- `math-pane-line-formula` — MathPane / Guide "This line": caret line typeset with KaTeX
- `math-pane-graph-toggle` — MathPane / Graph panel toggle (file bar), shows the curve count
- `math-pane-graph-panel` — MathPane / Graph side panel
- `math-pane-graph-<line>-button` — MathPane / `// graph: drawn` chip, opens the graph
- `math-pane-fix-<line>-button` — MathPane / one-click fix after an error ("Use price", "Add )")
- `math-pane-graph-error` — MathPane / graph failed to load or draw
- `math-pane-graph-retry-button` — MathPane / "Try again" on the graph error

## MathGraph (.math graph, Mafs)
- `math-graph` — MathGraph / root
- `math-graph-canvas` — MathGraph / plot area (white stage)
- `math-graph-fit-button` — MathGraph / fit the curves in view
- `math-graph-legend` — MathGraph / legend list
- `math-graph-toggle-<line>-button` — MathGraph / legend: show / hide a curve
- `math-graph-curve-<line>-button` — MathGraph / legend: go to the curve's line
- `math-graph-empty` — MathGraph / empty state (no curves yet)
- `math-graph-preview` — MathGraph / empty state: live starter preview
- `math-graph-starter-<index>-button` — MathGraph / empty state: add a starter line

## VoiceInput (chat dictation)
- `voice-input` — VoiceInput / root, over the message box while recording and transcribing
- `voice-input-cancel-button` — VoiceInput / throw the recording, or its text, away
- `voice-input-done-button` — VoiceInput / finish, transcribe and send (only when the caller passes `onDone`; not in the chat)
- `voice-input-status-message` — VoiceInput / "Recording" / "Transcribing" for screen readers

## CodeBlockEditor (Markdown code fence, chat composer)
- `code-block` — CodeBlockEditor / root
- `code-block-language-trigger` — CodeBlockEditor / language button
- `code-block-language-input` — CodeBlockEditor / language search
- `code-block-language-list` — CodeBlockEditor / language list
- `code-block-language-<key>-item` — CodeBlockEditor / one language (`__EMPTY_VALUE__` = plain text)
- `code-block-wrap-button` — CodeBlockEditor / wrap long lines
- `code-block-copy-button` — CodeBlockEditor / copy the code
- `code-block-delete-button` — CodeBlockEditor / delete the block
- `code-block-fold-button` — CodeBlockEditor / show all / show less (over 24 lines)

## MathBlockEditor (Markdown ```math fence)
- `math-block` — MathBlockEditor / root
- `math-block-preview-button` — MathBlockEditor / typeset formula, click to edit
- `math-block-source-input` — MathBlockEditor / LaTeX source textarea
- `math-block-done-button` — MathBlockEditor / close the source editor
- `math-block-delete-button` — MathBlockEditor / delete the block

## InlineMathView (Markdown `$…$` formula, math-plugin)
- `inline-math-formula-button` — InlineMathView / typeset formula, click to edit
- `inline-math-source-input` — InlineMathView / LaTeX source in the edit panel
- `inline-math-display-button` — InlineMathView / "Own line" toggle (`$…$` ↔ `$$…$$`)

## ChatCodeBlock (code block in chat replies and Ask AI answers)
- `chat-code-block` — ChatCodeBlock / root
- `chat-code-block-wrap-button` — ChatCodeBlock / wrap long lines
- `chat-code-block-copy-button` — ChatCodeBlock / copy the code
- `math-pane-suggest-list` — MathPane / suggestion popup (Ctrl+Space, or Ctrl+S on Mac)
- `math-pane-suggest-<name>-option` — MathPane / one suggestion
- `math-pane-guide-toggle` — MathPane / Guide side panel toggle (file bar)
- `math-pane-guide-panel` — MathPane / Guide side panel (resizable)
- `math-pane-value-<name>-button` — MathPane / "Your values" row, inserts its name
- `math-pane-example-<index>-button` — MathPane / "Try" example, inserts it below the caret

## ColorField (shared, `features/editors/color-field.tsx`)
- `<testId>-picker-input` — ColorField / native colour picker
- `<testId>-text-input` — ColorField / CSS colour text field
- `<testId>-palette-button` — ColorField / palette popover trigger
- `<testId>-palette-<hex>-button` — ColorField / palette swatch in the popover

## ColorPane
- `color-pane` — ColorPane / root
- `color-pane-copy-css-button` — ColorPane / copy palette as CSS (file bar)
- `color-pane-make-theme-button` — ColorPane / create a `.theme` from the palette (file bar)
- `color-pane-image-content` — ColorPane / scanned source image
- `color-pane-dropzone` / `color-pane-dropzone-input` — ColorPane / empty-state image drop well
- `color-pane-strip-list` — ColorPane / palette strip
- `color-pane-swatch-<id>-button` — ColorPane / swatch (copies hex)
- `color-pane-empty-message` — ColorPane / no colours yet
- `color-pane-parse-error-message` — ColorPane / invalid file
- `color-pane-action-error-message` — ColorPane / scan / copy error
- `color-pane-image-file-input` — ColorPane / hidden image file input
- `color-pane-image-button` — ColorPane / choose / replace image
- `color-pane-image-remove-button` — ColorPane / remove image
- `color-pane-workspace-image-select` — ColorPane / scan an `.img` from the workspace
- `color-pane-count-input` — ColorPane / number of colours slider
- `color-pane-space-<oklch|rgb>-button` — ColorPane / quantization colour space
- `color-pane-ignore-white-checkbox` — ColorPane / skip near-white pixels
- `color-pane-rescan-button` — ColorPane / rescan
- `color-pane-color-<id>` — ColorPane / colour field (ColorField base id)
- `color-pane-color-<id>-remove-button` — ColorPane / remove colour
- `color-pane-add-button` — ColorPane / add colour

## ThemePane
- `theme-pane` — ThemePane / root
- `theme-pane-copy-css-button` — ThemePane / copy `--app-*` CSS (file bar)
- `theme-pane-use-default-button` — ThemePane / revert app to built-in theme (file bar)
- `theme-pane-apply-button` — ThemePane / apply theme to app (file bar)
- `theme-pane-preview-content` — ThemePane / app miniature
- `theme-pane-contrast-list` — ThemePane / contrast ratios
- `theme-pane-parse-error-message` — ThemePane / invalid file
- `theme-pane-action-error-message` — ThemePane / palette read / copy error
- `theme-pane-name-input` — ThemePane / theme name
- `theme-pane-mode-<light|dark>-button` — ThemePane / light or dark
- `theme-pane-color-file-select` — ThemePane / build from a `.color` file
- `theme-pane-palette-list` — ThemePane / palette chips
- `theme-pane-rebuild-button` — ThemePane / regenerate tokens from palette
- `theme-pane-sync-button` — ThemePane / re-read source `.color` and rebuild
- `theme-pane-token-<key>` — ThemePane / token field (ColorField base id)
- `theme-pane-copy-current-button` — ThemePane / copy current app theme
- `theme-pane-reset-button` — ThemePane / reset tokens to built-in

## TrashToast
- `trash-toast` — TrashToast / "Moved … to Trash" toast root
- `trash-toast-undo-button` — TrashToast / Undo (restores the delete)
- `trash-toast-open-button` — TrashToast / open the Trash dialog
- `trash-toast-close-button` — TrashToast / dismiss

## TrashDialog
- `trash-dialog` — TrashDialog / dialog root
- `trash-dialog-list` — TrashDialog / deleted entries
- `trash-dialog-row-<entryId>` — TrashDialog / one delete (with what it took along)
- `trash-dialog-restore-button-<entryId>` — TrashDialog / Restore
- `trash-dialog-purge-button-<entryId>` — TrashDialog / Delete forever
- `trash-dialog-empty-message` — TrashDialog / "The trash is empty."
- `trash-dialog-empty-button` — TrashDialog / Empty trash (two clicks)

## HistoryDialog
- `history-dialog` — HistoryDialog / dialog root
- `history-dialog-list` — HistoryDialog / versions, newest first
- `history-dialog-item-<at>` — HistoryDialog / one version (timestamp ms)
- `history-dialog-diff-content` — HistoryDialog / line diff against the current file
- `history-dialog-empty-message` — HistoryDialog / no versions yet
- `history-dialog-restore-button` — HistoryDialog / Restore this version
- `pane-history-button` — PaneToolbar (EditorArea) / open version history

## ShortcutsDialog
- `shortcuts-dialog` — ShortcutsDialog / cheat sheet root
- `shortcuts-dialog-row-<id>` — ShortcutsDialog / one shortcut (id from `@/lib/keymap`)
- `shortcuts-dialog-customize-button` — ShortcutsDialog / open `app.keymap`

## StatusBar (trash / shortcuts)
- `status-bar-trash-button` — StatusBar / Trash icon button, shown while the trash holds anything
- `status-bar-trash-indicator` — StatusBar / dot on the Trash button (no count)
- `status-bar-cursor` — StatusBar / "Ln 1, Col 2 (10 selected)" left of Trash, while a text editor has a cursor
- `status-bar-line-count` — StatusBar / line count of the open file, after the last edit
- `status-bar-char-count` — StatusBar / "{..}: 300" character count of the open file, after the line count
- `status-bar-shortcuts-button` — StatusBar / keyboard shortcuts
- `status-bar-voice-model-progress` — StatusBar / voice model download progress, while it loads
- `status-bar-voice-model-retry-button` — StatusBar / retry, after the voice model failed to load

## AppInfoPane (extensions)
- `app-info-pane-toggle-<kind>` — AppInfoPane / switch: offer this type for new files
- `app-info-pane-reset-button` — AppInfoPane / Turn all on

## Note links (Markdown)
- `note-link-picker` — note-link-plugin / `[[` file picker root
- `note-link-picker-item-<id>` — note-link-plugin / one file to link
- `note-link-picker-empty-message` — note-link-plugin / no file matches
- `note-backlinks` — NoteBacklinks / "Linked from" strip under a note
- `note-backlinks-item-<id>` — NoteBacklinks / one note that links here

## HomeView (Home mode)
- `home-view` — App / Home mode root (section over the workbench)
- `home-view-new-file-button` — HomeToolbar / "New file" (draft card)
- `home-view-new-folder-button` — HomeToolbar / "New folder" (draft card)
- `home-view-import-button` — HomeToolbar / import files into the folder on screen
- `home-view-export-pdf-button` — HomeToolbar / export files as one PDF
- `home-view-backup-button` — HomeToolbar / export workspace backup
- `home-view-restore-button` — HomeToolbar / import workspace backup
- `home-view-sort-button` — HomeToolbar / "Sort cards" menu trigger
- `home-view-sort-<key>-item` — HomeToolbar / sort choice (`custom`, `name`, `name-desc`, `modified`, `created`, `type`); `custom` = the order cards were dragged into in Folders
- `home-view-draft-card` — DraftCard / card a new file or folder is named on
- `home-view-draft-input` — DraftCard / name field (NameInput)
- (The filter row reuses ExplorerSearch: `explorer-search-input`, `explorer-search-options-*`.)
- `home-view-mode-switch-explorer-button` — ModeSwitch (Home header) / "Explorer" side — back to the editor
- `home-view-mode-switch-home-button` — ModeSwitch (Home header) / "Home" side
- `home-view-recent-button` — HomeTabs / "All files" tab
- `home-view-folders-button` — HomeTabs / "Folders" tab
- `home-view-crumb-button-<id|root>` — CrumbButton / breadcrumb entry (folder id, or `root` for "All folders")
- `home-view-grid-list` — HomeView / card grid container
- `home-card-<id>` — HomeCard / open button, per node id (click highlights, double click opens)
- `home-card-more-button-<id>` — HomeCard / ⋯ button (opens the card menu)
- `home-card-rename-input-<id>` — RenameField / in-place rename (NameInput)
- `home-card-menu-<id>` — HomeCardMenu / context menu content, per node id
- `home-card-menu-{open,reveal,new-file,new-folder,import,rename,duplicate,move,copy-name,copy-path,download,history,delete}-item` — HomeCardMenu / items (`move` opens the "Move to…" folder picker)
- `home-card-menu-sort-trigger`, `home-card-menu-sort-<key>-item` — HomeCardMenu / "Sort cards by" submenu
- `home-view-more-button` — HomeView / "Show N more"
- `move-dialog` — MoveDialog / "Move to…" folder picker for a Home card
- `move-dialog-search-input` — MoveDialog / folder filter
- `move-dialog-folder-item-<id|root>` — MoveDialog / folder row (folder id, or `root` for "Top level"); click moves the item there
- `home-view-empty-message` — HomeView / empty folder, empty workspace or no matches
- `home-view-create-trigger` — HomeView / gooey "+" in the bottom-right corner (GooeyPlus; opens / closes the create bubbles)
- `home-view-create-{file,folder,import}-button` — HomeView / gooey "+" bubble: new file (draft card), new folder (draft card), import files

## Explorer header (Home)
- `explorer-mode-switch-explorer-button` — ModeSwitch (explorer header) / "Explorer" side
- `explorer-mode-switch-home-button` — ModeSwitch (explorer header) / "Home" side

## EditorArea / PaneError
- `editor-pane-error-title` — PaneError / "You’re offline" (an editor could not download without a connection)
- `editor-pane-error-message` — PaneError / message when a pane's editor throws or fails to download
- `editor-pane-retry-button` — PaneError / "Try again" (re-renders the editor after a bug)
- `editor-pane-reload-button` — PaneError / "Reload app" (saves open editors, reloads after a failed chunk download)

## AppCrash
- `app-crash-screen` — AppCrash / full-screen root when the app breaks (root error boundary or failed boot)
- `app-crash-retry-button` — AppCrash / "Try again" (re-renders the app; hidden at boot and for failed downloads)
- `app-crash-reload-button` — AppCrash / "Reload app"

## FileDropOverlay
- `file-drop-overlay` — FileDropOverlay / drop area shown while files from the computer are dragged over the app

## MoodboardPane
- `moodboard-pane` — MoodboardPane / root
- `moodboard-pane-count-message` — MoodboardPane / tile count (file bar)
- `moodboard-pane-export-png-button` — MoodboardPane / download the board as PNG (file bar)
- `moodboard-pane-file-input` — MoodboardPane / hidden picture file input
- `moodboard-pane-board` — MoodboardPane / scrolling board (focus target for paste and keys)
- `moodboard-pane-title-input` — MoodboardPane / board title
- `moodboard-pane-tile-list` — MoodboardPane / masonry wall
- `moodboard-pane-column-<n>` — MoodboardPane / column n of the wall (drop lane)
- `moodboard-pane-tile-<id>` — MoodboardPane / one tile
- `moodboard-pane-drop-line` — MoodboardPane / where a dragged tile will land
- `moodboard-pane-empty-message` — MoodboardPane / empty board state
- `moodboard-pane-empty-pictures-button` / `moodboard-pane-empty-text-button` — MoodboardPane / empty state actions
- `moodboard-pane-notice-message` / `moodboard-pane-notice-close-button` — MoodboardPane / progress or error toast, dismiss
- `moodboard-pane-error-message` / `moodboard-pane-reset-button` — MoodboardPane / unreadable file, start a blank board
- `moodboard-pane-toolbar` — MoodboardPane / floating tool bar, top centre (add, undo/redo, zoom)
- `moodboard-pane-add-picture-button` / `-add-text-button` / `-add-color-button` / `-add-link-button` — MoodboardPane / add tiles
- `moodboard-pane-link-input` / `moodboard-pane-link-add-button` / `moodboard-pane-link-close-button` — MoodboardPane / new link address, add, cancel
- `moodboard-pane-undo-button` / `moodboard-pane-redo-button` — MoodboardPane / undo, redo
- `moodboard-pane-zoom-out-button` / `-zoom-reset-button` / `-zoom-in-button` / `-zoom-fit-button` — MoodboardPane / zoom out, back to 100 %, zoom in, fit the whole board
- `moodboard-pane-workspace-image-select` — MoodboardPane / add an `.img` from the workspace
- `moodboard-pane-caption-input` — MoodboardPane / selected picture's caption
- `moodboard-pane-image-colors-button` — MoodboardPane / pull the selected picture's colours
- `moodboard-pane-image-source-button` — MoodboardPane / open the source image for a placed image
- `moodboard-pane-color-*` (ColorField parts) / `moodboard-pane-color-copy-button` / `moodboard-pane-color-name-input` — MoodboardPane / selected swatch
- `moodboard-pane-style-<word|quote|note>-button` / `moodboard-pane-text-input` — MoodboardPane / selected text tile
- `moodboard-pane-link-url-input` / `-link-title-input` / `-link-open-button` / `-link-preview-button` — MoodboardPane / selected link
- `moodboard-pane-duplicate-button` / `moodboard-pane-remove-button` / `moodboard-pane-deselect-button` — MoodboardPane / selected tile actions
- `moodboard-pane-columns-<2-6>-button` / `moodboard-pane-spacing-<tight|normal|airy>-button` — MoodboardPane / layout
- `moodboard-pane-rounded-switch` / `moodboard-pane-captions-switch` / `moodboard-pane-balance-button` — MoodboardPane / layout options
- `moodboard-pane-palette-list` / `moodboard-pane-palette-<hex>-button` — MoodboardPane / board swatches, copy one
- `moodboard-pane-pull-colors-button` / `moodboard-pane-save-palette-button` — MoodboardPane / pull colours from pictures, save as `.color`

## DualSearchBar (EditorArea, ⌘F)
- `dual-search-bar` — DualSearchBar / the floating find & replace bar
- `dual-search-find-input` / `dual-search-replace-input` — DualSearchBar / find text, replacement text
- `dual-search-case-button` / `dual-search-word-button` / `dual-search-regex-button` — DualSearchBar / match case, whole word, regular expression toggles
- `dual-search-count` — DualSearchBar / "2 of 5", "No results" or "Invalid pattern"
- `dual-search-prev-button` / `dual-search-next-button` / `dual-search-close-button` — DualSearchBar / step through matches, close
- `dual-search-replace-toggle-button` — DualSearchBar / show or hide the replace row
- `dual-search-replace-button` / `dual-search-replace-all-button` — DualSearchBar / replace the current match, replace every match in every included pane
- `dual-search-pane-<index>-button` — DualSearchBar / per-pane match count (0 = first pane on screen); press to leave the pane out of the search

## ExplorerSearch (saved searches, tag filter)
- `explorer-search-options-tag-list` — ExplorerSearch / "Tagged" checkbox list
- `explorer-search-options-tag-<tagId>-item` — ExplorerSearch / one tag filter checkbox
- `explorer-search-options-save-item` — ExplorerSearch / "Save this search" item
- `explorer-search-options-saved-list` — ExplorerSearch / saved searches list
- `explorer-search-options-saved-<id>-item` — ExplorerSearch / one saved search (applies it)
- `explorer-search-options-manage-saved-item` — ExplorerSearch / "Manage saved searches…" (opens hub)

## SavedSearchesSection (Workspace hub)
- `saved-searches-section-empty-message` — SavedSearchesSection / empty state
- `saved-searches-section-list` — SavedSearchesSection / list
- `saved-searches-section-row-<id>` — SavedSearchesSection / one saved search row
- `saved-searches-section-name-<id>-button` — SavedSearchesSection / name (runs it)
- `saved-searches-section-rename-<id>-input` — SavedSearchesSection / inline rename field
- `saved-searches-section-count-<id>-message` — SavedSearchesSection / live match count (name searches)
- `saved-searches-section-run-<id>-button` — SavedSearchesSection / run button
- `saved-searches-section-rename-<id>-button` — SavedSearchesSection / rename button
- `saved-searches-section-delete-<id>-button` — SavedSearchesSection / delete button

## HubFileList (workspace hub shared list; `<base>` = caller's testId)
- `<base>-list` — HubFileList / list root
- `<base>-row-<id>` — HubFileList / file row
- `<base>-open-<id>-button` — HubFileList / open file button
- `<base>-reveal-<id>-button` — HubFileList / reveal in explorer button
- `<base>-more-button` — HubFileList / "Show more" button
- `<base>-empty-message` — HubFileList / empty list message

## HubStat
- `dashboard-section-stat-files` — HubStat / file count tile
- `dashboard-section-stat-folders` — HubStat / folder count tile
- `dashboard-section-stat-size` — HubStat / total stored size tile
- `dashboard-section-stat-recent` — HubStat / edited-last-7-days tile

## DashboardSection
- `dashboard-section-filter-input` — DashboardSection / name or path filter
- `dashboard-section-group-select` — DashboardSection / group-by select
- `dashboard-section-sort-select` — DashboardSection / sort-by select
- `dashboard-section-group-<slug>` — DashboardSection / one group
- `dashboard-section-files-<slug>-*` — DashboardSection / group's HubFileList
- `dashboard-section-empty-message` — DashboardSection / no files / no match

## SmartFoldersSection
- `smart-folders-section-item-<id>-button` — SmartFoldersSection / smart folder in the side list
- `smart-folders-section-new-button` — SmartFoldersSection / "New smart folder"
- `smart-folders-section-copy-button` — SmartFoldersSection / copy built-in as own
- `smart-folders-section-edit-button` — SmartFoldersSection / edit custom folder
- `smart-folders-section-delete-button` — SmartFoldersSection / delete (first click)
- `smart-folders-section-delete-confirm-button` — SmartFoldersSection / delete confirm
- `smart-folders-section-description-message` — SmartFoldersSection / rule description
- `smart-folders-section-files-<id>-*` — SmartFoldersSection / results HubFileList

## RuleEditor
- `rule-editor` — RuleEditor / form root
- `rule-editor-name-input` — RuleEditor / name field
- `rule-editor-kind-<kind>-button` — RuleEditor / file type chip
- `rule-editor-tag-<id>-button` — RuleEditor / tag chip
- `rule-editor-untagged-input` — RuleEditor / "Only untagged files" checkbox
- `rule-editor-edited-select` — RuleEditor / edited within
- `rule-editor-created-select` — RuleEditor / created within
- `rule-editor-contains-input` — RuleEditor / name contains
- `rule-editor-folder-select` — RuleEditor / inside folder
- `rule-editor-links-select` — RuleEditor / link filter
- `rule-editor-size-select` — RuleEditor / minimum size
- `rule-editor-save-button` — RuleEditor / save
- `rule-editor-cancel-button` — RuleEditor / cancel
- `rule-editor-error-message` — RuleEditor / validation error

## TagsSection
- `tags-section-grouped-button` — TagsSection / "All tags, grouped" view
- `tags-section-item-<id>-button` — TagsSection / tag in the side list
- `tags-section-untagged-button` — TagsSection / "Untagged" view
- `tags-section-new-name-input` — TagsSection / new tag name
- `tags-section-new-color-<color>-button` — TagsSection / new tag color swatch
- `tags-section-create-button` — TagsSection / create tag
- `tags-section-error-message` — TagsSection / create error
- `tags-section-rename-input` — TagsSection / rename field
- `tags-section-rename-error-message` — TagsSection / rename error
- `tags-section-color-<color>-button` — TagsSection / recolor swatch
- `tags-section-delete-button` — TagsSection / delete (first click)
- `tags-section-delete-confirm-button` — TagsSection / delete confirm
- `tags-section-files-<id|untagged|untagged-only>-*` — TagsSection / HubFileList

## TemplatesSection
- `templates-section-save-name-input` — TemplatesSection / "Save as template" name
- `templates-section-save-button` — TemplatesSection / save template
- `templates-section-save-cancel-button` — TemplatesSection / dismiss save form
- `templates-section-saved-message` — TemplatesSection / saved confirmation
- `templates-section-name-input` — TemplatesSection / new file name
- `templates-section-folder-select` — TemplatesSection / target folder
- `templates-section-create-button` — TemplatesSection / create file
- `templates-section-error-message` — TemplatesSection / name error
- `templates-section-card-<id>-button` — TemplatesSection / template card
- `templates-section-delete-<id>-button` — TemplatesSection / delete user template

## Explorer
- `explorer-workspace-hub-button` — Explorer / header "Workspace" hub button

## HealthRow (workspace-hub/health-parts.tsx)
- `<row>` — HealthRow / row root (id passed by caller, see sections below)
- `<row>-main-button` — HealthRow / name button (opens file / reveals folder)
- `<row>-open-button` — HealthRow / open file button
- `<row>-reveal-button` — HealthRow / show in explorer button

## LinkMapSection
- `link-map-section` — LinkMapSection / section root
- `link-map-unlinked-switch` — LinkMapSection / "Show unlinked files" switch
- `link-map-canvas-content` — LinkMapSection / graph SVG
- `link-map-node-<id>-item` — LinkMapSection / graph node (per file)
- `link-map-selected-list` — LinkMapSection / selected file's links panel
- `link-map-selected-row` — LinkMapSection / selected file row
- `link-map-out-<id>-row` — LinkMapSection / outgoing link row
- `link-map-in-<id>-row` — LinkMapSection / incoming link row
- `link-map-orphans-list` — LinkMapSection / files with no incoming links
- `link-map-orphan-<id>-row` — LinkMapSection / orphan file row
- `link-map-orphans-more-button` — LinkMapSection / show all orphans

## BrokenLinksSection
- `broken-links-section` — BrokenLinksSection / section root
- `broken-links-fix-all-button` — BrokenLinksSection / "Fix all with a single match"
- `broken-links-status-message` — BrokenLinksSection / repair result
- `broken-links-empty-message` — BrokenLinksSection / no broken links
- `broken-links-group-<sourceId>` — BrokenLinksSection / group per source file
- `broken-links-source-<sourceId>-row` — BrokenLinksSection / source file row
- `broken-links-item-<n>` — BrokenLinksSection / one broken reference
- `broken-links-candidate-<n>-input` — BrokenLinksSection / target picker
- `broken-links-repair-<n>-button` — BrokenLinksSection / repair button
- `broken-links-trash-<n>-button` — BrokenLinksSection / open Trash (target trashed)

## DuplicatesSection
- `duplicates-section` — DuplicatesSection / section root
- `duplicates-empty-message` — DuplicatesSection / nothing found
- `duplicates-filter-all-button` / `-same-button` / `-similar-button` — DuplicatesSection / filters
- `duplicates-group-<n>` — DuplicatesSection / group
- `duplicates-keep-newest-<n>-button` — DuplicatesSection / keep newest, trash rest
- `duplicates-keep-oldest-<n>-button` — DuplicatesSection / keep oldest, trash rest
- `duplicates-file-<id>-row` — DuplicatesSection / file row

## DiagnosticsSection
- `diagnostics-section` — DiagnosticsSection / section root
- `diagnostics-refresh-button` — DiagnosticsSection / "Check again"
- `diagnostics-<card>-card` — DiagnosticsSection / card (large, unsupported, disabled, empty-files, previews, empty-folders, broken, leftover)
- `diagnostics-<card>-toggle-button` — DiagnosticsSection / card expand toggle
- `diagnostics-<card>-<id>-row` — DiagnosticsSection / file row in a card
- `diagnostics-empty-folders-trash-button` — DiagnosticsSection / trash empty folders
- `diagnostics-broken-open-button` — DiagnosticsSection / go to Broken links
- `diagnostics-leftover-remove-button` — DiagnosticsSection / remove leftover data
- `diagnostics-leftover-confirm-button` — DiagnosticsSection / confirm removal
- `diagnostics-leftover-cancel-button` — DiagnosticsSection / cancel removal

## NodeMenu (bulk & tags)
- `node-menu-move-item` — NodeMenu / "Move to…" (single row)
- `node-menu-save-template-item` — NodeMenu / "Save as template…" (files)
- `node-menu-move-selection-item` — NodeMenu / multi-selection "Move N items to…"
- `node-menu-rename-selection-item` — NodeMenu / multi-selection "Rename N items…"
- `node-menu-zip-selection-item` — NodeMenu / multi-selection "Export as .zip"
- `node-menu-convert-selection-item` — NodeMenu / multi-selection "Convert N files to…"

## TagsSubmenu (selection-actions.tsx)
- `node-menu-tags-trigger` — TagsSubmenu / "Tags" submenu trigger
- `node-menu-tag-<id>-item` — TagsSubmenu / checkbox per tag
- `node-menu-edit-tags-item` — TagsSubmenu / "Edit tags…" / "Add a tag…"

## SelectionActions (explorer footer)
- `selection-actions` — SelectionActions / toolbar root
- `selection-actions-move-button` — SelectionActions / move
- `selection-actions-rename-button` — SelectionActions / rename
- `selection-actions-tags-button` — SelectionActions / tags
- `selection-actions-zip-button` — SelectionActions / export zip
- `selection-actions-delete-button` — SelectionActions / delete

## TreeRow
- `tree-row-<id>-tags` — RowTags / tag dots after the row name

## TagDialog
- `tag-dialog` — TagDialog / dialog root
- `tag-dialog-search-input` — TagDialog / find-or-create field
- `tag-dialog-list` — TagDialog / tag list
- `tag-dialog-tag-<id>-checkbox` — TagDialog / tri-state checkbox per tag
- `tag-dialog-tag-<id>-color-<color>-button` — TagDialog / color swatch per tag
- `tag-dialog-create-button` — TagDialog / "Create tag …"
- `tag-dialog-empty-message` — TagDialog / no tags yet
- `tag-dialog-manage-button` — TagDialog / "Manage tags" (opens hub)

## BulkRenameDialog
- `bulk-rename-dialog` — BulkRenameDialog / dialog root
- `bulk-rename-dialog-mode-replace-trigger` — BulkRenameDialog / Find & replace tab
- `bulk-rename-dialog-mode-affix-trigger` — BulkRenameDialog / Prefix / suffix tab
- `bulk-rename-dialog-mode-pattern-trigger` — BulkRenameDialog / Numbered tab
- `bulk-rename-dialog-find-input` — BulkRenameDialog / find field
- `bulk-rename-dialog-replace-input` — BulkRenameDialog / replace field
- `bulk-rename-dialog-regex-switch` — BulkRenameDialog / regex toggle
- `bulk-rename-dialog-case-switch` — BulkRenameDialog / match-case toggle
- `bulk-rename-dialog-prefix-input` — BulkRenameDialog / prefix field
- `bulk-rename-dialog-suffix-input` — BulkRenameDialog / suffix field
- `bulk-rename-dialog-pattern-input` — BulkRenameDialog / numbered pattern field
- `bulk-rename-dialog-start-input` — BulkRenameDialog / numbering start
- `bulk-rename-dialog-keep-ext-switch` — BulkRenameDialog / keep extensions toggle
- `bulk-rename-dialog-error-message` — BulkRenameDialog / bad regex message
- `bulk-rename-dialog-preview-list` — BulkRenameDialog / preview list
- `bulk-rename-dialog-row-<id>` — BulkRenameDialog / preview row
- `bulk-rename-dialog-summary-message` — BulkRenameDialog / "n of m will be renamed"
- `bulk-rename-dialog-apply-button` — BulkRenameDialog / Rename

## BulkMoveDialog
- reuses `move-dialog`, `move-dialog-search-input`, `move-dialog-folder-item-<id|root>` (MoveDialog)

## ConvertDialog
- `convert-dialog` — ConvertDialog / dialog root
- `convert-dialog-target-select` — ConvertDialog / "Convert to" target picker
- `convert-dialog-summary-message` — ConvertDialog / batch status summary
- `convert-dialog-file-list` — ConvertDialog / batch file list
- `convert-dialog-file-<id>-button` — ConvertDialog / one file in the batch (selects its preview)
- `convert-dialog-preview-content` — ConvertDialog / selected file's preview
- `convert-dialog-caveats-list` — ConvertDialog / "What may change" notes
- `convert-dialog-error-message` — ConvertDialog / can't-convert or failed reason
- `convert-dialog-convert-button` — ConvertDialog / Convert (N files) button
- `convert-dialog-reveal-button` — ConvertDialog / "Show in explorer" after a batch
- `convert-dialog-close-button` — ConvertDialog / Done after a batch

## ConvertSection (Workspace hub)
- `convert-section-kind-select` — ConvertSection / source file type picker
- `convert-section-folder-select` — ConvertSection / folder scope picker
- `convert-section-target-select` — ConvertSection / target format picker
- `convert-section-all-input` — ConvertSection / select-all checkbox
- `convert-section-file-list` — ConvertSection / matching files list
- `convert-section-file-<id>-input` — ConvertSection / one file's checkbox
- `convert-section-empty-message` — ConvertSection / nothing to convert
- `convert-section-start-button` — ConvertSection / "Preview & convert" button

## HistoryDialog (additions)
- `history-dialog-compare-now-button` — HistoryDialog / compare with the file now
- `history-dialog-compare-previous-button` — HistoryDialog / compare with the version before
- `history-dialog-download-button` — HistoryDialog / download the picked version
- `history-dialog-images-content` — HistoryDialog / side-by-side image versions
- `history-dialog-audio-content` — HistoryDialog / side-by-side audio versions
- `history-dialog-before-audio` / `history-dialog-after-audio` — HistoryDialog / audio version players
- `history-dialog-text-note-message` — HistoryDialog / "text only" note for binary formats

## ImportDialog
- `import-dialog` — ImportDialog / dialog root
- `import-upload` — ImportDialog / file picker + dropzone (existing)
- `import-dialog-folder-button` — ImportDialog / "Choose folder…" button
- `import-dialog-summary-message` — ImportDialog / review summary (counts, clashes)
- `import-dialog-all-choice-trigger` — ImportDialog / "For every clash" choice select
- `import-dialog-list` — ImportDialog / review list
- `import-dialog-row-<key>` — ImportDialog / one incoming file row
- `import-dialog-row-<key>-choice-trigger` — ImportDialog / per-row clash choice (Keep both / Replace / Skip)
- `import-dialog-error-message` — ImportDialog / rejected files message
- `import-dialog-back-button` — ImportDialog / "Other files" (back to pick step)
- `import-dialog-import-button` — ImportDialog / Import button

## WorkspaceImportDialog (restore preview)
- `workspace-import-tree-list` — WorkspaceImportDialog / backup tree
- `workspace-import-row-<id>` — WorkspaceImportDialog / tree row
- `workspace-import-row-<id>-checkbox` — WorkspaceImportDialog / row checkbox (folder = whole subtree, mixed state)
- `workspace-import-row-<id>-toggle-button` — WorkspaceImportDialog / folder fold toggle
- `workspace-import-select-all-button` — WorkspaceImportDialog / check every row
- `workspace-import-select-none-button` — WorkspaceImportDialog / clear every row
- (existing kept: `workspace-import-dialog`, `-upload`, `-summary-message`, `-error-message`, `-merge-button`, `-replace-button`, `-repick-button`)

## RelatedFiles (pane toolbar)
- `related-files-trigger` — RelatedFiles / toolbar button opening the related-files popover
- `related-files-count-message` — RelatedFiles / count badge on the trigger
- `related-files-content` — RelatedFiles / popover panel root
- `related-files-list` — RelatedFiles / list of suggestions
- `related-files-item-<id>-button` — RelatedFiles / open a related file
- `related-files-beside-<id>-button` — RelatedFiles / open a related file beside (split)
- `related-files-edit-tags-button` — RelatedFiles / "Edit tags" for the current file
- `related-files-empty-message` — RelatedFiles / nothing related yet
- `related-files-tag-<tagId>` — RelatedFiles / the current file's tag chip

## HubSelect (Workspace hub dropdowns)
Each hub dropdown's trigger keeps its id (e.g. `dashboard-section-group-select`, `rule-editor-folder-select`, `templates-section-folder-select`, `broken-links-candidate-<i>-input`); its list is `<id>-content` and each option `<id>-<value>-item` (`empty` for the blank option).

## Workspace hub motion states

| Test id | Element |
|---|---|
| `smart-folders-section-loading-message` | Smart folders: pulsing placeholder while the workspace scan runs |
| `diagnostics-loading-message` | Diagnostics: pulsing placeholder while the scan runs |
| `duplicates-loading-message` | Duplicates: pulsing placeholder while files are hashed |
| `broken-links-loading-message` | Broken links: pulsing placeholder while links are resolved |
| `link-map-selected-list` | Link map: side panel for the selected node or orphan list (animated swap) |

Note: the hub nav is now a custom tablist with a sliding pill; it keeps `workspace-hub-nav-<id>-trigger` on each tab and `workspace-hub-<id>-content` on the active panel.

## AudioEditor (`.audio` files — clip list)
- `audio-editor` — AudioEditor / root (also the drop zone for sound files)
- `audio-editor-file-input` — AudioEditor / hidden file input behind Add files
- `audio-editor-error-message` — AudioEditor / a sound in the file won't decode
- `audio-editor-undo-button` / `audio-editor-redo-button` — AudioEditor / history (file bar)
- `audio-editor-track` — AudioEditor / sortable track (clips side by side)
- `audio-editor-select-message` — AudioEditor / hint when no clip is selected
- `audio-editor-empty-message` — AudioEditor / empty state (no clips yet)
- `audio-editor-empty-record-button` — AudioEditor / empty state: record a clip
- `audio-editor-empty-add-button` — AudioEditor / empty state: add audio files
- `audio-editor-empty-workspace-trigger` — AudioEditor / empty state: add clips from another `.audio` file
- `audio-editor-play-button` — AudioEditor / dock: play all ⇄ pause
- `audio-editor-stop-button` — AudioEditor / dock: stop
- `audio-editor-position-input` — AudioEditor / dock: playhead or cursor position in the joined clips; type a time to move there
- `audio-editor-clock-message` — AudioEditor / dock: total length · clip count
- `audio-editor-recording-message` — AudioEditor / stage placeholder while the first clip is recorded
- `audio-editor-recorder-loading-message` — AudioEditor / bottom bar while the recorder loads
- `audio-editor-busy-message` — AudioEditor / dock (or empty state): adding or joining in progress
- `audio-editor-notice-message` — AudioEditor / dock (or empty state): info or error notice
- `audio-editor-record-button` — AudioEditor / dock: record a new clip
- `audio-editor-add-button` — AudioEditor / dock: add audio files
- `audio-editor-workspace-trigger` — AudioEditor / dock: add clips from another `.audio` file
- `audio-editor-workspace-<nodeId>-item` — AudioEditor / one workspace `.audio` file in that menu
- `audio-editor-transcribe-button` — AudioEditor / file bar: show ⇄ hide the transcript panel

## AudioClipBlock (AudioEditor track, per clip)
- `audio-clip-block-<clipId>-item` — AudioClipBlock / clip block (click selects + sets the cursor; drag reorders)

## AudioClipPanel (AudioEditor, selected clip)
- `audio-clip-panel` — AudioClipPanel / panel root
- `audio-clip-panel-name-message` — AudioClipPanel / clip name
- `audio-clip-panel-length-message` — AudioClipPanel / clip length
- `audio-clip-panel-play-button` — AudioClipPanel / play this clip ⇄ pause
- `audio-clip-panel-split-button` — AudioClipPanel / split at the cursor
- `audio-clip-panel-duplicate-button` — AudioClipPanel / duplicate
- `audio-clip-panel-move-left-button` / `audio-clip-panel-move-right-button` — AudioClipPanel / move one place
- `audio-clip-panel-delete-button` — AudioClipPanel / delete
- `audio-clip-panel-strip` — AudioClipPanel / trim strip of the whole sound (click sets the cursor)
- `audio-clip-panel-strip-start-slider` / `audio-clip-panel-strip-end-slider` — AudioStrip (via AudioClipPanel) / trim handles
- `audio-clip-panel-start-input` / `audio-clip-panel-end-input` — AudioClipPanel / exact trim times
- `audio-clip-panel-fade-in-input` / `audio-clip-panel-fade-out-input` — AudioClipPanel / fade lengths
- `audio-clip-panel-volume-slider` — AudioClipPanel / clip volume in dB (thumb: `…-slider-thumb`)

## AudioTranscriptPanel (AudioEditor, right side, opened by Transcribe)
- `audio-transcript-panel` — AudioTranscriptPanel / root
- `audio-transcript-panel-close-button` — AudioTranscriptPanel / close the panel
- `audio-transcript-panel-transcribe-button` — AudioTranscriptPanel / first transcription of the joined clips
- `audio-transcript-panel-again-button` — AudioTranscriptPanel / transcribe again (replaces the text)
- `audio-transcript-panel-correct-button` — AudioTranscriptPanel / have AI correct Whisper's words (again)
- `audio-transcript-panel-clear-button` — AudioTranscriptPanel / clear the transcript (asks first)
- `audio-transcript-panel-clear-message` — AudioTranscriptPanel / inline "Clear the transcript?" confirm
- `audio-transcript-panel-clear-confirm-button` / `audio-transcript-panel-clear-cancel-button` — AudioTranscriptPanel / confirm or cancel Clear
- `audio-transcript-panel-source-message` — AudioTranscriptPanel / corrected by AI (model) or as Whisper heard it
- `audio-transcript-panel-correction-message` — AudioTranscriptPanel / AI correction streaming in
- `audio-transcript-panel-save-button` — AudioTranscriptPanel / save as a Markdown note (or update it)
- `audio-transcript-panel-open-button` — AudioTranscriptPanel / open the saved note
- `audio-transcript-panel-status-message` — AudioTranscriptPanel / downloading the model, transcribing or correcting with AI
- `audio-transcript-panel-stale-message` — AudioTranscriptPanel / clips changed since the transcript was written
- `audio-transcript-panel-silent-message` — AudioTranscriptPanel / no speech heard
- `audio-transcript-panel-editor` — AudioTranscriptPanel / Markdown editor holding the transcript
- `audio-transcript-panel-hint-message` — AudioTranscriptPanel / English-only and Ask AI hint

## AudioExportMenu (AudioEditor dock)
- `audio-export-menu-trigger` — AudioExportMenu / Export button
- `audio-export-menu-content` — AudioExportMenu / popover
- `audio-export-menu-format-select` — AudioExportMenu / output format
- `audio-export-menu-bitrate-select` — AudioExportMenu / bitrate (lossy formats)
- `audio-export-menu-download-button` — AudioExportMenu / download the joined file
- `audio-export-menu-save-copy-button` — AudioExportMenu / save the joined file as a new `.audio`

## AudioRecorder (AudioEditor)
- `audio-recorder` — AudioRecorder / root
- `audio-recorder-device-select` — AudioRecorder / microphone picker
- `audio-recorder-start-button` — AudioRecorder / start recording
- `audio-recorder-pause-button` — AudioRecorder / pause ⇄ resume
- `audio-recorder-stop-button` — AudioRecorder / stop and add the take as a clip
- `audio-recorder-cancel-button` — AudioRecorder / drop the take
- `audio-recorder-time-message` — AudioRecorder / elapsed time
- `audio-recorder-error-message` — AudioRecorder / mic blocked or failed

## WelcomePage
- `welcome-page` — WelcomePage / root
- `welcome-page-skip-link` — WelcomePage / "Skip to content" link
- `welcome-page-brand-link` — WelcomePage / top-left logo link (scrolls to top)
- `welcome-page-nav-repo-link` — WelcomePage / top-right GitHub icon link
- `welcome-nav-open-button` — WelcomePage / top-right "Open Bento" link
- `welcome-hero-open-button` — WelcomePage / hero "Open web app" link
- `welcome-page-hero-download-link` — WelcomePage / hero "Download for macOS" link
- `welcome-page-desktop-notice-message` — WelcomePage / "Heads up" notice on phones, tablets and narrow windows
- `welcome-page-kind-list` — WelcomePage / file-kind avatar group in the hero proof row (AvatarGroup)
- `welcome-page-laser` — WelcomePage / decorative WebGL laser over the hero (LaserFlow, desktop only)

## WelcomeDeskPreview
- `welcome-desk-preview` — WelcomeDeskPreview / root
- `welcome-desk-preview-tree-item-<file>` — WelcomeDeskPreview / sample explorer row
- `welcome-desk-preview-tab-list` — WelcomeDeskPreview / tab strip
- `welcome-desk-preview-tab-trigger-<file>` — WelcomeDeskPreview / tab
- `welcome-desk-preview-pane-content` — WelcomeDeskPreview / tab panel (hosts the real editor)
- `welcome-desk-preview-toolbar` — WelcomeDeskPreview / file bar slot for the editor's own controls (ScrollRow; `-scroll-left-button` / `-scroll-right-button`)
- `welcome-desk-preview-mode-edit-button` — WelcomeDeskPreview / Edit (Raw) mode switch
- `welcome-desk-preview-mode-view-button` — WelcomeDeskPreview / View (Table) mode switch
- `welcome-desk-preview-editor-error-message` — WelcomeDeskPreview / sample file could not be read
- `welcome-desk-preview-editor-error-fallback` — WelcomeDeskPreview / editor crashed (ErrorBoundary)
- `welcome-desk-preview-editor-retry-button` — WelcomeDeskPreview / retry after an editor crash

## FakeDataDialog (CsvPane "Fake data")
- `fake-data-dialog` — FakeDataDialog / dialog root
- `fake-data-dialog-column-list` — FakeDataDialog / list of columns
- `fake-data-dialog-column-<id>-row` — FakeDataDialog / one column row
- `fake-data-dialog-column-<id>-name-input` — FakeDataDialog / column name
- `fake-data-dialog-column-<id>-kind-select` — FakeDataDialog / kind of value (Faker generator)
- `fake-data-dialog-column-<id>-remove-button` — FakeDataDialog / remove column
- `fake-data-dialog-column-<id>-min-input` — FakeDataDialog / range "From"
- `fake-data-dialog-column-<id>-max-input` — FakeDataDialog / range "To"
- `fake-data-dialog-column-<id>-decimals-input` — FakeDataDialog / decimal places
- `fake-data-dialog-column-<id>-from-input` — FakeDataDialog / date "From" / sequence "Starts"
- `fake-data-dialog-column-<id>-to-input` — FakeDataDialog / date "To"
- `fake-data-dialog-column-<id>-time-from-input` — FakeDataDialog / random time "From"
- `fake-data-dialog-column-<id>-time-to-input` — FakeDataDialog / random time "To"
- `fake-data-dialog-column-<id>-seconds-input` — FakeDataDialog / random time "Seconds" checkbox
- `fake-data-dialog-column-<id>-values-input` — FakeDataDialog / "Pick from a list" values
- `fake-data-dialog-add-column-button` — FakeDataDialog / add a column
- `fake-data-dialog-rows-input` — FakeDataDialog / number of rows
- `fake-data-dialog-rows-<n>-button` — FakeDataDialog / row-count preset (10, 100, 1000)
- `fake-data-dialog-preview-list` — FakeDataDialog / preview (CSV: table; JSON: the first items as code)
- `fake-data-dialog-problem-message` — FakeDataDialog / why Generate is disabled, or a generation error
- `fake-data-dialog-replace-message` — FakeDataDialog / "Replaces the N rows / items" warning
- `fake-data-dialog-generate-button` — FakeDataDialog / Generate

## ChartPane (.chart)
- `chart-pane` — ChartPane / root
- `chart-pane-count-message` — ChartPane / file-bar chart count
- `chart-pane-palette-<type>-button` — ChartPane / palette chart type (bar, line, histogram, scatter, pie); drag or click
- `chart-pane-board` — ChartPane / board drop area
- `chart-pane-empty-message` — ChartPane / empty-board drop hint

## ChartCard (.chart)
- `chart-card-<chartId>` — ChartCard / card root
- `chart-card-<chartId>-drag-button` — ChartCard / drag handle
- `chart-card-<chartId>-title-input` — ChartCard / title
- `chart-card-<chartId>-settings-button` — ChartCard / show / hide settings
- `chart-card-<chartId>-wide-button` — ChartCard / full-width toggle
- `chart-card-<chartId>-remove-button` — ChartCard / remove chart
- `chart-card-<chartId>-type-select` — ChartCard / chart type
- `chart-card-<chartId>-source-select` — ChartCard / CSV file
- `chart-card-<chartId>-x-select` — ChartCard / X column
- `chart-card-<chartId>-agg-select` — ChartCard / measure (count, count unique, sum, average, min, max)
- `chart-card-<chartId>-y-select` — ChartCard / Y column
- `chart-card-<chartId>-message` — ChartCard / setup hint or error in place of the chart
- `chart-card-<chartId>-note-message` — ChartCard / note under the chart (rows left out, slices folded)

## ChartView
- `chart-view` — ChartView / d3 drawing box

## PrompterPane (.prompter)
- `prompter-pane` — PrompterPane / root
- `prompter-pane-error-message` — PrompterPane / file is not a prompter board
- `prompter-pane-toolbar` — BoardToolbar / floating bar at the board's bottom centre
- `prompter-pane-new-note-button` — BoardToolbar / New note, icon only (adds a note in free space mid-view; key N)
- `prompter-pane-new-prompt-button` — BoardToolbar / Import a prompt file, icon only (key P)
- `prompter-pane-new-vars-button` — BoardToolbar / New variables node, icon only
- `prompter-pane-new-color-button` — BoardToolbar / New color node, icon only
- `prompter-pane-new-temp-button` — BoardToolbar / New temp node, icon only
- `prompter-pane-new-preset-button` — PresetMenu / New image node (identity, character position, character expression, hands, lighting, camera, style, aspect ratio), icon only; opens a menu
- `prompter-pane-new-{identity|position|expression|hands|lighting|camera|style|aspect}-item` — PresetMenu / which preset node to add
- `prompter-pane-select-tool-button` / `prompter-pane-hand-tool-button` — BoardToolbar / Select (drag = selection box, key V) or Hand (drag = pan, key H)
- `prompter-pane-zoom-out-button` / `prompter-pane-zoom-in-button` — BoardToolbar / zoom out, zoom in
- `prompter-pane-zoom-reset-button` — BoardToolbar / zoom level, click resets to 100%
- `prompter-pane-fit-button` — BoardToolbar / fit every note in view
- `prompter-pane-edit-toolbar` — EditBar / floating bar at the board's top left
- `prompter-pane-undo-button` / `prompter-pane-redo-button` — EditBar / undo, redo (⌘/Ctrl+Z, with Shift)
- `prompter-pane-duplicate-button` — EditBar / duplicate the selected nodes (only while some are; ⌘/Ctrl+D)
- `prompter-pane-board` — PrompterPane / React Flow board (left side)
- `prompter-pane-empty-message` — PrompterPane / empty-board hint

## NoteCard (PrompterPane)
- `prompter-note-<noteId>-item` — NoteCard / one note on the board
- `prompter-note-<noteId>-step-message` — NoteCard / step-number badge (chained notes only)
- `prompter-note-<noteId>-copy-button` — NodeCopyButton / copy the note's own text, variables filled in
- `prompter-note-<noteId>-delete-button` — NoteCard / delete the note
- `prompter-note-<noteId>-text-input` — NoteCard / the note's prompt text

## VarsCard (PrompterPane)
- `prompter-vars-<noteId>-item` — VarsCard / one variables note on the board
- `prompter-vars-<noteId>-delete-button` — VarsCard / delete the variables note
- `prompter-vars-<noteId>-name-<index>-input` / `prompter-vars-<noteId>-value-<index>-input` — VarsCard / a variable's name and value
- `prompter-vars-<noteId>-remove-<index>-button` — VarsCard / remove a variable
- `prompter-vars-<noteId>-add-button` — VarsCard / add a variable
- `prompter-note-<noteId>-voice-button` / `prompter-note-<noteId>-voice-mode-button` / `prompter-note-<noteId>-voice-mode-{normal|enhanced}-item` — NoteCard / microphone beside the picked note (MicButton; needs an AI key)
- `prompter-note-<noteId>-voice-error-message` — NoteCard / dictation error under the microphone

## ColorCard (PrompterPane)
- `prompter-color-<noteId>-item` — ColorCard / one color node on the board
- `prompter-color-<noteId>-delete-button` — ColorCard / delete the color node
- `prompter-color-<noteId>-name-<index>-input` — ColorCard / a color's `:name`
- `prompter-color-<noteId>-swatch-<index>-input` — ColorCard / a color's native picker
- `prompter-color-<noteId>-value-<index>-input` — ColorCard / a color typed as text (any CSS color)
- `prompter-color-<noteId>-remove-<index>-button` — ColorCard / remove a color
- `prompter-color-<noteId>-add-button` — ColorCard / add a color

## TempCard (PrompterPane)
- `prompter-temp-<noteId>-item` — TempCard / one temp node on the board
- `prompter-temp-<noteId>-name-input` — TempCard / the temp node's name
- `prompter-temp-<noteId>-count-message` — TempCard / how many values it carries
- `prompter-temp-<noteId>-delete-button` — TempCard / delete the temp node
- `prompter-temp-<noteId>-values-list` — TempCard / the carried values (`:name` + value, read-only)

## ImportCard / PrompterImport (PrompterPane)
- `prompter-import-<noteId>-item` — ImportCard / one prompt file node on the board
- `prompter-import-<noteId>-copy-button` — NodeCopyButton / copy the text the node brings in
- `prompter-import-<noteId>-delete-button` — ImportCard / delete the node
- `prompter-import-<noteId>-file-button` — PrompterImport / the picked file; opens the picker
- `prompter-import-<noteId>-picker-search-input` / `prompter-import-<noteId>-picker-list` — PrompterImport / the picker's search and list
- `prompter-import-<noteId>-picker-<fileId>-<part|all>-item` — PrompterImport / one prompt to pick
- `prompter-import-<noteId>-problem-message` — PrompterImport / why nothing comes in
- `prompter-import-<noteId>-status-message` — PrompterImport / in the prompt, or not connected yet
- `prompter-import-<noteId>-open-button` — PrompterImport / open the imported file
- `prompter-imports` — ImportChips / imported files of the shown prompt, over it
- `prompter-imports-<noteId>-button` — ImportChips / show that file's node on the board

## PresetCard / PrompterPreset (PrompterPane)
- `prompter-preset-<noteId>-item` — PresetCard / one preset node on the board
- `prompter-preset-<noteId>-copy-button` — NodeCopyButton / copy the text of the picked options
- `prompter-preset-<noteId>-delete-button` — PresetCard / delete the node
- `prompter-preset-<noteId>-options-button` — PrompterPreset / the picked options' names; opens the dropdown
- `prompter-preset-<noteId>-search-input` / `prompter-preset-<noteId>-options-list` — PrompterPreset / the dropdown's search (not on identity, aspect ratio) and list
- `prompter-preset-<noteId>-<optionId>-item` — PrompterPreset / one option, press to pick or drop
- `prompter-preset-<noteId>-status-message` — PrompterPreset / in the prompt, or not connected yet
- `prompter-preset-<noteId>-clear-button` — PrompterPreset / drop every picked option (not on identity, aspect ratio)
- `prompter-preset-<noteId>-picture` — PrompterPreset / what the picked options look like: one simple 3D object (character position, lighting, camera only)

## ChainLink (PrompterPane)
- `prompter-edge-<linkId>-remove-button` — ChainLink / Disconnect, at the link's middle (hover / selected)
- `prompter-edge-<linkId>-option-message` — ChainLink / option name (A, B, B1…) on a fork's branch, at the link's middle
- `prompter-group-<forkNoteId>-item` — OptionBox / container around options that join again
- `prompter-group-<forkNoteId>-move-button` — OptionBox / group name, drag (or arrow keys) to move all its notes

## PreviewPanel (PrompterPane)
- `prompter-preview` — PreviewPanel / root (right side)
- `prompter-preview-chain-<firstNoteId>-button` — PreviewPanel / chain chip (shown with 2+ chains, or beside the node chip)
- `prompter-preview-node-button` — PreviewPanel / the one selected node by itself (shown while one is, with 1+ chains)
- `prompter-preview-copy-button` — PreviewPanel / copy what is shown: the joined prompt, or the one node
- `prompter-preview-list-layout-button` / `prompter-preview-paragraph-layout-button` — PreviewPanel / prompt layout: a paragraph per note, or one paragraph (saved in the file)
- `prompter-preview-empty-message` — PreviewPanel / no chain yet
- `prompter-preview-node-blank-message` — PreviewPanel / the shown node has no text
- `prompter-preview-blank-message` — PreviewPanel / chain exists but its notes are empty
- `prompter-preview-stats-message` — PreviewPanel / footer "N nodes · N characters"

## VariantPicker (PrompterVariants)
- `prompter-variants` — VariantPicker / options of a forked chain (row: `prompter-variants-row*`, ScrollRow)
- `prompter-variants-all-button` — VariantPicker / the whole prompt
- `prompter-variants-<variantId>-button` — VariantPicker / one option's prompt
- `prompter-variants-more-message` — VariantPicker / options beyond the listed 24

## StatusBar — editor counts
- `status-bar-editor-counts` — StatusBar / FileCounts root (counts an editor reports, e.g. `.prompter`)
- `status-bar-<countId>-count` — StatusBar / one count ("5 Notes"; `.prompter` ids: `notes`, `chains`; `.responsive` ids: `sites`, `screens`)

## ResponsivePane (.responsive)
- `responsive-pane` — ResponsivePane / root
- `responsive-pane-error-message` — ResponsivePane / file is not a responsive board
- `responsive-start` — StartScreen / root (shown while the file has no site)
- `responsive-start-form` — StartScreen / SiteForm (base id, see SiteForm)
- `responsive-split-<siteId>-handle` — SplitHandle / divider left of a site in a split
- `responsive-toast` — UndoToast / "… removed" toast
- `responsive-toast-undo-button` / `responsive-toast-close-button` — UndoToast / undo, dismiss

## SiteForm (base: `responsive-start-form`, `responsive-tabs-form`)
- `<base>-url-input` — SiteForm / web address field
- `<base>-add-button` — SiteForm / turn the text into a chip
- `<base>-<address>-remove-button` — SiteForm / take a chip off (address without https and www)
- `<base>-phone-checkbox` / `<base>-tablet-checkbox` / `<base>-laptop-checkbox` — SiteForm / screens to start with
- `<base>-open-button` — SiteForm / open the site(s)
- `<base>-error-message` — SiteForm / not a web address

## SiteTabs
- `responsive-tabs-list` — SiteTabs / row of sites
- `responsive-tabs-<siteId>-button` — SiteTabs / show a site (⌘/Ctrl-click: beside the others)
- `responsive-tabs-<siteId>-split-button` — SiteTabs / show beside, or take off view
- `responsive-tabs-<siteId>-close-button` — SiteTabs / remove the site
- `responsive-tabs-add-button` — SiteTabs / add sites (opens a SiteForm)
- `responsive-tabs-split-button` — SiteTabs / side by side, or one site
- `responsive-tabs-devices-button` — SiteTabs / open or close the device list (key N)

## SiteBoard
- `responsive-site-<siteId>-board` — SiteBoard / root of one site's board
- `responsive-site-<siteId>-empty-message` — SiteBoard / no screens yet
- `responsive-site-<siteId>-quick-<phone|tablet|laptop>-button` — SiteBoard / quick picks on an empty board
- `responsive-site-<siteId>-screens-list` — SiteBoard / the board's screens (AvatarGroup)
- `responsive-site-<siteId>-screens-list-<screenId>-button` — SiteBoard / bring a screen into view
- `responsive-site-<siteId>-add-trigger` — SiteBoard / add a screen (GooeyPlus)
- `responsive-site-<siteId>-add-<phone|tablet|laptop|more>-button` — SiteBoard / a quick device, or all devices

## SiteAddress
- `responsive-site-<siteId>-address` — SiteAddress / address bar
- `responsive-site-<siteId>-url-input` — SiteAddress / the address
- `responsive-site-<siteId>-reload-button` — SiteAddress / reload every screen
- `responsive-site-<siteId>-copy-button` — SiteAddress / copy the address
- `responsive-site-<siteId>-visit-button` — SiteAddress / open in a browser tab
- `responsive-site-<siteId>-hide-button` — SiteAddress / take the site off view (split only)

## BoardToolbar (.responsive)
- `responsive-site-<siteId>-toolbar` — BoardToolbar / bar at the board's foot
- `responsive-site-<siteId>-use-button` / `responsive-site-<siteId>-move-button` — BoardToolbar / use the sites (key V), move screens (key H)
- `responsive-site-<siteId>-zoom-out-button` / `responsive-site-<siteId>-zoom-in-button` — BoardToolbar / zoom
- `responsive-site-<siteId>-zoom-reset-button` — BoardToolbar / zoom level, click resets to 100%
- `responsive-site-<siteId>-fit-button` — BoardToolbar / fit all screens (key F)
- `responsive-site-<siteId>-tidy-button` — BoardToolbar / arrange the screens in rows

## ScreenCard
- `responsive-screen-<screenId>-item` — ScreenCard / one device on the board
- `responsive-screen-<screenId>-device-button` — ScreenCard / name above it, opens the device list
- `responsive-screen-<screenId>-size-message` — ScreenCard / page size
- `responsive-screen-<screenId>-change-button` — ScreenCard / change device
- `responsive-screen-<screenId>-rotate-button` — ScreenCard / rotate (not on laptops and TVs)
- `responsive-screen-<screenId>-reset-button` — ScreenCard / back to the device's size (once resized)
- `responsive-screen-<screenId>-reload-button` — ScreenCard / reload this screen
- `responsive-screen-<screenId>-duplicate-button` — ScreenCard / duplicate (⌘/Ctrl+D)
- `responsive-screen-<screenId>-open-button` — ScreenCard / open in a window of this size
- `responsive-screen-<screenId>-remove-button` — ScreenCard / remove (Del)

## ScreenPage
- `responsive-screen-<screenId>-page` — ScreenPage / the live website (iframe)
- `responsive-screen-<screenId>-loading-message` — ScreenPage / cover while it loads
- `responsive-screen-<screenId>-refused-message` — ScreenPage / the site can't be shown here
- `responsive-screen-<screenId>-window-button` — ScreenPage / open it in a window instead
- `responsive-screen-<screenId>-force-button` — ScreenPage / try anyway
- `responsive-screen-<screenId>-learn-more-link` — ScreenPage / why sites do this

## DevicePicker
- `responsive-devices` — DevicePicker / root
- `responsive-devices-close-button` — DevicePicker / close (Esc)
- `responsive-devices-screen-<screenId>-button` — DevicePicker / a screen of the board; the next device replaces it
- `responsive-devices-add-button` — DevicePicker / the next device is added
- `responsive-devices-search-input` — DevicePicker / search devices
- `responsive-devices-os-trigger` / `responsive-devices-brand-trigger` / `responsive-devices-year-trigger` / `responsive-devices-size-trigger` — DevicePicker / filters
- `responsive-devices-clear-button` — DevicePicker / clear search and filters
- `responsive-devices-empty-message` / `responsive-devices-reset-button` — DevicePicker / nothing matches, show all
- `responsive-devices-<group>-<deviceId>-button` — DeviceCard / pick a device (groups: `favorites`, `apple`, `android`, `tablet`, `computer`, `special`, `custom`)
- `responsive-devices-<group>-<deviceId>-star-button` — DeviceCard / favourite
- `responsive-devices-custom-<deviceId>-delete-button` — DeviceCard / delete an own size
- `responsive-devices-custom-name-input` / `responsive-devices-custom-width-input` / `responsive-devices-custom-height-input` — CustomSizeForm / fields
- `responsive-devices-custom-submit-button` — CustomSizeForm / add the size
- `responsive-devices-custom-error-message` — CustomSizeForm / a side is out of range
