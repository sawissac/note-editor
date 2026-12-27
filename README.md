<div align="center">

<img src="public/icon-512.png" alt="Bento" width="112" height="112" />

# Bento

**Your whole desk in one tab.** A local-first note editor: Markdown first, plus PDF, Word, Excel, slides,
diagrams, math, SQL and 30-odd other file kinds, all saved in your browser.

[![Open web app](https://img.shields.io/badge/Open_web_app-note.wauxstudio.men-111?style=for-the-badge&logo=googlechrome&logoColor=white)](https://note.wauxstudio.men/)
[![Download for macOS](https://img.shields.io/badge/Download-macOS_(Apple_Silicon)-111?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/sawissac/note-editor/releases/latest)

![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-47848f?logo=electron&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)

<img src="public/og-image.png" alt="Bento preview" width="760" />

</div>

---

## ✨ Why Bento

- **🔒 Local-first.** Your files live in IndexedDB on your own machine. No account needed. Cloud storage is optional, and only syncs when you press the button.
- **🗂️ One workspace, many editors.** A tree explorer, scrollable tabs and split panes. Every file kind opens in its own editor.
- **⚡ Lazy by design.** Each editor loads only when you open a file of that kind.
- **🎨 Themeable.** Pick a palette in the status bar, or write your own `.theme` file.
- **💾 Portable backups.** Export the whole workspace to one JSON file and import it anywhere.

## 🧰 What it opens

| | Kind | Extensions |
| :-: | --- | --- |
| 📝 | Markdown (rich text, source, diff) | `.md` `.markdown` |
| 📄 | PDF (annotate, sign, redact) | `.pdf` |
| ✂️ | Chunk PDF (split a large PDF by size) | `.chunkpdf` |
| 📘 | Word | `.docx` |
| 📗 | Excel | `.xlsx` `.xlsm` `.xls` |
| 📙 | Slides | `.pptx` |
| 📊 | CSV, JSON, YAML, TOML | `.csv` `.json` `.yaml` `.yml` `.toml` |
| 🗄️ | SQL (queries run over CSV) | `.sql` |
| 🧪 | TypeScript playground | `.tsp` |
| 🔍 | Regex tester, JSON Schema, Diff | `.regex` `.schema` `.diff` `.patch` |
| 🧜 | Mermaid diagrams | `.mermaid` `.mmd` |
| ∑ | Math and graphing | `.math` |
| 🎨 | Canvas, moodboard, image, color palette, theme | `.canvas` `.moodboard` `.img` `.color` `.theme` |
| 📱 | Responsive tester: live websites on phone, tablet and desktop screens | `.responsive` |
| 📅 | Calendar, Kanban, Timer | `.calendar` `.kanban` `.timer` |
| 🤖 | AI chat and prompts | `.chat` `.prompt` `.gemini` `.openrouter` |
| 🔗 | Links, bookmarks, QR codes | `.link` `.bookmark` `.qr` |
| 🛠️ | Logger, env files, random picker, plain text | `.logger` `.env` `.random` `.txt` `.log` |
| ☁️ | Cloud storage in your own Supabase project (upload and sync by hand) | `.storage` |
| 🔨 | String builder: templates with random, mock and restyled text | `.txt` |

Open `app.info` in the app for the live list, where you can also switch kinds off.

## 🖥️ Desktop app

The desktop app is an Electron window around [note.wauxstudio.men](https://note.wauxstudio.men/).
Links to other sites open in your default browser.

### Download

| Platform | File | Where |
| --- | --- | --- |
| macOS, Apple Silicon | `Bento-<version>-arm64.dmg` | [GitHub Releases → latest](https://github.com/sawissac/note-editor/releases/latest) |

Open the `.dmg` and drag **Bento** into **Applications**. The app is not notarized, so the first launch needs
**right-click → Open**. If macOS still blocks it, run:

```bash
xattr -cr /Applications/Bento.app
```

### Build it yourself

```bash
cd electron
npm install
npm run dist:mac      # or dist:win (NSIS .exe) / dist (all targets incl. Linux AppImage)
```

The build lands in **`electron/release/`**:

```text
electron/release/
├── Bento-0.1.0-arm64.dmg            ← installer to share
├── Bento-0.1.0-arm64.dmg.blockmap
└── mac-arm64/Bento.app              ← unpacked app, run it directly
```

`electron/release/` is git-ignored, so upload the `.dmg` to a GitHub Release to share it.
`npm run assets` re-renders the icon and DMG background from `electron/build/*.svg`.

## 🚀 Run the web app locally

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm typecheck
pnpm build
pnpm deploy       # build + wrangler deploy to Cloudflare
```

> Bento is desktop-only. Touch devices and windows narrower than 1024 px see a screen that says how to open it: a link to send to your computer, or how much wider the window has to be.

## ⌨️ Using it

| Action | How |
| --- | --- |
| New file / folder | Explorer header, a folder's hover buttons, right-click, or double-click the empty space below the tree (new file) → type the name inline (Enter commits, Esc cancels; `.md` is added when no extension is given) |
| Rename | <kbd>F2</kbd>, double-click a file, or right-click → Rename (the base name is pre-selected) |
| Delete | <kbd>Delete</kbd> or right-click → Delete; a dialog confirms and lists how many items a folder contains |
| Move | Drag a row onto a folder (or empty space for the root), or right-click a Home card → **Move to…** |
| Home cards | In the Folders view, drag a card to reorder it, or press <kbd>Alt</kbd> + <kbd>←</kbd>/<kbd>→</kbd>. Home then sorts by **Custom**, the tree's own order |
| Import | Explorer header → Import, or drop files from your OS onto the tree |
| Backup | Explorer header → Export workspace, or <kbd>⌘/Ctrl</kbd> + <kbd>P</kbd> → `>Export workspace`. Downloads one `bento-backup-<date>.json` with the tree, tabs, every file's content (binaries as base64) and the app's localStorage (timers, PDF signatures). **API-key files are included unmasked.** |
| Tabs | Mouse wheel scrolls horizontally, middle-click closes, drag to reorder, right-click for close others / to the right / all |
| Quick open | <kbd>⌘/Ctrl</kbd> + <kbd>P</kbd> |
| Reload | <kbd>⌘/Ctrl</kbd> + <kbd>P</kbd> → `>Reload browser`. Pending edits are saved first |
| Save | Markdown, CSV and text autosave. PDF, Word and Excel save with <kbd>⌘/Ctrl</kbd> + <kbd>S</kbd> or the Save button |
| Chat context | Type `@` in a chat and choose a workspace text file. The sent message keeps a snapshot of its contents; the answer shows clickable source links |
| Image handoff | In an image file, choose **Canvas** or **Moodboard** in the file bar. Bento creates a board with the current edited image and a link back to its source |
| Planner attachments | Open a Kanban card or calendar event, choose **Add file**, then pick any file from the workspace. Attachments can be opened or removed from the item |
| Moodboard | Paste or drop pictures, links, `#hex` colours or text. Drag a tile into any gap or column. Zoom with <kbd>⌘/Ctrl</kbd> + scroll, a trackpad pinch or the tool bar. Export as PNG, or save the swatches as a `.color` palette |
| Theme | Palette picker in the status bar |

## ☁️ Cloud storage

A `.storage` file keeps the workspace in **your own** [Supabase](https://supabase.com) project, so you can open it on another device. Create a file such as `my.storage` and follow the three steps in it:

1. **Run the SQL script.** Press *Copy script*, paste it into your project's SQL editor and run it ([`src/lib/cloud-setup.sql`](src/lib/cloud-setup.sql)).
2. **Turn off “Confirm email”** under the project's Email sign-in provider. You sign in with a username, so there is no email to confirm.
3. **Paste the `.env` text** from the project's Connect window; the URL and publishable key fill in by themselves. Or type the two in. Never use the secret key.

Then create an account with a username and password. Several people can share one project; each only reaches their own files.

- **Upload** sends your changes and changes nothing on this device. **Sync** gets what is new in the cloud first. Nothing syncs by itself.
- **Download** fills a new or emptied workspace: it gets every file from the cloud, also ones you deleted here, and changes nothing in the cloud.
- **Delete all files in the cloud** empties your account in the project for good. Files on your devices stay, and other accounts are not touched.
- A file changed in both places keeps your version, and the cloud's is added as `name (cloud copy).ext`.
- `.env`, `.gemini` and `.openrouter` files are left out unless you switch them on. Tags, version history and the Trash stay on the device.
- Contents are not end-to-end encrypted: whoever owns the Supabase project can read them.
- On Supabase's Free plan a file can be up to 50 MB, all files together 1 GB.

## 🧱 Stack

- **React 19 + Vite + TypeScript**, Tailwind CSS v4
- **Redux Toolkit** (`src/store`): workspace tree, tabs, UI state
- **localforage** (`src/lib/storage.ts`): `meta` store for the workspace, `contents` store per file
- [**@mdxeditor/editor**](https://mdxeditor.dev): Markdown editor (rich text / source / diff)
- [**Extend UI**](https://www.extend.ai/ui/docs) (`src/components/extend`): PDF, DOCX, XLSX editors and viewers, CSV viewer
- [**compacto-ui**](https://github.com/sawissac/compacto-ui) (`src/components/ui`): app chrome, dialogs, menus, sidebar, theming
- **shadcn primitives** (`src/components/shadcn`): only as dependencies of the Extend components, bridged to compacto tokens by `styles/compacto/compat-shadcn.css`
- **@tabler/icons-react**
- **Supabase** (`src/lib/cloud-api.ts`): optional cloud storage, in the user's own project
- **Cloudflare Workers** (`worker/`, `wrangler.jsonc`): hosting and `/api/*`
- **Electron** (`electron/`): desktop shell

## 🗺️ Layout

```text
src/
  components/ui        compacto-ui copies (+ context-menu.tsx written to its conventions)
  components/extend    Extend UI copies (docx/xlsx editors register a save bridge)
  components/shadcn    shadcn primitives used by Extend
  features/explorer    tree view, inline create/rename, delete & import dialogs
  features/tabs        scrollable tab bar
  features/editors     editor host + one pane per file kind (lazy-loaded)
  features/export      unified export dialog
  features/home        home view and snapshots
  features/workspace   quick open, status bar, shortcuts, history, trash
  store                Redux slices, thunks, selectors, persistence
  lib                  storage, file types, kind registry, icons
worker/                Cloudflare Worker entry
electron/              desktop app (main.cjs, build assets, release/ output)
```
