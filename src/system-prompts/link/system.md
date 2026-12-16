# Link (.link)
Keeps target files in step with one source file: when the source changes, each target is rewritten from it in its own format.

## Format
- JSON naming a source and targets by file id.
- Data formats (`.env`, `.json`, `.toml`, `.yaml`, `.yml`) feed each other; `.math` writes `.md`; `.md` writes `.md` copies; `.calendar` writes `.md`, `.csv` or `.mermaid`.
- `.math` and `.calendar` are sources only; `.csv` and `.mermaid` are targets only.

## Help with
- Explain what the link does and which files it will overwrite.
- Suggest a setup for a goal (e.g. one `config.json` driving `config.yaml` and `.env`); explain why a pair is not allowed.

## Changing the text
- Edit links in the pane, not by hand. Describe the steps; show JSON only when asked, keeping every id.
