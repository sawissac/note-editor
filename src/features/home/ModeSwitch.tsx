import { IconLayoutGrid, IconListTree } from "@tabler/icons-react";
import { m } from "motion/react";

import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";

type Mode = "explorer" | "home";

const MODES: Array<{
  mode: Mode;
  label: string;
  hint: string;
  Icon: typeof IconListTree;
}> = [
  {
    mode: "explorer",
    label: "Explorer",
    hint: "Explorer — the file tree beside the editor",
    Icon: IconListTree,
  },
  {
    mode: "home",
    label: "Home",
    hint: "Home — every file at a glance",
    Icon: IconLayoutGrid,
  },
];

/**
 * Two-way switch between explorer mode (tree + editor) and Home mode (the
 * snapshot grid). The picked side's pill glides across while the screen
 * zooms to the other mode. Picking Explorer also shows the explorer if it
 * was hidden.
 *
 * Uses BEM block `mode-switch` (`src/styles/home-view.css`).
 *
 * @param props.testId - Base test id; the buttons get
 *   `<testId>-explorer-button` / `<testId>-home-button`. Each instance
 *   needs its own, since both can be on screen mid-transition.
 * @param props.labels - Show text beside the icons (wide headers).
 */
export function ModeSwitch({
  testId,
  labels = false,
}: {
  testId: string;
  labels?: boolean;
}) {
  const dispatch = useAppDispatch();
  const homeOpen = useAppSelector((s) => s.ui.homeOpen);
  const current: Mode = homeOpen ? "home" : "explorer";

  const pick = (mode: Mode) => {
    if (mode === current) return;
    if (mode === "explorer") dispatch(uiActions.sidebarSet(true));
    dispatch(uiActions.homeSet(mode === "home"));
  };

  return (
    <div
      role="radiogroup"
      aria-label="View"
      className={cn("mode-switch", labels && "mode-switch--labelled")}
    >
      {MODES.map(({ mode, label, hint, Icon }) => {
        const on = mode === current;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={label}
            title={hint}
            onClick={() => pick(mode)}
            data-testid={`${testId}-${mode}-button`}
            className={cn(
              "mode-switch__option",
              on && "mode-switch__option--selected",
            )}
          >
            {on ? (
              <m.span
                aria-hidden
                layoutId={`${testId}-pill`}
                transition={glide}
                className="mode-switch__pill"
              />
            ) : null}
            <Icon aria-hidden className="mode-switch__icon" />
            {labels ? (
              <span className="mode-switch__label">{label}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
