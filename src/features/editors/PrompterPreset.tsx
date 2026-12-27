import "@/styles/prompter-preset.css";

import {
  IconAspectRatio,
  IconBrush,
  IconBulb,
  IconCheck,
  IconHandFinger,
  IconMoodSmile,
  IconMovie,
  IconPhoto,
  IconSelector,
  IconUserScan,
  IconYoga,
  type TablerIcon,
} from "@tabler/icons-react";
import * as React from "react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PrompterTooltip as ToolTip } from "@/features/editors/PrompterTooltip";
import { usePressOutside } from "@/features/editors/use-press-outside";
import { cn } from "@/lib/cn";
import {
  hasPrompt,
  pickedOptions,
  PRESET_KINDS,
  type PresetKind,
  PRESETS,
} from "@/lib/prompt-presets";

/** Each set's icon, on its node and in the toolbar's menu. */
export const PRESET_ICONS: Record<PresetKind, TablerIcon> = {
  identity: IconUserScan,
  position: IconYoga,
  expression: IconMoodSmile,
  hands: IconHandFinger,
  lighting: IconBulb,
  camera: IconMovie,
  style: IconBrush,
  aspect: IconAspectRatio,
};

/** The longer side of the frame drawn beside an aspect ratio, px. */
const FRAME_SIZE = 20;

/** Canvas pixels of the picture on the node: sharp when zoomed in a bit. */
const PICTURE_PIXELS = { width: 640, height: 480 };
/** And of one in the dropdown. */
const THUMB_PIXELS = { width: 160, height: 120 };

/**
 * Sets shown as a simple 3D object, and which of their options one cannot
 * tell (it stands in for the nearest one): these have no picture of their
 * own in the dropdown.
 */
const DRAWN: Partial<Record<PresetKind, ReadonlySet<string>>> = {
  position: new Set([
    "power-stance",
    "arms-crossed",
    "cross-legged",
    "fighting",
    "over-shoulder",
  ]),
  lighting: new Set(),
  camera: new Set(),
};

/** Whether a node of this set shows a picture once something is picked. */
export const showsPicture = (preset: PresetKind) => preset in DRAWN;

/** From this width there is room to open the options beside the node. */
const WIDE_SCREEN = "(min-width: 48rem)";

/**
 * The inside of a preset node: a dropdown of its set's options, a picture of
 * what the picked ones look like, and whether they are in the prompt. The
 * options' wording never shows here, only their names; it is read in the
 * prompt on the right.
 *
 * The picture is one simple 3D object that shows all picks together: a box
 * for character position (sitting + side profile + left third), a ball for
 * lighting, a cylinder for the camera; the other sets have none
 * ({@link DRAWN}). The options have small pictures of their own in the
 * dropdown, so each is seen before it is picked. The dropdown opens beside
 * the node where the screen is wide enough: the picture on the node changes
 * in view while options are toggled. Pictures never reach the prompt.
 *
 * Most sets take any number of options: the dropdown is searchable and
 * stays open while they are toggled, and the button names them in the order
 * picked (with styles, the first one leads the blend). A one-choice set
 * (identity, aspect ratio) is a short menu that says what each option means
 * and closes on a pick. Character position, expression and hands take one option
 * of each group (round marks): picking another replaces it.
 *
 * Test ids (`<testId>` from the caller): `<testId>-options-button`,
 * `<testId>-options-list`, `<testId>-<optionId>-item`,
 * `<testId>-status-message`, `<testId>-picture` (once something is
 * picked); not on a one-choice set: `<testId>-search-input`,
 * `<testId>-clear-button`.
 *
 * CSS: BEM block `prompter-preset` (`src/styles/prompter-preset.css`).
 * `nodrag` / `nopan` are React Flow's behaviour hooks.
 */
