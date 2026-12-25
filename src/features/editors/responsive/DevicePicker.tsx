import {
  IconChevronDown,
  IconFilterOff,
  IconPlus,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { Search } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { LikeIcon } from "@/components/craft/like-icon";
import { NumberPop } from "@/components/craft/number-pop";
import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap, TextSwap } from "@/components/craft/swap";
import { useShake } from "@/components/craft/use-shake";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { DeviceGlyph } from "@/features/editors/responsive/DeviceGlyph";
import { ToolTip } from "@/features/editors/responsive/ToolTip";
import { cn } from "@/lib/cn";
import {
  enter,
  exit,
  glide,
  pop,
  quick,
  slideIn,
  slideOut,
} from "@/lib/motion";
import {
  type CustomDevice,
  customToDevice,
  type Device,
  DEVICE_GROUPS,
  type DeviceFilter,
  deviceName,
  DEVICES,
  FILTER_OPTIONS,
  findDevice,
  matchesFilter,
  NEW_FROM_YEAR,
  NO_FILTER,
  SIZE_CLASSES,
} from "@/lib/responsive-devices";
import {
  MAX_SIDE,
  MIN_SIDE,
  newResponsiveId,
  type Screen,
} from "@/lib/responsive-doc";

/** Width of the panel; the stage beside it gives way in step. */
const PANEL_WIDTH = 376;
/** How long a card shows its tick after it was picked. */
const TICK_MS = 1100;

const FILTERS = [
  {
    key: "os",
    label: "OS",
    options: FILTER_OPTIONS.os.map((value) => ({ value, label: value })),
  },
  {
    key: "brand",
    label: "Brand",
    options: FILTER_OPTIONS.brand.map((value) => ({ value, label: value })),
  },
  {
    key: "year",
    label: "Year",
    options: FILTER_OPTIONS.year.map((value) => ({ value, label: value })),
  },
  {
    key: "size",
    label: "Screen",
    options: SIZE_CLASSES.map(({ id, label }) => ({ value: id, label })),
  },
] as const;

/** Radio value for "no filter"; Radix does not take an empty one. */
const ANY = "any";

/**
 * Renders the device list of a `.responsive` file, docked at the right of
 * the boards: which screens the board has, search and filters, every device
 * by kind, and the user's own sizes.
 *
 * @remarks
 * Status: stable — Type: section
 *
 * State & behavior: pressing a device adds it to the active board or, with a
 * screen chosen in "On this board", turns that screen into it. Stays open,
 * so several can be placed in a row. Starred devices lead the list. Owns the
 * search and the filters; everything else belongs to the caller. Slides in
 * and out by its width.
 *
 * Variants:
 * - adding — the dashed "+" coin is chosen.
 * - changing — a screen's coin is chosen.
 * - nothing found — a note and a button that clears the filters.
 *
 * Composition: render inside `AnimatePresence`.
 *
 * Accessibility: a labelled `<aside>`; Escape closes it. The search field
 * takes focus on open, except on touch screens.
 *
 * Test ids: `responsive-devices`, `responsive-devices-close-button`,
 * `responsive-devices-add-button`, `responsive-devices-screen-<id>-button`,
 * `responsive-devices-search-input`,
 * `responsive-devices-<os|brand|year|size>-trigger`,
 * `responsive-devices-clear-button`, `responsive-devices-empty-message`,
 * and those of {@link DeviceCard} and {@link CustomSizeForm}.
 *
 * CSS classes: `device-picker`, `device-card`, `size-form`
 * (`src/styles/responsive-pane.css`).
 *
 * @see {@link SiteBoard}
 */
