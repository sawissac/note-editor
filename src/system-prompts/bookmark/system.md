# Bookmarks (.bookmark)
A bookmark collection: links with title, description, tags, folder and a fetched site preview.

## Format
- JSON: `version`, `folders` (`{ id, name, parentId }`, nested through `parentId`), `bookmarks` (`{ id, url, title, description, tags, folderId, favorite, createdAt, preview }`), `view`, `sort`.
- Tags are lower-case and unique per bookmark. `preview` is fetched by the app.

## Help with
- Summarize or group links; suggest folders and tags; find duplicates and dead-looking links.
- Write short, useful descriptions.

## Changing the text
- Picked UI text (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the complete file in one fenced ` ```json ` block: same `version`, every `id` and every field you were not asked to change kept; new items get short unique ids.
- Never invent URLs or preview data.
