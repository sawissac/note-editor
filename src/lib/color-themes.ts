/**
 * The app's one color theme — the values behind the `--app-*` token
 * vocabulary.
 *
 * Dark slate, built on the palette #010910 · #92A0B6 · #1F3C2E · #020101:
 * surfaces are deep blue-greys (#0C0F12 → #1B2028), slate blue #92A0B6 is
 * the interaction accent, forest green #396F55 carries selection /
 * secondary accent, and near-white #F4F5F6 is high-contrast text. Status
 * colours and per-file-type colours (see `file-icons.tsx`) sit beside it.
 *
 * `src/styles/compacto/tokens.css` mirrors these values in `:root`, so the
 * first painted frame already matches what {@link applyAppTheme} writes.
 *
 * A `.theme` file (`theme-doc.ts`) can replace this palette at runtime via
 * {@link setActiveTheme}; the choice persists in localStorage.
 */

/** A complete palette: surfaces, lines, accent, text, code surfaces, status. */
export interface ColorTheme {
  /** False only for a dark palette; drives `.dark` and Monaco's base theme. */
  isLight: boolean;
  /** Page background (the deepest surface). */
  bg: string;
  /** Card / popover surface — one step up from `bg`. */
  bgPanel: string;
  /** Sidebar / secondary / muted surface — a third distinct tone. */
  bgSidebar: string;
  /** Subtle hover wash (translucent — composites over whatever's beneath). */
  bgHover: string;
  /** Selected/active row wash (translucent). */
  bgSelected: string;
  /** Hairline border. */
  border: string;
  /** Slightly stronger border (inputs, dividers that need more presence). */
  borderMid: string;
  /** Accent-tinted border (focus rings, active outlines). */
  borderAccent: string;
  /** The interaction accent. */
  accent: string;
  /** Softer accent for secondary accent text/icons. */
  accentDim: string;
  /** Faint accent wash. */
  accentFaint: string;
  /** Default body text. */
  text: string;
  /** High-contrast text (headings, emphasis). */
  textBright: string;
  /** De-emphasized text (captions, placeholders). */
  textDim: string;
  /** Code-surface background (editor / highlighted code blocks). */
  editorBg: string;
  /** Code gutter background (line numbers). */
  gutterBg: string;
  success: string;
  warn: string;
  error: string;
}

export const APP_THEME: ColorTheme = {
  isLight: false,
  bg: "#12161c",
  bgPanel: "#1b2028",
  bgSidebar: "#0c0f12",
  bgHover: "rgba(146, 160, 182, 0.1)",
  bgSelected: "rgba(57, 111, 85, 0.28)",
  border: "rgba(244, 245, 246, 0.12)",
  borderMid: "rgba(244, 245, 246, 0.22)",
  borderAccent: "rgba(57, 111, 85, 0.55)",
  accent: "#92a0b6",
  accentDim: "#396f55",
  accentFaint: "rgba(57, 111, 85, 0.18)",
  text: "#d1d5db",
  textBright: "#f4f5f6",
  textDim: "#929baa",
  editorBg: "#1b2028",
  gutterBg: "#12161c",
  success: "#379069",
  warn: "#b7791f",
  error: "#d55648",
};

/**
 * Maps a palette onto the `--app-*` custom properties `theme.css` exposes as
 * Tailwind utilities (`bg-app-panel`, `text-app-dim`, …).
 */
export function appThemeCssVars(t: ColorTheme): Record<string, string> {
  return {
    "--app-bg": t.bg,
    "--app-panel": t.bgPanel,
    "--app-sidebar": t.bgSidebar,
    "--app-hover": t.bgHover,
    "--app-selected": t.bgSelected,
    "--app-border": t.border,
    "--app-border-mid": t.borderMid,
    "--app-border-accent": t.borderAccent,
    "--app-accent": t.accent,
    "--app-accent-dim": t.accentDim,
    "--app-accent-faint": t.accentFaint,
    "--app-text": t.text,
    "--app-bright": t.textBright,
    "--app-dim": t.textDim,
    "--app-editor": t.editorBg,
    "--app-gutter": t.gutterBg,
    "--app-success": t.success,
    "--app-warn": t.warn,
    "--app-error": t.error,
    "--app-on-solid": t.isLight ? "#ffffff" : t.bg,
  };
}

