import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { FileKind } from "@/lib/file-types";

/**
 * App preferences that are not part of the workspace tree. Persisted under
 * its own key (`settings`) so a workspace import or reset leaves them alone.
 */
export type SettingsState = {
  /**
   * File types switched off in `app.info`'s Extensions list: they drop out
   * of the "new file" completions. Existing files still open.
   */
  disabledKinds: FileKind[];
  /**
   * Shortcut overrides read from `app.keymap` — command id → key chord
   * (`mod+shift+k`), or `""` to unbind. Not persisted: the file is the
   * source of truth and is re-read at start-up.
   */
  keymap: Record<string, string>;
};

export const initialSettingsState: SettingsState = {
  disabledKinds: [],
  keymap: {},
};

const settingsSlice = createSlice({
  name: "settings",
  initialState: initialSettingsState,
  reducers: {
    kindToggled(
      state,
      action: PayloadAction<{ kind: FileKind; enabled: boolean }>,
    ) {
      const { kind, enabled } = action.payload;
      const rest = state.disabledKinds.filter((k) => k !== kind);
      state.disabledKinds = enabled ? rest : [...rest, kind];
    },
    /** Turns every type back on. */
    kindsReset(state) {
      state.disabledKinds = [];
    },
    keymapSet(state, action: PayloadAction<Record<string, string>>) {
      state.keymap = action.payload;
    },
  },
});

export const settingsActions = settingsSlice.actions;
export default settingsSlice.reducer;
