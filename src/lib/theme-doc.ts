/**
 * `.theme` files: a full app palette — every `--app-*` token — as JSON, plus
 * the source colours it was built from. "Apply to app" hands `theme` to
 * `setActiveTheme` (`color-themes.ts`), which repaints the whole app.
 *
 * Compatible with `.color` files: {@link themeFromPalette} turns any palette
 * into a complete, contrast-checked theme, and {@link parseTheme} opens a
 * `.color` document (or a bare colour list) as a theme built from it.
 */
import { colord, extend, type Colord } from "colord";
import a11yPlugin from "colord/plugins/a11y";
import mixPlugin from "colord/plugins/mix";
import namesPlugin from "colord/plugins/names";

import {
  APP_THEME,
  type ColorTheme,
  coerceTheme,
  getActiveTheme,
  THEME_KEYS,
  type ThemeColorKey,
} from "@/lib/color-themes";

extend([a11yPlugin, mixPlugin, namesPlugin]);

export type ThemeDoc = {
  version: 1;
  /** Display name. */
  name: string;
  theme: ColorTheme;
  /** Colours the theme was built from (a `.color` palette), `#rrggbb`. */
  palette: string[];
  /** Id of the `.color` file `palette` was read from, for "Sync". */
  paletteFrom: string | null;
};

/** Labels and groups for the editor, in `THEME_KEYS` order. */
export const TOKEN_INFO: Record<
  ThemeColorKey,
  { label: string; group: "Surfaces" | "Lines" | "Accent" | "Text" | "Code" | "Status" }
> = {
  bg: { label: "Background", group: "Surfaces" },
  bgPanel: { label: "Panel", group: "Surfaces" },
  bgSidebar: { label: "Sidebar", group: "Surfaces" },
  bgHover: { label: "Hover", group: "Surfaces" },
  bgSelected: { label: "Selected", group: "Surfaces" },
  border: { label: "Border", group: "Lines" },
  borderMid: { label: "Border strong", group: "Lines" },
  borderAccent: { label: "Border accent", group: "Lines" },
  accent: { label: "Accent", group: "Accent" },
  accentDim: { label: "Accent soft", group: "Accent" },
  accentFaint: { label: "Accent wash", group: "Accent" },
  text: { label: "Body", group: "Text" },
  textBright: { label: "Bright", group: "Text" },
  textDim: { label: "Dim", group: "Text" },
  editorBg: { label: "Editor", group: "Code" },
  gutterBg: { label: "Gutter", group: "Code" },
  success: { label: "Success", group: "Status" },
  warn: { label: "Warning", group: "Status" },
  error: { label: "Error", group: "Status" },
};

export const TOKEN_GROUPS = [
  "Surfaces",
  "Lines",
  "Accent",
  "Text",
  "Code",
  "Status",
] as const;

/** The palette behind the built-in theme. */
const APP_PALETTE = ["#040d12", "#183d3d", "#5c8374", "#93b1a6"];

/** A new `.theme` starts from whatever the app is painted with right now. */
export function defaultThemeDoc(): ThemeDoc {
  return {
    version: 1,
    name: "My theme",
    theme: { ...getActiveTheme() },
    palette: [...APP_PALETTE],
    paletteFrom: null,
  };
}

