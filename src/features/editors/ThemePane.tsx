import "@/styles/theme-pane.css";
import "@/styles/theme-preview.css";
import {
  IconAlertTriangle,
  IconCheck,
  IconCopy,
  IconMoon,
  IconPaint,
  IconRefresh,
  IconRestore,
  IconSun,
} from "@tabler/icons-react";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap, TextSwap } from "@/components/craft/swap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/cn";
import { paletteHexes, parseColor } from "@/lib/color-doc";
import {
  APP_THEME,
  appThemeCssVars,
  type ColorTheme,
  getActiveTheme,
  setActiveTheme,
  THEME_KEYS,
} from "@/lib/color-themes";
import { kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import {
  defaultThemeDoc,
  normalizeColor,
  parseTheme,
  serializeTheme,
  themeContrast,
  themeFromPalette,
  type ThemeDoc,
  TOKEN_GROUPS,
  TOKEN_INFO,
} from "@/lib/theme-doc";
import * as ui from "@/lib/ui-styles";
import { useActiveThemeSource } from "@/lib/use-active-theme";
import { saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { ColorField } from "@/features/editors/color-field";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { PaneSplit } from "@/features/editors/pane-split";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/**
 * `.theme` files: the app's own colours, editable. Every `--app-*` token is
 * listed with a picker; the left shows a miniature of the app painted with
 * them. "Apply to app" repaints the whole app (and keeps it across reloads);
 * while applied, every edit shows up live. A `.color` palette can build the
 * whole theme in one go, and its colours are offered beside every token.
 */
export default function ThemePane({ id, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const initial = React.useMemo(() => {
    try {
      return {
        doc: parseTheme(typeof content === "string" ? content : ""),
        error: null as string | null,
      };
    } catch (error) {
      return { doc: defaultThemeDoc(), error: (error as Error).message };
    }
    // Mounted per file — `content` only seeds state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [doc, setDoc] = React.useState(initial.doc);
  const [parseError, setParseError] = React.useState(initial.error);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const activeSource = useActiveThemeSource();
  const applied = activeSource === id;

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  const docRef = React.useRef(doc);
  docRef.current = doc;
  const appliedRef = React.useRef(applied);
  appliedRef.current = applied;
  useSaveHandler(registerSave, () => {
    if (!parseError) dispatch(saveContent(id, serializeTheme(docRef.current)));
  });

  const update = (fn: (d: ThemeDoc) => ThemeDoc) => {
    const next = fn(docRef.current);
    docRef.current = next;
    setDoc(next);
    setParseError(null);
    save(serializeTheme(next));
    // Applied: the app follows the file live.
    if (appliedRef.current) setActiveTheme(next.theme, id);
  };
  const setTheme = (patch: Partial<ColorTheme>) =>
    update((d) => ({ ...d, theme: { ...d.theme, ...patch } }));

  const colorFiles = useColorFiles();
  const sourceFile = colorFiles.find((f) => f.id === doc.paletteFrom);

  /** Reads `.color` file `nodeId` and rebuilds the theme from its palette. */
  const buildFrom = async (nodeId: string) => {
    setActionError(null);
    try {
      const text = await storage.getContent(nodeId);
      const palette = paletteHexes(
        parseColor(typeof text === "string" ? text : ""),
      );
      if (!palette.length) throw new Error("That palette has no colours.");
      update((d) => ({
        ...d,
        palette,
        paletteFrom: nodeId,
        theme: themeFromPalette(palette, d.theme.isLight),
      }));
    } catch (error) {
      setActionError((error as Error).message);
    }
  };

  const copyCss = async () => {
    const vars = Object.entries(appThemeCssVars(doc.theme))
      .map(([k, v]) => `  ${k}: ${v};`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(`:root {\n${vars}\n}\n`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (error) {
      setActionError(`Copy failed: ${(error as Error).message ?? error}`);
    }
  };

  const contrast = themeContrast(doc.theme);

  return (
    <>
      <FileBarSlot>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={ui.paneToolbarBtn}
          data-testid="theme-pane-copy-css-button"
          onClick={() => void copyCss()}
          title="Copy the theme as --app-* CSS variables"
        >
          <IconSwap id={copied ? "done" : "copy"} className="pane-icon">
            {copied ? (
              <SuccessCheck className="pane-icon" />
            ) : (
              <IconCopy aria-hidden className="pane-icon" />
            )}
          </IconSwap>
          <TextSwap>{copied ? "Copied" : "Copy CSS"}</TextSwap>
        </Button>
        {activeSource !== null ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ui.paneToolbarBtn}
            data-testid="theme-pane-use-default-button"
            onClick={() => setActiveTheme(null)}
            title="Paint the app with its built-in theme again"
          >
            <IconRestore aria-hidden className="pane-icon" />
            Use default
          </Button>
        ) : null}
        <Button
          type="button"
          size="sm"
          className={ui.paneToolbarSolidBtn}
          data-testid="theme-pane-apply-button"
          data-active={applied || undefined}
          disabled={applied || Boolean(parseError)}
          onClick={() => setActiveTheme(doc.theme, id)}
          title={
            applied
              ? "The app is painted with this theme; edits show up live"
              : "Paint the whole app with this theme"
          }
        >
          <IconSwap id={applied ? "on" : "off"} className="pane-icon">
            {applied ? (
              <IconCheck aria-hidden className="pane-icon" />
            ) : (
              <IconPaint aria-hidden className="pane-icon" />
            )}
          </IconSwap>
          <TextSwap>{applied ? "Applied" : "Apply to app"}</TextSwap>
        </Button>
      </FileBarSlot>

      <div className="theme-pane" data-testid="theme-pane">
        <PaneSplit sideSize="22rem">
          <div className="theme-pane__stage-area">
            <ThemePreview theme={doc.theme} />
            <dl className="theme-pane__contrast" data-testid="theme-pane-contrast-list">
              <Ratio label="Body text" value={contrast.text} min={4.5} />
              <Ratio label="Dim text" value={contrast.dim} min={3} />
              <Ratio label="Accent" value={contrast.accent} min={3} />
            </dl>
            {parseError ? (
              <p
                className="theme-pane__error"
                role="alert"
                data-testid="theme-pane-parse-error-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                This file is not a valid theme ({parseError}). Any change
                replaces it with the theme shown.
              </p>
            ) : null}
            {actionError ? (
              <p
                className="theme-pane__error"
                role="alert"
                data-testid="theme-pane-action-error-message"
              >
                <IconAlertTriangle aria-hidden className="pane-icon" />
                {actionError}
              </p>
            ) : null}
          </div>

          <aside className="theme-pane__side" aria-label="Theme settings">
            <Section title="Theme">
              <label className="pane-field">
                <span className="pane-field__label">Name</span>
                <Input
                  data-testid="theme-pane-name-input"
                  value={doc.name}
                  onChange={(e) => {
                    const value = e.target.value;
                    update((d) => ({ ...d, name: value }));
                  }}
                />
              </label>
              <div className="pane-field">
                <span className="pane-field__label">Mode</span>
                <ToggleGroup
                  type="single"
                  variant="outline"
                  size="sm"
                  aria-label="Light or dark"
                  value={doc.theme.isLight ? "light" : "dark"}
                  onValueChange={(v) => {
                    if (v) setTheme({ isLight: v === "light" });
                  }}
                >
                  <ToggleGroupItem value="light" data-testid="theme-pane-mode-light-button">
                    <IconSun aria-hidden className="pane-icon" />
                    Light
                  </ToggleGroupItem>
                  <ToggleGroupItem value="dark" data-testid="theme-pane-mode-dark-button">
                    <IconMoon aria-hidden className="pane-icon" />
                    Dark
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </Section>

            <Section title="Palette">
              {colorFiles.length ? (
                <div className="pane-field">
                  <span className="pane-field__label">Build from a .color file</span>
                  <Select
                    value={sourceFile ? sourceFile.id : ""}
                    onValueChange={(v) => void buildFrom(v)}
                  >
                    <SelectTrigger
                      size="sm"
                      className="pane-field__select"
                      aria-label="Build the theme from a .color file"
                      data-testid="theme-pane-color-file-select"
                    >
                      <SelectValue placeholder="Pick a palette…" />
                    </SelectTrigger>
                    <SelectContent>
                      {colorFiles.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.path}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <p className="pane-field__hint">
                  Create a <code>.color</code> file and scan an image to build
                  a theme from its palette.
                </p>
              )}
              {doc.palette.length ? (
                <ul className="theme-pane__palette" data-testid="theme-pane-palette-list">
                  {doc.palette.map((hex, i) => (
                    <li
                      key={`${hex}-${i}`}
                      className="theme-pane__chip"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </ul>
              ) : null}
              <div className="pane-field__row">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="theme-pane-rebuild-button"
                  disabled={!doc.palette.length}
                  onClick={() =>
                    update((d) => ({
                      ...d,
                      theme: themeFromPalette(d.palette, d.theme.isLight),
                    }))
                  }
                  title="Regenerate every token from the palette, in the current mode"
                >
                  <IconRefresh aria-hidden className="pane-icon" />
                  Rebuild
                </Button>
                {sourceFile ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    data-testid="theme-pane-sync-button"
                    onClick={() => void buildFrom(sourceFile.id)}
                    title={`Read ${sourceFile.path} again and rebuild`}
                  >
                    <IconRefresh aria-hidden className="pane-icon" />
                    Sync
                  </Button>
                ) : null}
              </div>
            </Section>

            {TOKEN_GROUPS.map((group) => (
              <Section key={group} title={group}>
                {THEME_KEYS.filter((key) => TOKEN_INFO[key].group === group).map(
                  (key) => (
                    <ColorField
                      key={key}
                      label={TOKEN_INFO[key].label}
                      testId={`theme-pane-token-${key}`}
                      value={doc.theme[key]}
                      palette={doc.palette}
                      normalize={normalizeColor}
                      onChange={(value) => setTheme({ [key]: value })}
                    />
                  ),
                )}
              </Section>
            ))}

            <Section title="Start over">
              <div className="pane-field__row">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="theme-pane-copy-current-button"
                  onClick={() => update((d) => ({ ...d, theme: { ...getActiveTheme() } }))}
                  title="Replace the tokens with what the app shows now"
                >
                  Copy app theme
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  data-testid="theme-pane-reset-button"
                  onClick={() => update((d) => ({ ...d, theme: { ...APP_THEME } }))}
                >
                  <IconRestore aria-hidden className="pane-icon" />
                  Built-in
                </Button>
              </div>
            </Section>
          </aside>
        </PaneSplit>
      </div>
    </>
  );
}

/** Every `.color` file in the workspace, by path. */
function useColorFiles() {
  const nodes = useAppSelector((s) => s.fs.nodes);
  return React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "file" && kindOf(n.name) === "color")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join("/") }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes],
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="theme-pane__section">
      <h3 className="theme-pane__heading">{title}</h3>
      {children}
    </section>
  );
}

/** A WCAG contrast ratio with a pass/fail mark against `min`. */
function Ratio({ label, value, min }: { label: string; value: number; min: number }) {
  const pass = value >= min;
  return (
    <div className="theme-pane__ratio">
      <dt className="theme-pane__ratio-label">{label}</dt>
      <dd
        className={cn("theme-pane__ratio-value", !pass && "theme-pane__ratio-value--low")}
        title={`Needs ${min}:1`}
      >
        {value.toFixed(1)}:1 {pass ? "✓" : "low"}
      </dd>
    </div>
  );
}

/**
 * A miniature of the app — sidebar, tabs, code, a card, the status bar —
 * painted with `theme`. The `--app-*` variables are set on its root, so the
 * same utilities the app uses resolve to the edited colours here only.
 */
function ThemePreview({ theme }: { theme: ColorTheme }) {
  const vars = appThemeCssVars(theme) as React.CSSProperties;
  return (
    <div
      className="theme-preview"
      style={vars}
      role="img"
      aria-label="Preview of the app in this theme"
      data-testid="theme-pane-preview-content"
    >
      <div className="theme-preview__sidebar">
        <span className="theme-preview__caption">Explorer</span>
        <span className="theme-preview__row">notes.md</span>
        <span className="theme-preview__row theme-preview__row--selected">
          palette.color
        </span>
        <span className="theme-preview__row theme-preview__row--hover">
          app.theme
        </span>
        <span className="theme-preview__row">tasks.kanban</span>
      </div>
      <div className="theme-preview__main">
        <div className="theme-preview__tabs">
          <span className="theme-preview__tab theme-preview__tab--active">
            app.theme
          </span>
          <span className="theme-preview__tab">notes.md</span>
        </div>
        <div className="theme-preview__body">
          <pre className="theme-preview__code">
            <span className="theme-preview__gutter">{"1\n2\n3\n4"}</span>
            <code>
              <span className="theme-preview__token theme-preview__token--keyword">const</span> name ={" "}
              <span className="theme-preview__token theme-preview__token--string">"bento"</span>;{"\n"}
              <span className="theme-preview__token theme-preview__token--keyword">let</span> size ={" "}
              <span className="theme-preview__token theme-preview__token--number">42</span>;{"\n"}
              <span className="theme-preview__token theme-preview__token--comment">// a comment</span>
              {"\n"}
              <span className="theme-preview__token theme-preview__token--error">throw</span> err;
            </code>
          </pre>
          <div className="theme-preview__card">
            <span className="theme-preview__title">Heading text</span>
            <span className="theme-preview__text">
              Body copy sits on the panel surface.
            </span>
            <span className="theme-preview__caption">Dim caption</span>
            <span className="theme-preview__input">Focused input</span>
            <span className="theme-preview__actions">
              <span className="theme-preview__button theme-preview__button--solid">
                Primary
              </span>
              <span className="theme-preview__button">Outline</span>
            </span>
          </div>
        </div>
        <div className="theme-preview__status">
          <span className="theme-preview__dot theme-preview__dot--success" />
          Saved
          <span className="theme-preview__dot theme-preview__dot--warn" />
          2 warnings
          <span className="theme-preview__dot theme-preview__dot--error" />
          1 error
        </div>
      </div>
    </div>
  );
}
