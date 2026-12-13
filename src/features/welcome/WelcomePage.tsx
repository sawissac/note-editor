import "@/styles/welcome-page.css";
import {
  IconArrowRight,
  IconBolt,
  IconBrandApple,
  IconBrandGithub,
  IconCommand,
  IconDeviceDesktop,
  IconDownload,
  IconFileExport,
  IconHistory,
  IconInfoCircle,
  IconLock,
  IconWorld,
} from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import {
  AvatarGroup,
  type AvatarGroupItem,
} from "@/components/craft/avatar-group";
import { LearnMore } from "@/components/craft/learn-more";
import { TextReveal } from "@/components/craft/text-reveal";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { WelcomeDeskPreview } from "@/features/welcome/WelcomeDeskPreview";
import { WelcomeFormats } from "@/features/welcome/WelcomeFormats";
import { cn } from "@/lib/cn";
import { useIsDesktop } from "@/lib/desktop-only";
import { FileIcon } from "@/lib/file-icons";
import { KIND_IDS, KINDS, type FileKind } from "@/lib/kind-registry";
import { DURATION, EASE_STANDARD, enter } from "@/lib/motion";

const REPO_URL = "https://github.com/sawissac/note-editor";
const RELEASES_URL = "https://github.com/sawissac/note-editor/releases/latest";

/** Kept in step with the `welcome.html` <title> written by `bento-seo` (vite.config.ts). */
const PAGE_TITLE = "Bento — Your whole desk in one tab";

const NAV_LINKS = [
  { id: "preview", label: "Preview" },
  { id: "features", label: "Why Bento" },
  { id: "formats", label: "Formats" },
  { id: "desktop", label: "Desktop" },
] as const;

const FOOTER_LINKS = [
  { id: "workspace", label: "Workspace", href: "/", external: false },
  { id: "github", label: "GitHub", href: REPO_URL, external: true },
  { id: "releases", label: "Releases", href: RELEASES_URL, external: true },
] as const;

type Pillar = {
  id: string;
  title: string;
  body: string;
  detail: string;
  variant?: "wide" | "featured";
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
};

const PILLARS: readonly Pillar[] = [
  {
    id: "local-first",
    title: "Local-first by default",
    body: "Your whole workspace — the tree, tabs, text and binary files — lives in IndexedDB on your own machine. No account, no sync server.",
    detail: "Stored in IndexedDB",
    variant: "featured",
    icon: IconLock,
  },
  {
    id: "lazy",
    title: "Lazy by design",
    body: "Heavy editors such as Monaco, EmbedPDF, DOCX, XLSX, SQLite, Konva and Wavesurfer stay out of the first download and load only when you open a file of that kind.",
    detail: "One code-split chunk per file kind",
    variant: "wide",
    icon: IconBolt,
  },
  {
    id: "safety",
    title: "A safety net built in",
    body: "Deletes wait in the Trash for 30 days, with Undo right on the toast. Version History compares a file with earlier versions and restores one.",
    detail: "⌘⇧H History · 30-day Trash",
    icon: IconHistory,
  },
  {
    id: "commands",
    title: "Command-first speed",
    body: "⌘/Ctrl + P opens any file, creates one from a typed path (notes/todo), runs > commands, or # searches inside every file.",
    detail: "⌘P Quick Open · app.keymap",
    icon: IconCommand,
  },
  {
    id: "backup",
    title: "One-file backups",
    body: "Export the tree, tabs, every file (binaries included) and app data to a single JSON file, then import it on any machine.",
    detail: "bento-backup-<date>.json",
    icon: IconFileExport,
  },
];

