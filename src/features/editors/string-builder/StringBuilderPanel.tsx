import { IconHammer, IconMinus, IconPlus } from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { TextSwap } from "@/components/craft/swap";
import { Button } from "@/components/ui/button";
import {
  BuilderGuide,
  type BuilderGuideHandle,
} from "@/features/editors/string-builder/BuilderGuide";
import { BuildResult } from "@/features/editors/string-builder/BuildResult";
import { PieceEditor } from "@/features/editors/string-builder/PieceEditor";
import { MAX_COPIES } from "@/features/editors/string-builder/use-string-build";
import { slideIn } from "@/lib/motion";

/**
 * Right side of a `.txt` file while its string builder is open: the Build
 * button with the number of copies, the result, what can be inserted or
 * changed, and the piece at the cursor as a form.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: holds nothing itself; {@link StringBuilderPane} owns the
 * template and the build. The panel slides in when it opens, and the hammer
 * on the button swings with every build. ⌘/Ctrl+Enter builds from anywhere
 * in the panel. "Add a change" opens the guide's changes.
 *
 * Composition: {@link BuildResult}; {@link BuilderGuide}, which takes the
 * height that is left and scrolls on its own; {@link PieceEditor} at the
 * bottom.
 *
 * Test ids: `string-builder-panel`, `string-builder-build-button`,
 * `string-builder-copies-input`, `string-builder-copies-decrease-button`,
 * `string-builder-copies-increase-button`.
 *
 * CSS classes: BEM block `string-builder` (`src/styles/string-builder.css`).
 *
 * @example
 * ```tsx
 * <StringBuilderPanel
 *   canBuild={text.trim() !== ""}
 *   running={running}
 *   copies={copies}
 *   onCopies={setCopies}
 *   onBuild={buildNow}
 *   barRef={shakeRef}
 *   piece={{ view, note, canChangeText, onEdit: edit }}
 *   guide={{ insertTarget, changeTarget, onPick: pick }}
 *   {...result}
 * />
 * ```
 */
export function StringBuilderPanel({
  canBuild,
  running,
  copies,
  onCopies,
  onBuild,
  barRef,
  piece,
  guide,
  ...result
}: {
  /** There is some text to build. */
  canBuild: boolean;
  /** A build is on its way. */
  running: boolean;
  /** How many times the template is written out. */
  copies: number;
  /**
   * Fires when the count is stepped or typed.
   * @param copies - a whole number from 1 to 1,000
   */
  onCopies: (copies: number) => void;
  /** Fires on the Build button. */
  onBuild: () => void;
  /** The row with the button, to shake it when a build is refused. */
  barRef: React.Ref<HTMLDivElement>;
  /** Passed to {@link PieceEditor}. */
  piece: Omit<
    React.ComponentProps<typeof PieceEditor>,
    "onAddChange" | "onShow"
  >;
  /** Passed to {@link BuilderGuide}. */
  guide: Omit<React.ComponentProps<typeof BuilderGuide>, "ref">;
} & React.ComponentProps<typeof BuildResult>) {
  const { build, fresh, stale } = result;
  const guideRef = React.useRef<BuilderGuideHandle>(null);
  const isMac = navigator.platform.toLowerCase().includes("mac");
  const setCopies = (next: number) => {
    const whole = Math.floor(Number.isFinite(next) ? next : 1);
    onCopies(Math.max(1, Math.min(MAX_COPIES, whole)));
  };
  return (
    <m.aside
      className="string-builder"
      aria-label="String builder"
      data-testid="string-builder-panel"
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0, transition: slideIn }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
        event.preventDefault();
        onBuild();
      }}
    >
      <div ref={barRef} className="string-builder__bar">
        <div
          className="string-builder__copies"
          title="How many times to write the whole template"
        >
          <span className="string-builder__copies-label">Copies</span>
          <div className="string-builder__stepper">
            <button
              type="button"
              className="string-builder__step"
              aria-label="Fewer copies"
              data-testid="string-builder-copies-decrease-button"
              disabled={copies <= 1}
              onClick={() => setCopies(copies - 1)}
            >
              <IconMinus className="string-builder__step-icon" aria-hidden />
            </button>
            <input
              type="number"
              inputMode="numeric"
              className="string-builder__count"
              aria-label="Copies"
              data-testid="string-builder-copies-input"
              min={1}
              max={MAX_COPIES}
              value={copies}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setCopies(Number(event.target.value))}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.metaKey || event.ctrlKey) {
                  return;
                }
                onBuild();
              }}
            />
            <button
              type="button"
              className="string-builder__step"
              aria-label="More copies"
              data-testid="string-builder-copies-increase-button"
              disabled={copies >= MAX_COPIES}
              onClick={() => setCopies(copies + 1)}
            >
              <IconPlus className="string-builder__step-icon" aria-hidden />
            </button>
          </div>
        </div>
        <Button
          type="button"
          className="string-builder__build"
          disabled={!canBuild}
          aria-busy={running}
          data-testid="string-builder-build-button"
          onClick={onBuild}
        >
          <m.span
            key={fresh ? build?.serial : "rest"}
            className="string-builder__hammer"
            animate={fresh ? { rotate: [0, -38, 16, 0] } : undefined}
            transition={{ duration: 0.42, times: [0, 0.4, 0.7, 1] }}
          >
            <IconHammer aria-hidden />
          </m.span>
          <TextSwap>
            {running ? "Building…" : build && !stale ? "Build again" : "Build"}
          </TextSwap>
          <span className="string-builder__keys" aria-hidden>
            {isMac ? "⌘↵" : "Ctrl ↵"}
          </span>
        </Button>
      </div>
      <BuildResult {...result} />
      <BuilderGuide ref={guideRef} {...guide} />
      <PieceEditor
        {...piece}
        onAddChange={() => guideRef.current?.show("changes")}
        onShow={result.onShow}
      />
    </m.aside>
  );
}
