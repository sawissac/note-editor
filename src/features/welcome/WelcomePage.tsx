import "@/styles/welcome-page.css";
import {
  IconArrowRight,
  IconBrandApple,
  IconBrandGithub,
  IconInfoCircle,
  IconLock,
  IconWorld,
} from "@tabler/icons-react";
import { colord } from "colord";
import { m, useReducedMotion } from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import {
  AvatarGroup,
  type AvatarGroupItem,
} from "@/components/craft/avatar-group";
import { Button } from "@/components/ui/button";
import { LaserFlow } from "@/features/welcome/LaserFlow";
import { WelcomeDeskPreview } from "@/features/welcome/WelcomeDeskPreview";
import { useIsDesktop } from "@/lib/desktop-only";
import { FileIcon } from "@/lib/file-icons";
import { KIND_IDS, KINDS, type FileKind } from "@/lib/kind-registry";
import { DURATION, EASE_STANDARD } from "@/lib/motion";
import { OPEN_APP_HREF } from "@/lib/open-app";
import { useActiveTheme } from "@/lib/use-active-theme";

const REPO_URL = "https://github.com/sawissac/note-editor";
const RELEASES_URL = "https://github.com/sawissac/note-editor/releases/latest";

/** Kept in step with the `welcome.html` <title> written by `bento-seo` (vite.config.ts). */
const PAGE_TITLE = "Bento — Your whole desk in one tab";

/** A taste of the kinds, as an avatar group in the hero's proof row. */
const SHOWCASE_KINDS: readonly FileKind[] = [
  "markdown",
  "docx",
  "xlsx",
  "pdf",
  "pptx",
  "kanban",
  "sql",
  "canvas",
  "chat",
];

const KIND_AVATARS: AvatarGroupItem[] = SHOWCASE_KINDS.map((kind) => ({
  id: kind,
  label: KINDS[kind].label,
  content: (
    <FileIcon
      name={`file.${KINDS[kind].exts[0]}`}
      unsized
      plain
      className="avatar-group__glyph"
    />
  ),
}));

/**
 * The laser's tones all derive from one colour's hue and saturation. A
 * light theme's accent is often deep and muted (the built-in one is
 * #183d3d), which leaves the rainbow glow washed out on a pale page: keep
 * the accent's hue but push saturation and brightness up.
 */
function vividAccent(accent: string) {
  const parsed = colord(accent);
  if (!parsed.isValid()) return accent;
  const { h, s, a } = parsed.toHsv();
  return colord({ h, s: Math.max(s, 90), v: 100, a }).toHex();
}

/** Hero copy and preview rise in once, as two groups (never piece by piece). */
const heroRise = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_STANDARD },
  },
} as const;

/** The scribble under "packed in one tab." draws itself once, left to
 *  right, just after the copy has risen in. */
const SCRIBBLE_DRAW = {
  duration: 0.8,
  ease: EASE_STANDARD,
  delay: DURATION.slow + 0.1,
} as const;

const stageRise = {
  initial: { opacity: 0, y: 18 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_STANDARD, delay: 0.08 },
  },
} as const;

/**
 * Public landing page — the default screen at `/` (until "Open Bento" is
 * pressed in this tab) and always at `/welcome`: one centred hero — pitch,
 * calls to action, a proof row, and the live desk preview underneath. On
 * desktop (`lg`+) it is exactly one screen and never scrolls: the desk
 * preview runs past the bottom edge and is cut off there.
 *
 * Renders on every viewport without booting the IndexedDB workspace store.
 * Phones, tablets and narrow windows — where the editor itself won't open —
 * get a written "Heads up" notice in the hero (same query as the app's
 * desktop gate). Built from compacto tokens and primitives with BEM styles in
 * `src/styles/welcome-page.css`; link previews come from the `welcome.html`
 * head that `bento-seo` (vite.config.ts) writes at build time.
 *
 * Test ids: `welcome-page` (root), `welcome-page-skip-link`,
 * `welcome-page-brand-link`, `welcome-page-nav-repo-link`,
 * `welcome-nav-open-button`, `welcome-hero-open-button`,
 * `welcome-page-hero-download-link`, `welcome-page-kind-list`,
 * `welcome-page-desktop-notice-message`, `welcome-page-laser`.
 *
 * Craft motion (`src/components/craft`): the file-kind avatar group in the
 * proof row fans out on hover. On desktop a WebGL laser (`LaserFlow`)
 * drops beside the copy onto the desk preview (88% across it) and pours
 * light over its top edge and corners, coloured from the active theme's
 * accent.
 *
 * CSS classes: `welcome-page`, `welcome-corners`, `welcome-hero` blocks (plus
 * `welcome-desk` in the child component).
 */
