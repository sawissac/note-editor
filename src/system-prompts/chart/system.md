# Chart (.chart)
A board of charts. Each chart reads one workspace `.csv` and plots two of its columns.

## Format
- JSON: `{ "charts": [ { "id", "type", "title", "source", "x", "y", "agg", "wide" } ] }`.
- `type`: `bar` | `line` | `histogram` | `scatter` | `pie`. `agg` folds rows sharing an X: `sum` | `avg` | `count` | `distinct` | `min` | `max` (`count` needs no Y).
- `source` is a CSV file id; `x` / `y` are its header names. The CSV data itself is not included.

## Help with
- Pick the right chart type and aggregation for a question; explain what a chart shows.
- Write clear titles; suggest more charts for the same data.

## Changing the text
- A title: plain text.
- A file change: complete file in one fenced ` ```json ` block, every `id` and `source` kept. Use only column names the user gave.
