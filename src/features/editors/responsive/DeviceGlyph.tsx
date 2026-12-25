import { cn } from "@/lib/cn";
import {
  type Device,
  type DeviceForm,
  deviceSize,
} from "@/lib/responsive-devices";

/** Side of the square the outline is drawn in, and the most it may fill. */
const VIEW = 48;
const FILL = 38;

const PHONES: readonly DeviceForm[] = ["notch", "island", "hole", "classic"];

/**
 * Renders a small outline of a device in its real proportions, with the one
 * detail that tells it apart: camera cut-out, home button, keyboard deck,
 * stand or watch strap. Use it wherever a device is picked or named.
 *
 * @remarks
 * Status: stable — Type: primitive
 *
 * State & behavior: stateless. Strokes in `currentColor`.
 *
 * Accessibility: decorative, `aria-hidden`; the caller names the device.
 *
 * CSS classes: `device-glyph`, `device-glyph__line`, `device-glyph__dot`
 * (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <DeviceGlyph device={findDevice("iphone-17", [])} />
 * ```
 */
export function DeviceGlyph({
  device,
  rotated = false,
  className,
}: {
  /** The device to draw. */
  device: Device;
  /**
   * Draw it turned a quarter.
   * @defaultValue `false`
   */
  rotated?: boolean;
  /** Mixed onto the `<svg>`. */
  className?: string;
}) {
  const { form } = device;
  const size = deviceSize(device, rotated);
  const scale =
    (FILL / Math.max(size.width, size.height)) * (form === "watch" ? 0.55 : 1);
  const w = size.width * scale;
  const h = size.height * scale;
  const x = (VIEW - w) / 2;
  const stands = form === "monitor" || form === "tv" || form === "laptop";
  const y = (VIEW - h) / 2 - (stands ? 3 : 0);
  const cx = VIEW / 2;
  const bottom = y + h;
  const phone = PHONES.includes(form);
  const upright = !rotated;

  return (
    <svg
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      aria-hidden
      className={cn("device-glyph", className)}
    >
      <rect
        className="device-glyph__line"
        x={x}
        y={y}
        width={w}
        height={h}
        rx={phone || form === "watch" ? 3.5 : 1.75}
      />
      {upright && form === "notch" ? (
        <path className="device-glyph__line" d={`M${cx - 3} ${y + 1.5}h6`} />
      ) : null}
      {upright && form === "island" ? (
        <path className="device-glyph__line" d={`M${cx - 1.5} ${y + 3}h3`} />
      ) : null}
      {upright && form === "hole" ? (
        <circle className="device-glyph__dot" cx={cx} cy={y + 3} r={0.9} />
      ) : null}
      {upright && (form === "classic" || form === "classic-tablet") ? (
        <>
          <path
            className="device-glyph__line"
            d={`M${x} ${y + 4}h${w}M${x} ${bottom - 5}h${w}`}
          />
          <circle
            className="device-glyph__dot"
            cx={cx}
            cy={bottom - 2.5}
            r={1}
          />
        </>
      ) : null}
      {form === "fold" ? (
        <path
          className="device-glyph__line device-glyph__line--faint"
          d={`M${cx} ${y + 1}v${h - 2}`}
        />
      ) : null}
      {form === "laptop" ? (
        <path
          className="device-glyph__line"
          d={`M${x - 3} ${bottom + 3}h${w + 6}`}
        />
      ) : null}
      {form === "monitor" ? (
        <path
          className="device-glyph__line"
          d={`M${cx} ${bottom}v5M${cx - 6} ${bottom + 5}h12`}
        />
      ) : null}
      {form === "tv" ? (
        <path
          className="device-glyph__line"
          d={`M${x + 7} ${bottom}l-2 3.5M${x + w - 7} ${bottom}l2 3.5`}
        />
      ) : null}
      {form === "watch" ? (
        <path
          className="device-glyph__line"
          d={`M${x + 3} ${y}v-6h${w - 6}v6M${x + 3} ${bottom}v6h${w - 6}v-6`}
        />
      ) : null}
      {form === "handheld" ? (
        <path
          className="device-glyph__line"
          d={`M${x} ${bottom - 10}h${w}M${cx - 4} ${bottom - 5}h8`}
        />
      ) : null}
      {form === "kiosk" ? (
        <path className="device-glyph__line" d={`M${x} ${bottom - 7}h${w}`} />
      ) : null}
    </svg>
  );
}