/** The `ColorTheme` keys, in the order a theme editor lists them. */
export const THEME_KEYS = [
  "bg",
  "bgPanel",
  "bgSidebar",
  "bgHover",
  "bgSelected",
  "border",
  "borderMid",
  "borderAccent",
  "accent",
  "accentDim",
  "accentFaint",
  "text",
  "textBright",
  "textDim",
  "editorBg",
  "gutterBg",
  "success",
  "warn",
  "error",
] as const satisfies ReadonlyArray<Exclude<keyof ColorTheme, "isLight">>;

export type ThemeColorKey = (typeof THEME_KEYS)[number];

/* ── Active theme ──────────────────────────────────────────────────────
 * A `.theme` file can replace APP_THEME for the whole app ("Apply to app").
 * The choice lives in localStorage — read synchronously at boot so the
 * first frame is already themed — and is part of workspace backups. */

const ACTIVE_KEY = "bento:app-theme";

/** What "Apply to app" stores: the palette and the `.theme` file it came from. */
export type ActiveThemeRecord = { sourceId: string | null; theme: ColorTheme };

let active: ActiveThemeRecord = readActive();
/** Cleared by {@link keepActiveThemeInSession}. */
let persistActive = true;
const listeners = new Set<() => void>();

function readActive(): ActiveThemeRecord {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    if (!raw) return { sourceId: null, theme: APP_THEME };
    const parsed = JSON.parse(raw) as Partial<ActiveThemeRecord>;
    const theme = coerceTheme(parsed.theme);
    if (!theme) return { sourceId: null, theme: APP_THEME };
    return {
      sourceId: typeof parsed.sourceId === "string" ? parsed.sourceId : null,
      theme,
    };
  } catch {
    return { sourceId: null, theme: APP_THEME };
  }
}

/**
 * A full `ColorTheme` from untrusted JSON: every colour a string, `isLight`
 * a boolean. Missing keys fall back to APP_THEME; null if not an object.
 */
export function coerceTheme(raw: unknown): ColorTheme | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const theme: ColorTheme = { ...APP_THEME };
  if (typeof obj.isLight === "boolean") theme.isLight = obj.isLight;
  for (const key of THEME_KEYS) {
    const value = obj[key];
    if (typeof value === "string" && value.trim()) theme[key] = value.trim();
  }
  return theme;
}

/** The palette the app is painted with right now. */
export function getActiveTheme() {
  return active.theme;
}

/** Id of the `.theme` file applied to the app, or null for the built-in one. */
export function getActiveThemeSource() {
  return active.sourceId;
}

/** Calls `listener` whenever the app's palette changes. Returns unsubscribe. */
export function subscribeActiveTheme(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Paints the app with `theme` (from the `.theme` file `sourceId`) and keeps
 * it across reloads. `null` goes back to the built-in APP_THEME.
 */
export function setActiveTheme(theme: ColorTheme | null, sourceId?: string) {
  active = theme
    ? { sourceId: sourceId ?? null, theme }
    : { sourceId: null, theme: APP_THEME };
  // Session only after keepActiveThemeInSession.
  if (persistActive) {
    try {
      if (theme) localStorage.setItem(ACTIVE_KEY, JSON.stringify(active));
      else localStorage.removeItem(ACTIVE_KEY);
    } catch {
      // Private mode / quota: still applies for this session.
    }
  }
  paint(active.theme);
  listeners.forEach((listener) => listener());
}

/**
 * From now on {@link setActiveTheme} paints without storing the choice: it
 * lasts until reload. For the welcome page, whose live preview runs the
 * `.theme` editor ("Apply to app") on a sample file.
 */
export function keepActiveThemeInSession() {
  persistActive = false;
}

function paint(theme: ColorTheme) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(appThemeCssVars(theme))) {
    root.style.setProperty(name, value);
  }
  root.style.colorScheme = theme.isLight ? "light" : "dark";
  root.classList.toggle("dark", !theme.isLight);
}

/**
 * Writes the active theme (a `.theme` applied earlier, else APP_THEME) onto
 * the document root. Call once at boot.
 */
export function applyAppTheme() {
  paint(active.theme);
}
