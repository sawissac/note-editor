import "@/styles/mic-button.css";

import {
  IconChevronDown,
  IconLoader2,
  IconMicrophone,
  IconSparkles,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import {
  DICTATION_MODES,
  type DictationMode,
  setDictationMode,
  useDictationMode,
} from "@/lib/dictation-mode";
import { enter, exit, glide, pop, quick } from "@/lib/motion";

/** Where a dictation is, as the microphone shows it. */
export type MicState = "idle" | "recording" | "working";

const MODE_ICONS: Record<DictationMode, typeof IconMicrophone> = {
  normal: IconMicrophone,
  enhanced: IconSparkles,
};

/** Icons swapping in place: a small spring, opacity without overshoot. */
const swapIn = { ...pop, opacity: quick };

/**
 * The microphone and its dictation-mode menu as one split pill: the left
 * half dictates, the chevron on the right picks Normal (Whisper only, on
 * the device) or Enhanced (Whisper, then the AI rewrites it).
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: stateless about the dictation itself; the caller owns
 * it and says where it is through `state`, and hears presses through the
 * callbacks. The mode is shared by every microphone (`@/lib/dictation-mode`)
 * unless `mode` / `onModeChange` control it. While recording the microphone
 * pulses; while the words are worked on it spins; in both the chevron folds
 * away. A small sparkle on the microphone marks Enhanced.
 *
 * Accessibility: a labelled group of two buttons. The microphone's name and
 * tooltip say what a press does now and which mode is on; `aria-pressed`
 * while dictating. ArrowDown on the microphone opens the mode menu; Escape
 * on it cancels a running dictation. The menu is a radio group.
 *
 * Test ids: `<testId>-button` (microphone), `<testId>-mode-button`
 * (chevron), `<testId>-mode-normal-item`, `<testId>-mode-enhanced-item`.
 *
 * CSS block: `mic-button` (`src/styles/mic-button.css`).
 *
 * @example
 * ```tsx
 * <MicButton
 *   testId="chat-pane-voice"
 *   state={voice.status === "recording" ? "recording" : voice.status ? "working" : "idle"}
 *   label="Dictate a message in English"
 *   onPress={toggle}
 *   onCancel={cancel}
 * />
 * ```
 */
export function MicButton({
  testId,
  state = "idle",
  label = "Dictate in English",
  needsModel = false,
  disabled = false,
  mode: controlledMode,
  menuSide = "bottom",
  menuAlign = "end",
  onPress,
  onCancel,
  onModeChange,
}: {
  /** Prefix for the test ids, e.g. `chat-pane-voice`. */
  testId: string;
  /** Idle, recording (a press stops) or working (a press cancels). */
  state?: MicState;
  /** What an idle press does, for the name and tooltip. */
  label?: string;
  /** The voice model isn't loaded: an idle press downloads it. */
  needsModel?: boolean;
  /** E.g. while a reply streams. */
  disabled?: boolean;
  /** The mode shown; leave out to use the shared one. */
  mode?: DictationMode;
  /** Which side of the chevron the mode menu opens on. Default bottom. */
  menuSide?: "top" | "right" | "bottom" | "left";
  /** How the mode menu lines up with the chevron. Default end. */
  menuAlign?: "start" | "center" | "end";
  /** Fires on a press of the microphone, whatever the state. */
  onPress: () => void;
  /** Fires on Escape while recording or working. */
  onCancel?: () => void;
  /**
   * Fires when a mode is picked. The shared mode is updated first unless
   * `mode` is controlled.
   */
  onModeChange?: (mode: DictationMode) => void;
}) {
  const sharedMode = useDictationMode();
  const mode = controlledMode ?? sharedMode;
  const [menuOpen, setMenuOpen] = React.useState(false);
  const micRef = React.useRef<HTMLButtonElement>(null);
  const modeInfo = DICTATION_MODES.find((option) => option.value === mode);
  const modeLabel = modeInfo?.label ?? mode;
  const idle = state === "idle";

  const name =
    state === "recording"
      ? "Stop dictating and transcribe"
      : state === "working"
        ? "Cancel dictation"
        : needsModel
          ? "Download the speech-to-text model (~249 MB, once) to dictate"
          : `${label} (${modeLabel})`;
  const tooltip =
    state === "recording"
      ? "Stop dictating (Esc to cancel)"
      : state === "working"
        ? "Working on it… click to cancel (Esc)"
        : needsModel
          ? name
          : `${label} · ${modeLabel} · ↓ for modes`;

  const pickMode = (value: string) => {
    const next = value as DictationMode;
    if (controlledMode === undefined) setDictationMode(next);
    onModeChange?.(next);
  };

  return (
    <m.div
      role="group"
      aria-label="Dictation"
      className={cn(
        "mic-button",
        state === "recording" && "mic-button--recording",
        state === "working" && "mic-button--working",
        menuOpen && "mic-button--open",
      )}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1, transition: swapIn }}
      exit={{ opacity: 0, scale: 0.85, transition: exit }}
    >
      <Button
        ref={micRef}
        type="button"
        variant="ghost"
        size="icon-sm"
        className="mic-button__mic"
        aria-label={name}
        aria-pressed={idle ? undefined : true}
        aria-keyshortcuts={idle ? "ArrowDown" : "Escape"}
        title={tooltip}
        data-testid={`${testId}-button`}
        disabled={disabled}
        onClick={onPress}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !idle && onCancel) {
            event.preventDefault();
            event.stopPropagation();
            onCancel();
          } else if (event.key === "ArrowDown" && idle) {
            event.preventDefault();
            setMenuOpen(true);
          }
        }}
      >
        <AnimatePresence initial={false}>
          {state === "recording" ? (
            <m.span
              key="pulse"
              aria-hidden
              className="mic-button__pulse"
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0.55, 0],
                scale: [1, 1.6],
                transition: {
                  duration: 1.3,
                  repeat: Infinity,
                  ease: "easeOut",
                },
              }}
              exit={{ opacity: 0, transition: exit }}
            />
          ) : null}
        </AnimatePresence>
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span
            key={state === "working" ? "working" : "mic"}
            aria-hidden
            className="mic-button__icon"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1, transition: swapIn }}
            exit={{ opacity: 0, scale: 0.5, transition: exit }}
          >
            {state === "working" ? (
              <IconLoader2 className="pane-icon mic-button__spinner" />
            ) : (
              <IconMicrophone className="pane-icon" />
            )}
          </m.span>
        </AnimatePresence>
        <AnimatePresence initial={false}>
          {mode === "enhanced" && idle ? (
            <m.span
              key="badge"
              aria-hidden
              className="mic-button__badge"
              initial={{ opacity: 0, scale: 0, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0, transition: swapIn }}
              exit={{ opacity: 0, scale: 0, transition: exit }}
            >
              <IconSparkles className="mic-button__badge-icon" />
            </m.span>
          ) : null}
        </AnimatePresence>
      </Button>

      <AnimatePresence initial={false}>
        {idle ? (
          <m.span
            key="mode"
            className="mic-button__mode"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "auto", opacity: 1, transition: enter }}
            exit={{ width: 0, opacity: 0, transition: exit }}
          >
            <span aria-hidden className="mic-button__divider" />
            <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="mic-button__chevron"
                  aria-label={`Dictation mode: ${modeLabel}`}
                  title={`Dictation mode: ${modeLabel}`}
                  data-testid={`${testId}-mode-button`}
                  disabled={disabled}
                >
                  <m.span
                    aria-hidden
                    className="mic-button__chevron-icon"
                    animate={{ rotate: menuOpen ? 180 : 0 }}
                    transition={glide}
                  >
                    <IconChevronDown className="mic-button__chevron-svg" />
                  </m.span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side={menuSide}
                align={menuAlign}
                className="mic-button__menu"
                onCloseAutoFocus={(event) => {
                  // Back to the microphone, the control most likely next.
                  event.preventDefault();
                  micRef.current?.focus();
                }}
              >
                <DropdownMenuLabel>Dictation mode</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={mode} onValueChange={pickMode}>
                  {DICTATION_MODES.map((option) => {
                    const Icon = MODE_ICONS[option.value];
                    return (
                      <DropdownMenuRadioItem
                        key={option.value}
                        value={option.value}
                        className="mic-button__item"
                        data-testid={`${testId}-mode-${option.value}-item`}
                      >
                        <Icon aria-hidden className="mic-button__item-icon" />
                        <span className="mic-button__item-text">
                          <span className="mic-button__item-name">
                            {option.label}
                          </span>
                          <span className="mic-button__item-hint">
                            {option.hint}
                          </span>
                        </span>
                      </DropdownMenuRadioItem>
                    );
                  })}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </m.span>
        ) : null}
      </AnimatePresence>
    </m.div>
  );
}