export function DevicePicker({
  screens,
  custom,
  favorites,
  target,
  onTarget,
  onPick,
  onFavorite,
  onCustom,
  onClose,
}: {
  /** The active board's screens. */
  screens: readonly Screen[];
  /** The file's own device sizes. */
  custom: readonly CustomDevice[];
  /** Ids of starred devices. */
  favorites: readonly string[];
  /** The screen a picked device replaces; null adds a new one. */
  target: string | null;
  /**
   * Fires when a coin in "On this board" is pressed.
   * @param screenId - the screen to change; null to add
   */
  onTarget: (screenId: string | null) => void;
  /**
   * Fires when a device is pressed.
   * @param deviceId - the device
   */
  onPick: (deviceId: string) => void;
  /**
   * Fires on a device's star.
   * @param deviceId - the device
   */
  onFavorite: (deviceId: string) => void;
  /**
   * Fires when a size of the user's is made or deleted.
   * @param custom - the new list
   */
  onCustom: (custom: CustomDevice[]) => void;
  /** Fires on the close button and on Escape. */
  onClose: () => void;
}) {
  const [filter, setFilter] = React.useState<DeviceFilter>(NO_FILTER);
  const [ticked, setTicked] = React.useState<string | null>(null);
  const ringId = React.useId();
  const searchRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      searchRef.current?.focus({ preventScroll: true });
    }
  }, []);
  React.useEffect(() => {
    if (!ticked) return;
    const timer = setTimeout(() => setTicked(null), TICK_MS);
    return () => clearTimeout(timer);
  }, [ticked]);

  const own = custom.map(customToDevice);
  const starred = favorites
    .map((id) => [...DEVICES, ...own].find((device) => device.id === id))
    .filter((device) => device !== undefined);
  const groups = [
    { id: "favorites", label: "Favourites", devices: starred },
    ...DEVICE_GROUPS.map(({ id, label }) => ({
      id,
      label,
      devices: DEVICES.filter((device) => device.group === id),
    })),
    { id: "custom", label: "Your sizes", devices: own },
  ].map((group) => ({
    ...group,
    devices: group.devices.filter((device) => matchesFilter(device, filter)),
  }));
  const found = groups.some((group) => group.devices.length);
  const filtered = Object.values(filter).some(Boolean);
  const targeted = screens.find((screen) => screen.id === target);

  return (
    <m.aside
      className="device-picker"
      aria-label="Devices"
      data-testid="responsive-devices"
      initial={{ width: 0, opacity: 0 }}
      animate={{ width: PANEL_WIDTH, opacity: 1, transition: slideIn }}
      exit={{ width: 0, opacity: 0, transition: slideOut }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="device-picker__panel" style={{ width: PANEL_WIDTH }}>
        <header className="device-picker__head">
          <h2 className="device-picker__title">
            <TextSwap>
              {targeted
                ? `Change ${findDevice(targeted.device, custom).name}`
                : "Add a screen"}
            </TextSwap>
          </h2>
          <ToolTip label="Close" keys="Esc" side="bottom">
            <button
              type="button"
              className="responsive-tools__button"
              aria-label="Close devices"
              data-testid="responsive-devices-close-button"
              onClick={onClose}
            >
              <IconX aria-hidden className="responsive-tools__icon" />
            </button>
          </ToolTip>
        </header>

        <div className="device-picker__board">
          <h3 className="device-picker__label">On this board</h3>
          <ul className="device-picker__coins">
            <AnimatePresence initial={false} mode="popLayout">
              {screens.map((screen) => {
                const device = findDevice(screen.device, custom);
                const label = `${deviceName(device)}, ${screen.width} × ${screen.height}`;
                return (
                  <m.li
                    key={screen.id}
                    layout="position"
                    className="device-picker__coin-item"
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.4, transition: exit }}
                    transition={{ ...pop, opacity: quick, layout: glide }}
                  >
                    <ToolTip label={label}>
                      <button
                        type="button"
                        className="device-picker__coin"
                        aria-label={`Change ${label}`}
                        aria-pressed={screen.id === target}
                        data-testid={`responsive-devices-screen-${screen.id}-button`}
                        onClick={() =>
                          onTarget(screen.id === target ? null : screen.id)
                        }
                      >
                        <DeviceGlyph
                          device={device}
                          rotated={screen.rotated}
                          className="device-picker__coin-glyph"
                        />
                        {screen.id === target ? (
                          <Ring layoutId={ringId} />
                        ) : null}
                      </button>
                    </ToolTip>
                  </m.li>
                );
              })}
              <m.li
                key="add"
                layout="position"
                transition={glide}
                className="device-picker__coin-item"
              >
                <ToolTip label="Add a screen">
                  <button
                    type="button"
                    className="device-picker__coin device-picker__coin--new"
                    aria-label="Add a screen"
                    aria-pressed={!targeted}
                    data-testid="responsive-devices-add-button"
                    onClick={() => onTarget(null)}
                  >
                    <IconPlus
                      aria-hidden
                      className="device-picker__coin-plus"
                    />
                    {targeted ? null : <Ring layoutId={ringId} />}
                  </button>
                </ToolTip>
              </m.li>
            </AnimatePresence>
          </ul>
        </div>

        <div className="device-picker__filters">
          <Input
            ref={searchRef}
            icon={Search}
            value={filter.query}
            placeholder="Name, brand or 390x844"
            aria-label="Search devices"
            data-testid="responsive-devices-search-input"
            onChange={(e) => {
              const query = e.target.value;
              setFilter((now) => ({ ...now, query }));
            }}
          />
          <div className="device-picker__menus">
            {FILTERS.map(({ key, label, options }) => (
              <FilterMenu
                key={key}
                label={label}
                value={filter[key]}
                options={options}
                data-testid={`responsive-devices-${key}-trigger`}
                onChange={(value) =>
                  setFilter((now) => ({ ...now, [key]: value }))
                }
              />
            ))}
            <AnimatePresence initial={false}>
              {filtered ? (
                <m.span
                  key="clear"
                  className="responsive-tools__glyph"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { ...pop, opacity: quick },
                  }}
                  exit={{ opacity: 0, scale: 0.4, transition: exit }}
                >
                  <ToolTip label="Clear filters">
                    <button
                      type="button"
                      className="responsive-tools__button"
                      aria-label="Clear filters"
                      data-testid="responsive-devices-clear-button"
                      onClick={() => setFilter(NO_FILTER)}
                    >
                      <IconFilterOff
                        aria-hidden
                        className="responsive-tools__icon"
                      />
                    </button>
                  </ToolTip>
                </m.span>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        <div className="device-picker__list">
          {groups.map((group) =>
            group.devices.length ? (
              <section key={group.id} className="device-picker__group">
                <h3 className="device-picker__label">
                  {group.label}
                  <NumberPop
                    value={group.devices.length}
                    className="device-picker__count"
                  />
                </h3>
                <ul className="device-picker__grid">
                  <AnimatePresence initial={false} mode="popLayout">
                    {group.devices.map((device) => (
                      <DeviceCard
                        key={device.id}
                        device={device}
                        group={group.id}
                        starred={favorites.includes(device.id)}
                        ticked={ticked === `${group.id}/${device.id}`}
                        onPick={() => {
                          setTicked(`${group.id}/${device.id}`);
                          onPick(device.id);
                        }}
                        onStar={() => onFavorite(device.id)}
                        onDelete={
                          group.id === "custom"
                            ? () =>
                                onCustom(
                                  custom.filter(({ id }) => id !== device.id),
                                )
                            : undefined
                        }
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ) : null,
          )}
          {found ? null : (
            <m.div
              className="device-picker__none"
              data-testid="responsive-devices-empty-message"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
            >
              No device matches. Make your own size below, or{" "}
              <button
                type="button"
                className="device-picker__reset"
                data-testid="responsive-devices-reset-button"
                onClick={() => setFilter(NO_FILTER)}
              >
                show all devices
              </button>
              .
            </m.div>
          )}
          <CustomSizeForm
            onAdd={(size) =>
              onCustom([
                ...custom,
                { id: `custom-${newResponsiveId()}`, ...size },
              ])
            }
          />
        </div>
      </div>
    </m.aside>
  );
}

/** The mark round the chosen coin; slides from coin to coin. */
function Ring({ layoutId }: { layoutId: string }) {
  return (
    <m.span
      aria-hidden
      layoutId={layoutId}
      className="device-picker__ring"
      transition={glide}
    />
  );
}

/** One filter: a pill that opens a menu and then shows what was chosen. */
function FilterMenu({
  label,
  value,
  options,
  onChange,
  "data-testid": testId,
}: {
  /** What it filters by; shown while nothing is chosen. */
  label: string;
  /** The chosen option; null for none. */
  value: string | null;
  /** What can be chosen. */
  options: readonly { value: string; label: string }[];
  /**
   * Fires when an option is chosen.
   * @param value - the option; null for "Any"
   */
  onChange: (value: string | null) => void;
  /** Lands on the pill. */
  "data-testid": string;
}) {
  const chosen = options.find((option) => option.value === value);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "device-picker__filter",
            chosen && "device-picker__filter--on",
          )}
          aria-label={chosen ? `${label}: ${chosen.label}` : label}
          data-testid={testId}
        >
          <TextSwap>{chosen?.label ?? label}</TextSwap>
          <IconChevronDown aria-hidden className="device-picker__filter-icon" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="device-picker__menu">
        <DropdownMenuRadioGroup
          value={value ?? ANY}
          onValueChange={(next) => onChange(next === ANY ? null : next)}
        >
          <DropdownMenuRadioItem value={ANY}>Any</DropdownMenuRadioItem>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * One device of the list: outline, name, page size and a star. Its outline
 * turns into a drawn tick for a moment after it was picked.
 *
 * Test ids: `responsive-devices-<group>-<deviceId>-button`,
 * `…-star-button`, `…-delete-button`.
 */