export function PrompterPreset({
  preset,
  picks,
  linked,
  open,
  onOpen,
  onToggle,
  onClear,
  testId,
}: {
  preset: PresetKind;
  /** Ids of the picked options, in the order picked. */
  picks: readonly string[];
  /** The node is on a chain, so its options are in the prompt. */
  linked: boolean;
  /** The dropdown is open. */
  open: boolean;
  onOpen: (open: boolean) => void;
  /** An option was pressed: picks it, or drops it again. */
  onToggle: (option: string) => void;
  onClear: () => void;
  testId: string;
}) {
  const { title, placeholder, groups, single, onePerGroup, note } =
    PRESETS[preset];
  // A one-choice set is a menu, which closes on an outside press by itself.
  const outside = usePressOutside(open && !single, onOpen);
  const picked = pickedOptions(preset, picks);
  const inPrompt = linked && hasPrompt(preset, picks);
  const names = picked.map((option) => option.name).join(", ");
  const untold = DRAWN[preset];

  const trigger = (
    <button
      type="button"
      className={cn(
        "prompter-preset__options",
        !picked.length && "prompter-preset__options--unset",
        "nodrag nopan",
      )}
      title={names || undefined}
      data-testid={`${testId}-options-button`}
    >
      <span className="prompter-preset__names">{names || placeholder}</span>
      {picked.length > 1 ? (
        <span className="prompter-preset__count">{picked.length}</span>
      ) : null}
      <IconSelector aria-hidden className="prompter-preset__icon" />
    </button>
  );

  const oneChoice = single ? (
    <DropdownMenu open={open} onOpenChange={onOpen}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        collisionPadding={8}
        className="prompter-preset__menu"
        aria-label={`${title} options`}
        data-testid={`${testId}-options-list`}
        // Keys and clicks in here are not meant for the board.
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuRadioGroup
          value={picked[0]?.id ?? ""}
          onValueChange={onToggle}
        >
          {groups.map((group, index) => (
            <React.Fragment key={group.heading ?? index}>
              {group.heading ? (
                <DropdownMenuLabel>{group.heading}</DropdownMenuLabel>
              ) : null}
              {group.options.map((option) => (
                <DropdownMenuRadioItem
                  key={option.id}
                  value={option.id}
                  className="prompter-preset__choice"
                  data-testid={`${testId}-${option.id}-item`}
                >
                  <span className="prompter-preset__choice-text">
                    <span className="prompter-preset__choice-name">
                      {option.name}
                    </span>
                    {option.hint ? (
                      <span className="prompter-preset__choice-hint">
                        {option.hint}
                      </span>
                    ) : null}
                  </span>
                  {option.ratio ? (
                    <span aria-hidden className="prompter-preset__frame-box">
                      <span
                        className="prompter-preset__frame"
                        style={{
                          width: FRAME_SIZE * Math.min(1, option.ratio),
                          height: FRAME_SIZE / Math.max(1, option.ratio),
                        }}
                      />
                    </span>
                  ) : null}
                </DropdownMenuRadioItem>
              ))}
            </React.Fragment>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null;

  return (
    <div className="prompter-preset">
      {oneChoice ?? (
        <Popover open={open} onOpenChange={onOpen}>
          <PopoverTrigger asChild {...outside.trigger}>
            {trigger}
          </PopoverTrigger>
          <PopoverContent
            {...outside.content}
            side={window.matchMedia(WIDE_SCREEN).matches ? "right" : "bottom"}
            sideOffset={16}
            align="start"
            className="prompter-preset__picker"
            aria-label={`${title} options`}
            // The board pans and zooms under it: follow the node.
            updatePositionStrategy="always"
            // React hands events of a portal to the node it came from; keys
            // and clicks in here are not meant for the board.
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <Command className="prompter-preset__command">
              <CommandInput
                placeholder="Search options…"
                data-testid={`${testId}-search-input`}
              />
              <p className="prompter-preset__tip">
                {onePerGroup
                  ? "Pick one from each group. They work together."
                  : "Pick as many as you like. They work together."}
              </p>
              <CommandList
                className="prompter-preset__list"
                aria-multiselectable
                data-testid={`${testId}-options-list`}
              >
                <CommandEmpty className="prompter-preset__none">
                  No option matches.
                </CommandEmpty>
                {groups.map((group, index) => (
                  <CommandGroup
                    key={group.heading ?? index}
                    className="prompter-preset__group"
                    heading={group.heading}
                  >
                    {group.options.map((option) => {
                      const chosen = picked.includes(option);
                      return (
                        <CommandItem
                          key={option.id}
                          value={option.name}
                          className="prompter-preset__option"
                          aria-checked={chosen}
                          data-testid={`${testId}-${option.id}-item`}
                          onSelect={() => onToggle(option.id)}
                        >
                          <span
                            aria-hidden
                            className={cn(
                              "prompter-preset__box",
                              onePerGroup && "prompter-preset__box--exclusive",
                              chosen && "prompter-preset__box--checked",
                            )}
                          >
                            {chosen ? (
                              <IconCheck className="prompter-preset__check" />
                            ) : null}
                          </span>
                          <span className="prompter-preset__option-name">
                            {option.name}
                          </span>
                          {untold && !untold.has(option.id) ? (
                            <span
                              aria-hidden
                              className="prompter-preset__thumb"
                            >
                              <ScenePicture
                                preset={preset}
                                picks={[option.id]}
                                thumb
                              />
                            </span>
                          ) : null}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}

      {untold && picked.length ? (
        <div
          className="prompter-preset__picture"
          data-testid={`${testId}-picture`}
        >
          <ScenePicture
            preset={preset}
            picks={picked.map((option) => option.id)}
            label={`Preview: ${names}`}
          />
        </div>
      ) : null}

      {note ? <p className="prompter-preset__note">{note}</p> : null}

      <footer className="prompter-preset__foot">
        <span
          className={cn(
            "prompter-preset__status",
            inPrompt && "prompter-preset__status--linked",
          )}
          data-testid={`${testId}-status-message`}
        >
          {inPrompt
            ? "In the prompt"
            : linked
              ? "Connected"
              : "Connect to a node to add it"}
        </span>
        {picked.length && !single ? (
          <button
            type="button"
            className="prompter-preset__clear nodrag nopan"
            data-testid={`${testId}-clear-button`}
            onClick={onClear}
          >
            Clear
          </button>
        ) : null}
      </footer>
    </div>
  );
}

/**
 * One 3D picture (`@/lib/preset-scene`), drawn again when the picks change.
 * three.js loads with the first one. Without WebGL it says so on the node
 * and leaves a thumbnail empty.
 */
function ScenePicture({
  preset,
  picks,
  label,
  thumb = false,
}: {
  preset: PresetKind;
  picks: readonly string[];
  /** Read out for the picture; thumbnails stand beside their name. */
  label?: string;
  thumb?: boolean;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [state, setState] = React.useState<"loading" | "drawn" | "failed">(
    "loading",
  );
  // The array is new on every render, the picks in it seldom.
  const key = picks.join(" ");

  React.useEffect(() => {
    let live = true;
    let cancel: (() => void) | undefined;
    const done = (drawn: boolean) => {
      if (live) setState(drawn ? "drawn" : "failed");
    };
    import("@/lib/preset-scene/renderer").then(
      ({ queueScene }) => {
        const canvas = canvasRef.current;
        if (!live || !canvas) return;
        cancel = queueScene(canvas, preset, key.split(" "), thumb, done);
      },
      () => done(false),
    );
    return () => {
      live = false;
      cancel?.();
    };
  }, [preset, key, thumb]);

  const size = thumb ? THUMB_PIXELS : PICTURE_PIXELS;
  return (
    <>
      <canvas
        ref={canvasRef}
        width={size.width}
        height={size.height}
        role={label ? "img" : undefined}
        aria-label={label}
        className={cn(
          "prompter-preset__scene",
          state === "drawn" && "prompter-preset__scene--drawn",
        )}
      />
      {state === "failed" && !thumb ? (
        <p className="prompter-preset__trouble">
          No preview: 3D graphics (WebGL) did not start in this browser.
        </p>
      ) : null}
    </>
  );
}

/**
 * Toolbar button that adds a preset node: its menu names the sets.
 *
 * Test ids: `prompter-pane-new-preset-button`,
 * `prompter-pane-new-<set>-item` (the ids in `PRESET_KINDS`).
 *
 * CSS: `prompter-toolbar` (`src/styles/prompter-pane.css`).
 */
export function PresetMenu({ onAdd }: { onAdd: (preset: PresetKind) => void }) {
  return (
    <DropdownMenu>
      <ToolTip label="New image node: identity, character, style…">
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="prompter-toolbar__add"
            aria-label="New image node: identity, character, lighting, camera, style or aspect ratio"
            data-testid="prompter-pane-new-preset-button"
          >
            <IconPhoto aria-hidden className="prompter-toolbar__icon" />
          </button>
        </DropdownMenuTrigger>
      </ToolTip>
      <DropdownMenuContent
        side="top"
        align="center"
        sideOffset={8}
        // The board's own keys (N, P…) stay quiet while the menu is open.
        onKeyDown={(e) => e.stopPropagation()}
      >
        {PRESET_KINDS.map((preset) => {
          const Icon = PRESET_ICONS[preset];
          return (
            <DropdownMenuItem
              key={preset}
              data-testid={`prompter-pane-new-${preset}-item`}
              onSelect={() => onAdd(preset)}
            >
              <Icon aria-hidden />
              {PRESETS[preset].title}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
