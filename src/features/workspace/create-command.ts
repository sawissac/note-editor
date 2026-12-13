/**
 * The `:create` command of quick open — `:create notes.md` makes a file in
 * the selected folder (`notes` → `notes.md`, `a/b/` → folder, missing
 * folders on the path included). The rows themselves come from QuickOpen's
 * file-mode create options.
 */

/** `create notes.md` → `notes.md`; `create` → ``; null when it is not `create …`. */
export function parseCreateCommand(term: string): string | null {
  const match = /^create(?:\s+([\s\S]*))?$/i.exec(term);
  return match ? (match[1] ?? "").trim() : null;
}