function DeviceCard({
  device,
  group,
  starred,
  ticked,
  onPick,
  onStar,
  onDelete,
  ref,
}: {
  /** The device. */
  device: Device;
  /** Id of the group it is listed in, for the test ids. */
  group: string;
  /** Whether it is a favourite. */
  starred: boolean;
  /** Show the tick instead of the outline. */
  ticked: boolean;
  /** Fires when the card is pressed. */
  onPick: () => void;
  /** Fires on the star. */
  onStar: () => void;
  /** Deletes the size. Its button shows only when this is given. */
  onDelete?: () => void;
  /** Lands on the `<li>`; `AnimatePresence` measures it. */
  ref?: React.Ref<HTMLLIElement>;
}) {
  const name = deviceName(device);
  const testId = `responsive-devices-${group}-${device.id}`;
  return (
    <m.li
      ref={ref}
      className={cn("device-card", ticked && "device-card--ticked")}
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.85, transition: exit }}
      transition={{ ...pop, opacity: quick }}
    >
      <button
        type="button"
        className="device-card__main"
        data-testid={`${testId}-button`}
        onClick={onPick}
      >
        <IconSwap
          id={ticked ? "done" : "device"}
          className="device-card__glyph"
        >
          {ticked ? (
            <SuccessCheck className="device-card__check" />
          ) : (
            <DeviceGlyph device={device} className="device-card__outline" />
          )}
        </IconSwap>
        <span className="device-card__name">{device.name}</span>
        <span className="device-card__size">
          {device.note ? `${device.note} · ` : ""}
          {device.width} × {device.height}
        </span>
      </button>
      {device.year && device.year >= NEW_FROM_YEAR ? (
        <span className="device-card__badge">New</span>
      ) : null}
      {onDelete ? (
        <button
          type="button"
          className="device-card__delete"
          aria-label={`Delete ${name}`}
          data-testid={`${testId}-delete-button`}
          onClick={onDelete}
        >
          <IconTrash aria-hidden className="device-card__icon" />
        </button>
      ) : null}
      <button
        type="button"
        className={cn("device-card__star", starred && "device-card__star--on")}
        aria-label={`Favourite ${name}`}
        aria-pressed={starred}
        data-testid={`${testId}-star-button`}
        onClick={onStar}
      >
        <LikeIcon
          liked={starred}
          on={<IconStarFilled aria-hidden className="device-card__icon" />}
          off={<IconStar aria-hidden className="device-card__icon" />}
        />
      </button>
    </m.li>
  );
}