const PILLAR_CLASS: Record<NonNullable<Pillar["variant"]>, string> = {
  wide: "welcome-pillars__card--wide",
  featured: "welcome-pillars__card--featured",
};

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Type a name, get an editor",
    description:
      "Create a file from the Explorer or Quick Open. Leave off the extension for Markdown, or end the name with .sql, .kanban, .pdf, .xlsx, .canvas or .chat.",
    hintLabel: "Quick open",
    hintKeys: ["⌘", "P"],
  },
  {
    num: "02",
    title: "Link notes and data",
    description:
      "Type [[ to link any file — links follow it through renames and moves. Attach files to Kanban cards and calendar events, or keep generated files in sync with .link.",
    hintLabel: "Link a file",
    hintKeys: ["[", "["],
  },
  {
    num: "03",
    title: "Keep everything yours",
    description:
      "Compare and restore earlier versions, export several files as one PDF, or back up the whole workspace to a single JSON file.",
    hintLabel: "Version history",
    hintKeys: ["⌘", "⇧", "H"],
  },
] as const;

/** A taste of the kinds, as an avatar group under "Why Bento". */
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

/** Hero copy and preview rise in once, as two groups (never piece by piece). */
const heroRise = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_STANDARD },
  },
} as const;

const stageRise = {
  initial: { opacity: 0, y: 18 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: DURATION.slow, ease: EASE_STANDARD, delay: 0.08 },
  },
} as const;

/** Cards fade in as whole cards — children never fade on their own. */
const reveal = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0, transition: enter },
  viewport: { once: true, amount: 0.15 },
} as const;

/**
 * Public landing page mounted at `/welcome`.
 *
 * Renders on every viewport without booting the IndexedDB workspace store.
 * Phones, tablets and narrow windows — where the editor itself won't open —
 * get a written "Heads up" notice in the hero (same query as the app's
 * desktop gate). Built from compacto tokens and primitives with BEM styles in
 * `src/styles/welcome-page.css`; link previews come from the `welcome.html`
 * head that `bento-seo` (vite.config.ts) writes at build time.
 *
 * Test ids: `welcome-page` (root), `welcome-page-skip-link`,
 * `welcome-page-brand-link`, `welcome-page-nav-link-<section>`,
 * `welcome-page-nav-repo-link`, `welcome-nav-open-button`,
 * `welcome-hero-open-button`, `welcome-page-hero-download-link`,
 * `welcome-page-desktop-notice-message`, `welcome-page-pillar-list`,
 * `welcome-page-pillar-item-<id>`, `welcome-page-kind-list`,
 * `welcome-page-formats-link`, `welcome-page-step-list`,
 * `welcome-page-step-item-<num>`, `welcome-cta-open-button`,
 * `welcome-page-cta-download-link`, `welcome-page-web-app-link`,
 * `welcome-page-releases-link`, `welcome-page-footer-link-<id>`.
 *
 * Craft motion (`src/components/craft`): section headings reveal word by
 * word as they scroll in (`TextReveal`); a file-kind avatar group fans out
 * on hover beside a "See all" learn-more link; the platform cards end in
 * learn-more links whose arrows grow on hover.
 *
 * CSS classes: `welcome-page`, `welcome-nav`, `welcome-hero`,
 * `welcome-pillars`, `welcome-workflow`, `welcome-cta`, `welcome-footer`
 * blocks (plus `welcome-desk` and `welcome-formats` in the child components).
 */
