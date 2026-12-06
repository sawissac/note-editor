/**
 * Applies `app.keymap` to the global shortcuts: whenever the file is
 * created, saved, renamed or deleted, its overrides are re-read into the
 * settings slice (`settings.keymap`), which `useGlobalShortcuts` reads on
 * every key press.
 */
import { kindOf } from "@/lib/file-types";
import { parseKeymap } from "@/lib/keymap";
import { storage } from "@/lib/storage";
import type { AppStore } from "@/store";
import { settingsActions } from "@/store/settings-slice";

export function installKeymapSync(store: AppStore) {
  let lastNodes: unknown = null;
  /** `id:updatedAt` of the keymap file last applied; "" = none. */
  let applied: string | null = null;

  const check = () => {
    const nodes = store.getState().fs.nodes;
    if (nodes === lastNodes) return;
    lastNodes = nodes;
    const file = Object.values(nodes).find(
      (n) => n.type === "file" && kindOf(n.name) === "keymap",
    );
    const key = file ? `${file.id}:${file.updatedAt}` : "";
    if (key === applied) return;
    applied = key;
    if (!file) {
      store.dispatch(settingsActions.keymapSet({}));
      return;
    }
    void storage.getContent(file.id).then((text) => {
      // A newer change already took over.
      if (applied !== key) return;
      const { overrides, error } = parseKeymap(
        typeof text === "string" ? text : "",
      );
      // A file mid-edit that does not parse keeps the last good bindings.
      if (!error) store.dispatch(settingsActions.keymapSet(overrides));
    });
  };

  check();
  store.subscribe(check);
}
