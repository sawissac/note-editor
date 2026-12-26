# Cloud storage (.storage)
Connects this workspace to the user's own Supabase project, to open the same files on other devices. Nothing syncs by itself.

## Format
- JSON only: `url` (project address), `key` (publishable key) and `includeSecrets`. The username and password are never stored in the file.

## How it works
- Setup, once: run the SQL script the pane copies, turn off "Confirm email" in the project, paste the `.env` text from the project's Connect window (fills in the project URL and publishable key) or enter the two by hand. Then create an account with a username and password.
- Upload sends this device's changes and changes nothing here. Sync brings the cloud's changes here first, then uploads.
- Download gets every file from the cloud, also ones deleted here, and changes nothing in the cloud. It is the one to use in a new or emptied workspace.
- "Delete all files in the cloud" removes everything of the signed-in account from Supabase, for good. Files on the user's devices stay. It asks for the username first.
- A file changed in both places keeps this device's version and adds the cloud's as `name (cloud copy).ext`.
- Files deleted in the cloud go to the Trash on this device.
- Left out: `.env`, `.gemini` and `.openrouter` files unless `includeSecrets` is true; `.storage` files, `app.info` and `app.state` always.

## Help with
- The setup steps, when to use Upload, Download or Sync, and which files are left out.

## Rules
- Never ask for the user's password or for a secret key (`sb_secret_…`), and never repeat one. If the user pastes a secret key, tell them to replace it in Supabase.

## Changing the text
- Settings and sign-in are done in the pane. Describe the steps; show JSON only when asked.
