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

## CsvPane
- `csv-raw-editor` — CsvPane / Monaco raw CSV editor root
- `csv-viewer-empty-message` — CsvViewer / empty table state
- `csv-viewer-empty-upload-button` — CsvViewer / empty state "Upload CSV" button

## TextPane (EditorArea)
- `text-editor` — TextPane / Monaco plain-text editor root

## MarkdownPane (EditorArea)
- `markdown-skeleton` — MarkdownSkeleton / loading placeholder until the rich editor is ready

## Loading skeletons
- `pane-skeleton` — PaneSkeleton / per-kind placeholder while a file is read or its pane chunk loads
- `code-skeleton` — CodeSkeleton / placeholder while Monaco downloads and boots
- `diff-lines-skeleton` — DiffLinesSkeleton / diff rows while both files are read
- `diagram-skeleton` — DiagramSkeleton / Mermaid preview before its first render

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
- `calendar-pane-ics-button` — CalendarPane / download .ics (file bar)
- `calendar-pane-error-message` — CalendarPane / invalid file message
- `calendar-pane-reset-button` — CalendarPane / "Start an empty calendar"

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
- `calendar-event-editor-location-input` — EventEditor / location
- `calendar-event-editor-summary-message` — EventEditor / time summary line
- `calendar-event-editor-allday-input` — EventEditor / all-day checkbox
- `calendar-event-editor-start-date-input` — EventEditor / start date
- `calendar-event-editor-start-time-input` — EventEditor / start time
- `calendar-event-editor-end-date-input` — EventEditor / end date
- `calendar-event-editor-end-time-input` — EventEditor / end time
- `calendar-event-editor-color-<color>-button` — EventEditor / colour swatch
- `calendar-event-editor-notes-input` — EventEditor / notes
- `calendar-event-editor-delete-button` — EventEditor / delete

## DataPane (.json / .yaml / .toml)
- `data-pane-status-message` — DataPane / first parse error (file bar; absent when the file parses)
- `data-pane-format-button` — DataPane / Format (JSON, YAML, TOML)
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
- `tree-row-<id>-count` — TreeRow / item count on a closed folder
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
- `quick-open-link-usage-message` — QuickOpen / `:link` syntax line
- `quick-open-link-source-error-message` — QuickOpen / `:link` source can't be used
- `quick-open-link-file-item-<id>` — QuickOpen / `:link` existing-file completion (source or target)
- `quick-open-link-new-item-<name>` — QuickOpen / `:link` new-target completion
- `quick-open-link-error-item-<index>` — QuickOpen / `:link` target problem row
- `quick-open-link-create-item` — QuickOpen / `:link` "Create link" row
- `quick-open-empty-message` — QuickOpen / animated empty state of the current mode
- `quick-open-empty-link-button` / `quick-open-empty-math-button` / `quick-open-empty-timer-button` / `quick-open-empty-ask-button` / `quick-open-empty-help-button` — QuickOpen / `:` mode empty state: try `:link`, `:math`, `:timer`, `:ask`, `?`
- `quick-open-<command>-token` — QuickOpen / command chip at the start of the search field (`math`, `link`, `convert`, `theme`, `timer`, `random`, `ask`)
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
- `chat-pane` — ChatPane / root
- `chat-setup-trigger` / `chat-setup-content` — ChatSetup / file-bar button (provider · key · model) and its popover
- `chat-setup-provider-<gemini|openrouter>-item` — ChatSetup / provider radio
- `chat-setup-key-<fileId>-<name>-item` / `chat-setup-manage-keys-button` — ChatSetup / API key radio and manage button
- `chat-setup-model-search-input` / `chat-setup-model-list` / `chat-setup-model-custom-item` — ChatSetup / model combobox
- `<prefix>-prompt-none-item` / `<prefix>-prompt-<fileId>-<name>-item` / `<prefix>-prompt-<fileId>-<name>-edit-button` / `<prefix>-prompt-new-button` — PromptList / system prompt radio list (prefix `chat-setup`)
- `<prefix>-prompt-editor` / `<prefix>-prompt-name-input` / `<prefix>-prompt-text-input` / `<prefix>-prompt-save-button` / `<prefix>-prompt-cancel-button` / `<prefix>-prompt-delete-button` / `<prefix>-prompt-error-message` — PromptEditor / write a prompt into its `.prompt` file
- `<prefix>-quick-<slug>-button` / `<prefix>-prompt-<fileId>-<name>-button` / `<prefix>-prompt-<fileId>-<name>-edit-button` / `<prefix>-prompt-new-button` — PromptChips / built-in quick question (only while no `.prompt` entries exist), workspace prompt chip (sends the prompt), its edit pencil, and "+" for a new one (prefix `ask-ai-panel`, `chat-pane`)
- `chat-setup-temperature-input` — ChatSetup / temperature
- `chat-pane-clear-button` — ChatPane / file-bar clear action
- `chat-pane-message-list` — ChatPane / messages
- `chat-pane-message-<id>-item` — ChatPane / message
- `chat-pane-message-<id>-copy-button` / `-regenerate-button` / `-delete-button` — ChatPane / message actions
- `chat-pane-no-key-message` / `chat-pane-create-key-button` — ChatPane / no API key state
- `chat-pane-empty-message` / `chat-pane-parse-error-message` — ChatPane / status text
- `chat-pane-pending-message` — ChatPane / "Thinking · Ns" while a reply has not started
- `chat-composer` — ChatComposer / rich-text message box root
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
- `explorer-notice-dismiss-button` also shows a failed conversion (Explorer footer)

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
- `not-available-screen` — NotAvailable / screen shown instead of the app on phones and tablets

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
- `logger-pane-open-log-button` — LoggerPane / "Open x.log"
- `logger-pane-recent-list` — LoggerPane / last 15 lines of the log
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

