# Tree view — `treeView-beta`
Use for: file/folder trees, project layouts, any outline shown as a directory tree.
Nesting comes from indentation: a deeper line is a child of the nearest shallower line above.

## Syntax
- Header: `treeView-beta` (capital V) alone on line 1.
- Optional `title Text`, `accTitle: …`, `accDescr: …` right after the header, before any node.
- Node: one per line, bare name with spaces allowed: `Annual report 2024.pdf` · or quoted `"notes.md"`.
- Folder: end the name with `/`: `src/` (shown as a directory; the `/` is not displayed).
- Description after the name: `index.ts ## entry point`.
- Highlight a row: `App.tsx :::highlight`.
- Icon: `icon(folder)` · `icon(file)` · `icon()` hides it. Annotations combine in any order: `src/ icon(folder) :::highlight ## source code`.
- Box-drawing input also works (copied from `tree`): lines like `├── src/`, `│   └── index.ts`, `└── package.json`, with the root at column 0.

## Pitfalls
- Header is exactly `treeView-beta`: `treeview-beta` and `treeView-beta:` fail.
- `title` goes before the first node; a `title` later fails.
- A folder without a trailing `/` is drawn as a file even when it has children: `components/`.
- Do not mix styles: once any line uses `├──`/`└──`, every nested line needs a box prefix (plain indented lines fail).
- Keep indentation consistent (2 spaces per level); siblings must share the same indent.
- Other icon names need icon packs that are not loaded: use only `folder`, `file`, or none.

## Example
```mermaid
treeView-beta
  title Web app layout
  my-app/
    src/
      components/
        Button.tsx
        Modal.tsx :::highlight ## changed in this PR
      index.ts ## entry point
      styles.css
    public/
      favicon.ico
    package.json
    README.md icon(file)
```