export function serializeTheme(doc: ThemeDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/**
 * A colour as the theme stores it: `#rrggbb` when opaque, `rgba(…)` when
 * translucent — the two forms every consumer (CSS, Monaco) reads. Null if
 * `value` is not a colour.
 */
export function normalizeColor(value: string): string | null {
  const c = colord(value.trim());
  if (!c.isValid()) return null;
  return c.alpha() >= 1 ? c.toHex().slice(0, 7) : c.toRgbString();
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function hexList(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const item of list) {
    const value =
      typeof item === "string"
        ? item
        : isObj(item) && typeof item.hex === "string"
          ? item.hex
          : null;
    const c = value ? colord(value) : null;
    if (c?.isValid()) out.push(c.alpha(1).toHex().slice(0, 7));
  }
  return out;
}

/**
 * Reads a `.theme` file. Also opens, as a theme built from their colours:
 * a `.color` document (`{ "colors": [...] }`) and a bare colour list.
 * Unknown or invalid tokens fall back to the built-in theme; an empty file
 * is a copy of the active theme.
 */
export function parseTheme(text: string): ThemeDoc {
  if (!text.trim()) return defaultThemeDoc();
  const raw: unknown = JSON.parse(text);
  if (Array.isArray(raw) || (isObj(raw) && !raw.theme && raw.colors)) {
    const palette = hexList(Array.isArray(raw) ? raw : raw.colors);
    if (!palette.length) throw new Error("The palette has no colours");
    return {
      version: 1,
      name: "From palette",
      theme: themeFromPalette(palette, suggestLight(palette)),
      palette,
      paletteFrom: null,
    };
  }
  if (!isObj(raw)) throw new Error("Expected a JSON object");
  // `{ theme: {...} }`, or a bare ColorTheme object.
  const source = isObj(raw.theme) ? raw.theme : raw;
  const theme = coerceTheme(source) ?? { ...APP_THEME };
  for (const key of THEME_KEYS) {
    theme[key] = normalizeColor(theme[key]) ?? APP_THEME[key];
  }
  return {
    version: 1,
    name: typeof raw.name === "string" ? raw.name : "Untitled theme",
    theme,
    palette: hexList(raw.palette),
    paletteFrom: typeof raw.paletteFrom === "string" ? raw.paletteFrom : null,
  };
}

/* ── Palette → theme ─────────────────────────────────────────────────── */

/** How colourful a colour reads: saturation, discounted near black / white. */
function colorfulness(c: Colord) {
  const { s, l } = c.toHsl();
  return s * (1 - Math.abs(l - 50) / 50);
}

/** Light UI when the palette's biggest colour is itself light. */
export function suggestLight(palette: readonly string[]) {
  const first = palette[0] ? colord(palette[0]) : null;
  return first?.isValid() ? first.isLight() : true;
}

/**
 * `c` with its lightness pushed (darker on light UIs, lighter on dark ones)
 * until it reaches `ratio` WCAG contrast against `bg`.
 */
function withContrast(c: Colord, bg: Colord, ratio: number, isLight: boolean) {
  let { h, s, l } = c.toHsl();
  let out = c;
  for (let i = 0; i < 40 && out.contrast(bg) < ratio; i++) {
    l = isLight ? Math.max(0, l - 2.5) : Math.min(100, l + 2.5);
    out = colord({ h, s, l });
    if (l === 0 || l === 100) break;
  }
  return out;
}

const alpha = (c: Colord, a: number) => c.alpha(a).toRgbString();
const hex = (c: Colord) => c.alpha(1).toHex().slice(0, 7);

/**
 * A complete app theme from a palette (biggest colour first, as `.color`
 * stores it): surfaces are pale (or deep) tints of the dominant hue, the
 * most colourful entry becomes the accent and the next one the soft accent,
 * pushed until they read on the background. Lines and washes are
 * translucent, like the built-in theme, so they sit on any surface.
 */
export function themeFromPalette(
  palette: readonly string[],
  isLight: boolean,
): ColorTheme {
  const colors = palette.map((p) => colord(p)).filter((c) => c.isValid());
  if (!colors.length) return { ...APP_THEME };

  const vivid = [...colors].sort((a, b) => colorfulness(b) - colorfulness(a));
  const tintSource = colorfulness(colors[0]) > 6 ? colors[0] : vivid[0];
  const { h, s } = tintSource.toHsl();
  const surface = (l: number, sat: number) =>
    colord({ h, s: Math.min(s, sat), l });

  const bg = isLight ? surface(95, 22) : surface(9, 22);
  const panel = isLight ? surface(99, 14) : surface(13, 20);
  const sidebar = isLight ? surface(91, 24) : surface(6, 24);
  const bright = isLight ? surface(7, 35) : surface(96, 10);
  const text = isLight ? surface(20, 25) : surface(84, 12);
  const dim = isLight ? surface(38, 18) : surface(62, 12);

  const accent = withContrast(vivid[0], bg, 4.5, isLight);
  const second = vivid.find((c) => hex(c) !== hex(vivid[0]));
  const accentDim = second
    ? withContrast(second, bg, 3, isLight)
    : accent.mix(bg, 0.35);

  const status = (c: string) => hex(withContrast(colord(c), bg, 4.5, isLight));

  return {
    isLight,
    bg: hex(bg),
    bgPanel: hex(panel),
    bgSidebar: hex(sidebar),
    bgHover: alpha(accent, isLight ? 0.06 : 0.1),
    bgSelected: alpha(accentDim, isLight ? 0.18 : 0.28),
    border: alpha(bright, isLight ? 0.12 : 0.12),
    borderMid: alpha(bright, isLight ? 0.22 : 0.22),
    borderAccent: alpha(accentDim, 0.55),
    accent: hex(accent),
    accentDim: hex(accentDim),
    accentFaint: alpha(accentDim, isLight ? 0.12 : 0.18),
    text: hex(text),
    textBright: hex(bright),
    textDim: hex(dim),
    editorBg: hex(panel),
    gutterBg: hex(bg),
    success: status(APP_THEME.success),
    warn: status(APP_THEME.warn),
    error: status(APP_THEME.error),
  };
}

/** WCAG contrast of body text and accent on the background, for the editor. */
export function themeContrast(t: ColorTheme) {
  const bg = colord(t.bg);
  return {
    text: colord(t.text).contrast(bg),
    accent: colord(t.accent).contrast(bg),
    dim: colord(t.textDim).contrast(bg),
  };
}