const inRange = (side: number) => side >= MIN_SIDE && side <= MAX_SIDE;

/**
 * The form that makes a size of the user's own. A side out of range shakes
 * the row and says what fits.
 *
 * Test ids: `responsive-devices-custom-name-input`, `…-width-input`,
 * `…-height-input`, `…-submit-button`, `…-error-message`.
 */
function CustomSizeForm({
  onAdd,
}: {
  /**
   * Fires with a valid size.
   * @param size - name and page size in CSS px
   */
  onAdd: (size: { name: string; width: number; height: number }) => void;
}) {
  const [name, setName] = React.useState("");
  const [width, setWidth] = React.useState("");
  const [height, setHeight] = React.useState("");
  const [error, setError] = React.useState(false);
  const [rowRef, shake] = useShake<HTMLDivElement>();
  const digits = (text: string) => text.replace(/\D/g, "").slice(0, 4);

  return (
    <form
      className="size-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const size = { width: Number(width), height: Number(height) };
        if (!inRange(size.width) || !inRange(size.height)) {
          setError(true);
          shake();
          return;
        }
        onAdd({
          name: name.trim() || `${size.width} × ${size.height}`,
          ...size,
        });
        setName("");
        setWidth("");
        setHeight("");
        setError(false);
      }}
    >
      <h3 className="device-picker__label">Make your own size</h3>
      <Input
        value={name}
        placeholder="Name (optional)"
        aria-label="Name of the size"
        maxLength={40}
        data-testid="responsive-devices-custom-name-input"
        onChange={(e) => setName(e.target.value)}
      />
      <div ref={rowRef} className="size-form__row">
        <Input
          value={width}
          inputMode="numeric"
          placeholder="Width"
          aria-label="Width in pixels"
          aria-invalid={error && !inRange(Number(width))}
          data-testid="responsive-devices-custom-width-input"
          onChange={(e) => setWidth(digits(e.target.value))}
        />
        <span aria-hidden className="size-form__times">
          ×
        </span>
        <Input
          value={height}
          inputMode="numeric"
          placeholder="Height"
          aria-label="Height in pixels"
          aria-invalid={error && !inRange(Number(height))}
          data-testid="responsive-devices-custom-height-input"
          onChange={(e) => setHeight(digits(e.target.value))}
        />
        <Button
          type="submit"
          variant="outline"
          data-testid="responsive-devices-custom-submit-button"
        >
          <IconPlus aria-hidden />
          Add
        </Button>
      </div>
      {error ? (
        <m.p
          role="alert"
          className="size-form__error"
          data-testid="responsive-devices-custom-error-message"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0, transition: quick }}
        >
          Each side takes {MIN_SIDE} to {MAX_SIDE} px.
        </m.p>
      ) : null}
    </form>
  );
}