## MathBlockEditor (Markdown ```math fence)
- `math-block` — MathBlockEditor / root
- `math-block-preview-button` — MathBlockEditor / typeset formula, click to edit
- `math-block-source-input` — MathBlockEditor / LaTeX source textarea
- `math-block-done-button` — MathBlockEditor / close the source editor
- `math-block-delete-button` — MathBlockEditor / delete the block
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
- `status-bar-trash-count` — StatusBar / count badge on the Trash button
- `status-bar-shortcuts-button` — StatusBar / keyboard shortcuts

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

## Explorer header (Home)
- `explorer-mode-switch-explorer-button` — ModeSwitch (explorer header) / "Explorer" side
- `explorer-mode-switch-home-button` — ModeSwitch (explorer header) / "Home" side

## EditorArea / PaneError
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
- `moodboard-pane-color-*` (ColorField parts) / `moodboard-pane-color-copy-button` / `moodboard-pane-color-name-input` — MoodboardPane / selected swatch
- `moodboard-pane-style-<word|quote|note>-button` / `moodboard-pane-text-input` — MoodboardPane / selected text tile
- `moodboard-pane-link-url-input` / `-link-title-input` / `-link-open-button` / `-link-preview-button` — MoodboardPane / selected link
- `moodboard-pane-duplicate-button` / `moodboard-pane-remove-button` / `moodboard-pane-deselect-button` — MoodboardPane / selected tile actions
- `moodboard-pane-columns-<2-6>-button` / `moodboard-pane-spacing-<tight|normal|airy>-button` — MoodboardPane / layout
- `moodboard-pane-rounded-switch` / `moodboard-pane-captions-switch` / `moodboard-pane-balance-button` — MoodboardPane / layout options
- `moodboard-pane-palette-list` / `moodboard-pane-palette-<hex>-button` — MoodboardPane / board swatches, copy one
- `moodboard-pane-pull-colors-button` / `moodboard-pane-save-palette-button` — MoodboardPane / pull colours from pictures, save as `.color`