export function WelcomePage() {
  const isDesktop = useIsDesktop();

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

      <header className="welcome-page__nav welcome-nav">
        <div className="welcome-nav__inner">
          <a
            href="#top"
            className="welcome-nav__brand"
            data-testid="welcome-page-brand-link"
          >
            <BentoLogo className="welcome-nav__logo" />
            <span className="welcome-nav__name">Bento</span>
          </a>

          <nav
            className="welcome-nav__links"
            aria-label="Landing page sections"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className="welcome-nav__link"
                data-testid={`welcome-page-nav-link-${link.id}`}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="welcome-nav__actions">
            <span className="welcome-nav__repo">
              <Button asChild variant="ghost" size="sm">
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="welcome-page-nav-repo-link"
                >
                  <IconBrandGithub aria-hidden />
                  GitHub
                </a>
              </Button>
            </span>
            <Button asChild size="sm">
              <a href="/" data-testid="welcome-nav-open-button">
                Open Bento
                <IconArrowRight aria-hidden />
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main id="top">
        <section
          className="welcome-hero"
          aria-labelledby="welcome-hero-heading"
        >
          <div
            className="welcome-hero__backdrop compacto-texture--dots"
            aria-hidden
          />
          <div className="welcome-hero__inner">
            <m.div {...heroRise} className="welcome-hero__copy">
              <p className="welcome-hero__pill">
                <span className="welcome-hero__pill-dot" aria-hidden />
                Local-first · In your browser
              </p>

              <h1 id="welcome-hero-heading" className="welcome-hero__title">
                Your whole desk,{" "}
                <span className="welcome-hero__mark">packed in one tab.</span>
              </h1>

              <p className="welcome-hero__subtitle">
                Markdown notes, Word, Excel, PDFs, slides, diagrams and SQL in
                one workspace — {KIND_IDS.length} file kinds, each with its own
                editor, saved in your browser.
              </p>

              <div className="welcome-hero__actions">
                <Button asChild size="lg">
                  <a href="/" data-testid="welcome-hero-open-button">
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

              <ul className="welcome-hero__meta" aria-label="At a glance">
                <li className="welcome-hero__meta-item">
                  <IconLock aria-hidden className="welcome-hero__meta-icon" />
                  No account or sync server
                </li>
                <li className="welcome-hero__meta-item">
                  <IconWorld aria-hidden className="welcome-hero__meta-icon" />
                  Nothing to install
                </li>
                <li className="welcome-hero__meta-item">
                  <IconBrandGithub
                    aria-hidden
                    className="welcome-hero__meta-icon"
                  />
                  Free, source on GitHub
                </li>
              </ul>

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
              <WelcomeDeskPreview />
            </m.div>
          </div>
        </section>

        <section
          id="features"
          className="welcome-pillars"
          aria-labelledby="welcome-pillars-heading"
        >
          <div className="welcome-page__section">
            <div className="welcome-page__section-head">
              <span className="welcome-page__eyebrow">Why Bento</span>
              <h2
                id="welcome-pillars-heading"
                className="welcome-page__heading"
              >
                <TextReveal text="One workspace, built for focus and ownership" />
              </h2>
              <p className="welcome-page__lead">
                It works like a desktop app: an explorer, tabs and split panes,
                editors that load on demand, and storage you control.
              </p>
              <div className="welcome-pillars__kinds">
                <AvatarGroup
                  items={KIND_AVATARS}
                  max={6}
                  label="Some of the file kinds Bento opens"
                  data-testid="welcome-page-kind-list"
                />
                <LearnMore
                  href="#formats"
                  data-testid="welcome-page-formats-link"
                >
                  See all {KIND_IDS.length} file kinds
                </LearnMore>
              </div>
            </div>

            <div
              className="welcome-pillars__grid"
              data-testid="welcome-page-pillar-list"
            >
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <m.article
                    key={pillar.id}
                    {...reveal}
                    className={cn(
                      "welcome-pillars__card",
                      pillar.variant && PILLAR_CLASS[pillar.variant],
                    )}
                    data-testid={`welcome-page-pillar-item-${pillar.id}`}
                  >
                    <div>
                      <div className="welcome-pillars__icon-wrap">
                        <Icon aria-hidden className="welcome-pillars__icon" />
                      </div>
                      <h3 className="welcome-pillars__title">{pillar.title}</h3>
                      <p className="welcome-pillars__body">{pillar.body}</p>
                    </div>
                    <span className="welcome-pillars__detail">
                      {pillar.detail}
                    </span>
                  </m.article>
                );
              })}
            </div>
          </div>
        </section>

        <WelcomeFormats />

        <section
          className="welcome-workflow"
          aria-labelledby="welcome-workflow-heading"
        >
          <div className="welcome-page__section">
            <div className="welcome-page__section-head">
              <span className="welcome-page__eyebrow">How it flows</span>
              <h2
                id="welcome-workflow-heading"
                className="welcome-page__heading"
              >
                <TextReveal text="From quick note to connected desk" />
              </h2>
            </div>

            <ol
              className="welcome-workflow__grid"
              data-testid="welcome-page-step-list"
            >
              {WORKFLOW_STEPS.map((step) => (
                <m.li
                  key={step.num}
                  {...reveal}
                  className="welcome-workflow__step"
                  data-testid={`welcome-page-step-item-${step.num}`}
                >
                  <span className="welcome-workflow__num" aria-hidden>
                    {step.num}
                  </span>
                  <h3 className="welcome-workflow__title">{step.title}</h3>
                  <p className="welcome-workflow__desc">{step.description}</p>
                  <div className="welcome-workflow__hint">
                    <span>{step.hintLabel}</span>
                    <KbdGroup>
                      {step.hintKeys.map((key, index) => (
                        // Keys repeat ("[" "["): position is the identity.
                        <Kbd key={`${step.num}-${index}`}>{key}</Kbd>
                      ))}
                    </KbdGroup>
                  </div>
                </m.li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="desktop"
          className="welcome-cta"
          aria-labelledby="welcome-cta-heading"
        >
          <div className="welcome-page__section">
            <m.div {...reveal} className="welcome-cta__box">
              <div
                className="welcome-cta__texture compacto-texture--graph"
                aria-hidden
              />
              <div className="welcome-cta__content">
                <div className="welcome-cta__copy">
                  <span className="welcome-page__eyebrow">Start locally</span>
                  <h2 id="welcome-cta-heading" className="welcome-cta__title">
                    <TextReveal text="Open your desk in the browser or on macOS" />
                  </h2>
                  <p className="welcome-cta__desc">
                    Start in the web app with nothing to set up, or install the
                    Apple Silicon desktop app for a window of its own.
                  </p>
                  <div className="welcome-cta__actions">
                    <Button asChild size="lg">
                      <a href="/" data-testid="welcome-cta-open-button">
                        Open web app
                        <IconArrowRight aria-hidden />
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="lg">
                      <a
                        href={RELEASES_URL}
                        target="_blank"
                        rel="noreferrer"
                        data-testid="welcome-page-cta-download-link"
                      >
                        <IconDownload aria-hidden />
                        macOS .dmg
                      </a>
                    </Button>
                  </div>
                </div>

                <div className="welcome-cta__platforms">
                  <div className="welcome-cta__platform">
                    <div className="welcome-cta__platform-head">
                      <IconWorld
                        aria-hidden
                        className="welcome-cta__platform-icon"
                      />
                      <h3 className="welcome-cta__platform-name">Web app</h3>
                    </div>
                    <p className="welcome-cta__platform-detail">
                      Any desktop browser with a window at least 1024&nbsp;px
                      wide. Your files stay in the browser’s IndexedDB.
                    </p>
                    <LearnMore
                      href="/"
                      className="welcome-cta__platform-link"
                      data-testid="welcome-page-web-app-link"
                    >
                      Open the web app
                    </LearnMore>
                  </div>

                  <div className="welcome-cta__platform">
                    <div className="welcome-cta__platform-head">
                      <IconDeviceDesktop
                        aria-hidden
                        className="welcome-cta__platform-icon"
                      />
                      <h3 className="welcome-cta__platform-name">
                        Desktop app
                      </h3>
                    </div>
                    <p className="welcome-cta__platform-detail">
                      Electron app for Apple Silicon. Not notarized yet, so the
                      first launch needs right-click → Open. Build Windows or
                      Linux from source.
                    </p>
                    <LearnMore
                      href={RELEASES_URL}
                      external
                      className="welcome-cta__platform-link"
                      data-testid="welcome-page-releases-link"
                    >
                      Release notes
                    </LearnMore>
                  </div>
                </div>
              </div>
            </m.div>
          </div>
        </section>
      </main>

      <footer className="welcome-page__footer welcome-footer">
        <div className="welcome-footer__inner">
          <div className="welcome-footer__brand">
            <BentoLogo className="welcome-footer__logo" />
            <span className="welcome-footer__copy">
              Bento — local-first notes, docs &amp; sheets in your browser.
            </span>
          </div>

          <nav className="welcome-footer__links" aria-label="Bento links">
            {FOOTER_LINKS.map((link) => (
              <a
                key={link.id}
                href={link.href}
                className="welcome-footer__link"
                data-testid={`welcome-page-footer-link-${link.id}`}
                {...(link.external
                  ? { target: "_blank", rel: "noreferrer" }
                  : {})}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