export function WelcomePage() {
  const isDesktop = useIsDesktop();
  const reduceMotion = useReducedMotion();
  // The laser takes the live palette: a `.theme` applied in the desk
  // preview (or the saved one) recolours it and flips it light/dark.
  const theme = useActiveTheme();
  const laserColor = React.useMemo(
    () => (theme.isLight ? vividAccent(theme.accent) : theme.accent),
    [theme.accent, theme.isLight],
  );
  const deskRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const previous = document.title;
    document.title = PAGE_TITLE;
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="welcome-page" data-testid="welcome-page">
      <a
        href="#top"
        className="welcome-page__skip"
        data-testid="welcome-page-skip-link"
      >
        Skip to content
      </a>

      {/* No header bar: the logo floats in the top-left corner and the two
          actions in the top-right, over the hero (and its laser). */}
      <header className="welcome-page__corners welcome-corners">
        <a
          href="#top"
          className="welcome-corners__brand"
          aria-label="Bento"
          data-testid="welcome-page-brand-link"
        >
          <BentoLogo className="welcome-corners__logo" />
        </a>

        <div className="welcome-corners__actions">
          <Button asChild variant="ghost" size="icon-sm">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Bento on GitHub"
              title="GitHub"
              data-testid="welcome-page-nav-repo-link"
            >
              <IconBrandGithub aria-hidden />
            </a>
          </Button>
          <Button asChild size="sm">
            <a href={OPEN_APP_HREF} data-testid="welcome-nav-open-button">
              Open Bento
              <IconArrowRight aria-hidden />
            </a>
          </Button>
        </div>
      </header>

      <main id="top" className="welcome-page__main">
        <section
          className="welcome-hero"
          aria-labelledby="welcome-hero-heading"
        >
          <div
            className="welcome-hero__backdrop compacto-texture--dots"
            aria-hidden
          />
          {/* Desktop only: on phones the beam would cut through the copy,
              and a full-hero shader costs too much there. */}
          {isDesktop ? (
            <div className="welcome-hero__laser" aria-hidden>
              <LaserFlow
                surfaceRef={deskRef}
                beamAnchor="surface"
                beamPosition={0.88}
                color={laserColor}
                hueSpread={2.4}
                // Always the additive (dark) look, light themes included:
                // the component's light mode drops white entirely, and the
                // beam's white core with a rainbow glow around it is the
                // point. On a pale page the core reads through its
                // coloured halo.
                theme="dark"
                intensity={theme.isLight ? 1.9 : 1.35}
                fog={theme.isLight ? 0.35 : 0.25}
                dust={1.3}
                spill={1.2}
                dpr={1.5}
                data-testid="welcome-page-laser"
              />
            </div>
          ) : null}
          <div className="welcome-hero__inner">
            <m.div {...heroRise} className="welcome-hero__copy">
              <p className="welcome-hero__pill">
                <span className="welcome-hero__pill-dot" aria-hidden />
                Local-first
                <span className="welcome-hero__pill-sep" aria-hidden>
                  ·
                </span>
                In your browser
              </p>

              <h1 id="welcome-hero-heading" className="welcome-hero__title">
                Your whole desk,{" "}
                <span className="welcome-hero__mark">
                  packed in one tab.
                  <svg
                    className="welcome-hero__scribble"
                    viewBox="0 0 400 24"
                    preserveAspectRatio="none"
                    aria-hidden
                  >
                    <m.path
                      className="welcome-hero__scribble-line"
                      d="M6 16 C 90 7, 210 4, 394 12 M 48 20 C 150 14, 260 13, 352 17"
                      vectorEffect="non-scaling-stroke"
                      initial={reduceMotion ? false : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={SCRIBBLE_DRAW}
                    />
                  </svg>
                </span>
              </h1>

              <p className="welcome-hero__subtitle">
                Markdown notes, Word, Excel, PDFs, slides, diagrams and SQL in
                one workspace — each file kind with its own editor, saved in
                your browser.
              </p>

              <div className="welcome-hero__actions">
                <Button asChild size="lg">
                  <a
                    href={OPEN_APP_HREF}
                    data-testid="welcome-hero-open-button"
                  >
                    Open web app
                    <IconArrowRight aria-hidden />
                  </a>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <a
                    href={RELEASES_URL}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="welcome-page-hero-download-link"
                  >
                    <IconBrandApple aria-hidden />
                    Download for macOS
                  </a>
                </Button>
              </div>

              <div className="welcome-hero__proof">
                <div className="welcome-hero__kinds">
                  <AvatarGroup
                    items={KIND_AVATARS}
                    max={6}
                    label="Some of the file kinds Bento opens"
                    data-testid="welcome-page-kind-list"
                  />
                  <span className="welcome-hero__kinds-label">
                    <span className="welcome-hero__kinds-count">
                      {KIND_IDS.length}
                    </span>{" "}
                    file kinds
                  </span>
                </div>

                <span className="welcome-hero__proof-rule" aria-hidden />

                <ul className="welcome-hero__meta" aria-label="At a glance">
                  <li className="welcome-hero__meta-item">
                    <IconLock aria-hidden className="welcome-hero__meta-icon" />
                    No account
                  </li>
                  <li className="welcome-hero__meta-item">
                    <IconWorld
                      aria-hidden
                      className="welcome-hero__meta-icon"
                    />
                    Nothing to install
                  </li>
                  <li className="welcome-hero__meta-item">
                    <IconBrandGithub
                      aria-hidden
                      className="welcome-hero__meta-icon"
                    />
                    Free and open source
                  </li>
                </ul>
              </div>

              {isDesktop ? null : (
                <p
                  className="welcome-hero__notice"
                  role="note"
                  data-testid="welcome-page-desktop-notice-message"
                >
                  <IconInfoCircle
                    aria-hidden
                    className="welcome-hero__notice-icon"
                  />
                  <span>
                    <span className="welcome-hero__notice-lead">
                      Heads up: the editor won’t open on this device.
                    </span>{" "}
                    It needs a desktop browser at least 1024&nbsp;px wide, or
                    the macOS app. You can still look around here.
                  </span>
                </p>
              )}
            </m.div>

            <m.div {...stageRise} id="preview" className="welcome-hero__stage">
              <div ref={deskRef} className="welcome-hero__surface">
                <WelcomeDeskPreview />
              </div>
            </m.div>
          </div>
        </section>
      </main>
    </div>
  );
}
