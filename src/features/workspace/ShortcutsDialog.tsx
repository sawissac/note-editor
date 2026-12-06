import "@/styles/shortcuts-dialog.css";

import { IconKeyboard } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KeyCaps } from "@/features/workspace/KeyCaps";
import { APP_FILES } from "@/lib/file-types";
import { effectiveKeys, SHORTCUTS, type ShortcutGroup } from "@/lib/keymap";
import { openAppFile } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";

const GROUPS: ShortcutGroup[] = ["General", "Files", "Explorer", "Editor"];

/**
 * Cheat sheet of every keyboard shortcut, grouped, with the chords in
 * effect (`app.keymap` overrides included). Opened with ⌘⌥/ (Ctrl+Alt+/),
 * `?` outside a text field, or from the status bar.
 *
 * Test ids: `shortcuts-dialog`, `shortcuts-dialog-row-<id>`,
 * `shortcuts-dialog-customize-button`.
 *
 * CSS: BEM block `shortcuts-dialog` (`src/styles/shortcuts-dialog.css`).
 */
export function ShortcutsDialog() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((s) => s.ui.shortcutsOpen);
  const overrides = useAppSelector((s) => s.settings.keymap);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => dispatch(uiActions.shortcutsOpenSet(next))}
    >
      <DialogContent
        className="w-[min(720px,94vw)]"
        data-testid="shortcuts-dialog"
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription className="shortcuts-dialog__lead">
            Marked ones can be rebound in{" "}
            <code className="shortcuts-dialog__code">{APP_FILES.keymap}</code>.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="shortcuts-dialog__body">
          {GROUPS.map((group) => (
            <section key={group} className="shortcuts-dialog__group">
              <h3 className="shortcuts-dialog__heading">{group}</h3>
              <ul className="shortcuts-dialog__list">
                {SHORTCUTS.filter((s) => s.group === group).map((s) => {
                  const keys = effectiveKeys(s, overrides);
                  return (
                    <li
                      key={s.id}
                      className="shortcuts-dialog__row"
                      data-testid={`shortcuts-dialog-row-${s.id}`}
                    >
                      <span className="shortcuts-dialog__label">
                        {s.label}
                        {s.global ? (
                          <span
                            className="shortcuts-dialog__mark"
                            title={`Rebind in ${APP_FILES.keymap} as "${s.id}"`}
                          >
                            ●
                          </span>
                        ) : null}
                      </span>
                      {keys ? (
                        <KeyCaps chord={keys} />
                      ) : (
                        <span className="shortcuts-dialog__unbound">
                          not set
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </DialogBody>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            data-testid="shortcuts-dialog-customize-button"
            onClick={() => {
              dispatch(uiActions.shortcutsOpenSet(false));
              dispatch(openAppFile(APP_FILES.keymap));
            }}
          >
            <IconKeyboard aria-hidden />
            Customize in {APP_FILES.keymap}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
