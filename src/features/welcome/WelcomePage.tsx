import "@/styles/welcome-page.css";
import {
  IconArrowRight,
  IconBolt,
  IconBrandApple,
  IconBrandGithub,
  IconCommand,
  IconDatabase,
  IconDeviceDesktop,
  IconDownload,
  IconFileExport,
  IconHistory,
  IconLayoutGrid,
  IconLock,
  IconWorld,
} from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { WelcomeDeskPreview } from "@/features/welcome/WelcomeDeskPreview";
import { WelcomeFormats } from "@/features/welcome/WelcomeFormats";
import { KIND_IDS } from "@/lib/kind-registry";
import { enter } from "@/lib/motion";

const REPO_URL = "https://github.com/sawissac/note-editor";
const RELEASES_URL = "https://github.com/sawissac/note-editor/releases/latest";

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
    body: "Your entire workspace — tree, tabs, text and binary files — lives in IndexedDB on your own machine. No account, no sync server, no lock-in.",
    detail: "IndexedDB · meta + contents stores",
    variant: "featured",
    icon: IconLock,
  },
  {
    id: "lazy",
    title: "Lazy by design",
    body: "Heavy editors like Monaco, EmbedPDF, DOCX, XLSX, SQLite, Konva and Wavesurfer stay out of the boot bundle and download only when opened.",
    detail: "Code-split per file kind",
    variant: "wide",
    icon: IconBolt,
  },
  {
    id: "safety",
    title: "Built-in safety net",
    body: "Deleted files rest in a 30-day Trash with instant Undo. Every save writes Version History so you can diff and restore earlier revisions anytime.",
    detail: "⌘⇧H History · 30-day Trash",
    icon: IconHistory,
  },
  {
    id: "commands",
    title: "Command-first speed",
    body: "Press ⌘/Ctrl + P to jump to any file, create paths inline (notes/todo), run > commands, or # search inside every document.",
    detail: "⌘P Quick Open · app.keymap",
    icon: IconCommand,
  },
  {
    id: "backup",
    title: "One-file portable backups",
    body: "Export the whole workspace — files, folders, binaries, timers and themes — to a single bento-backup.json file and restore it anywhere.",
    detail: "bento-backup-<date>.json",
    icon: IconFileExport,
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Type a name, get an editor",
    description:
      "Create any file from the Explorer or Quick Open. Leave off an extension for Markdown, or pick .sql, .kanban, .pdf, .xlsx, .canvas, or .chat.",
    hintLabel: "Quick create",
    hintKeys: ["⌘", "P"],
  },
  {
    num: "02",
    title: "Connect notes & data live",
    description:
      "Type [[ to link files with automatic rename tracking, attach workspace files to Kanban cards or calendar events, or sync outputs with .link.",
    hintLabel: "Wikilinks",
    hintKeys: ["[", "["],
  },
  {
    num: "03",
    title: "Keep everything yours",
    description:
      "Export a unified multi-file PDF, download individual documents, or back up your entire IndexedDB workspace to JSON whenever you want.",
    hintLabel: "Version diff",
    hintKeys: ["⌘", "⇧", "H"],
  },
] as const;

const reveal = {
  initial: { opacity: 0, y: 14 },
  whileInView: { opacity: 1, y: 0, transition: enter },
  viewport: { once: true, amount: 0.15 },
} as const;

/**
 * Public landing page mounted at `/welcome`.
 *
 * Uses Bento's `--app-*` token system and BEM styles (`src/styles/welcome-page.css`)
 * without booting the IndexedDB workspace store or blocking mobile visitors.
 */
export function WelcomePage() {
  React.useEffect(() => {
    const previous = document.title;
    document.title = "Bento — Your whole desk in one tab";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <div className="welcome-page" data-testid="welcome-page">
      <header className="welcome-nav">
        <div className="welcome-nav__inner">
          <a href="#top" className="welcome-nav__brand">
            <BentoLogo className="welcome-nav__logo" />
            <span className="welcome-nav__name">Bento</span>
          </a>

          <nav className="welcome-nav__links" aria-label="Landing page sections">
            <a href="#preview" className="welcome-nav__link">
              Preview
            </a>
            <a href="#features" className="welcome-nav__link">
              Why Bento
            </a>
            <a href="#formats" className="welcome-nav__link">
              Formats
            </a>
            <a href="#desktop" className="welcome-nav__link">
              Desktop
            </a>
          </nav>

          <div className="welcome-nav__actions">
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="welcome-nav__repo"
            >
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                <IconBrandGithub aria-hidden />
                GitHub
              </a>
            </Button>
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
        <section className="welcome-hero">
          <div
            className="welcome-hero__backdrop compacto-texture--dots"
            aria-hidden
          />
          <div className="welcome-hero__inner">
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              className="welcome-hero__pill"
            >
              <span className="welcome-hero__pill-dot" aria-hidden />
              Local-first · Saved in your browser · No account
            </m.div>

            <m.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              className="welcome-hero__title"
            >
              Your whole desk,{" "}
              <span className="welcome-hero__accent">packed in one tab.</span>
            </m.h1>

            <m.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              className="welcome-hero__subtitle"
            >
              A local-first workspace for Markdown notes, Word, Excel, PDFs,
              slides, diagrams, SQLite queries, and {KIND_IDS.length} built-in
              file surfaces — saved privately in IndexedDB.
            </m.p>

            <m.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              className="welcome-hero__actions"
            >
              <Button asChild size="lg" className="welcome-hero__cta">
                <a href="/" data-testid="welcome-hero-open-button">
                  Open web app
                  <IconArrowRight aria-hidden />
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="welcome-hero__cta"
              >
                <a href={RELEASES_URL} target="_blank" rel="noreferrer">
                  <IconBrandApple aria-hidden />
                  Download for macOS
                </a>
              </Button>
            </m.div>

            <div className="welcome-hero__meta">
              <span className="welcome-hero__meta-item">
                <IconDatabase
                  aria-hidden
                  className="welcome-hero__meta-icon"
                />
                Zero servers or sign-up
              </span>
              <span className="welcome-hero__meta-item">
                <IconLayoutGrid
                  aria-hidden
                  className="welcome-hero__meta-icon"
                />
                {KIND_IDS.length} dedicated editors
              </span>
              <span className="welcome-hero__meta-item">
                <IconDownload
                  aria-hidden
                  className="welcome-hero__meta-icon"
                />
                Free &amp; open source
              </span>
            </div>

            <p className="welcome-hero__mobile-note">
              Note: the workspace editor runs on desktop browsers (&ge;1024px)
              or the macOS app.
            </p>

            <m.div
              id="preview"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0, transition: enter }}
              className="welcome-hero__stage"
            >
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
              <h2 id="welcome-pillars-heading" className="welcome-page__heading">
                One workspace, built for focus and ownership
              </h2>
              <p className="welcome-page__lead">
                Designed like a native desktop workbench with concentric
                panels, lazy-loaded editors, and local storage you control.
              </p>
            </div>

            <div className="welcome-pillars__grid">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <m.article
                    key={pillar.id}
                    {...reveal}
                    className={
                      pillar.variant === "featured"
                        ? "welcome-pillars__card welcome-pillars__card--featured"
                        : pillar.variant === "wide"
                          ? "welcome-pillars__card welcome-pillars__card--wide"
                          : "welcome-pillars__card"
                    }
                  >
                    <div>
                      <div className="welcome-pillars__icon-wrap">
                        <Icon aria-hidden className="welcome-pillars__icon" />
                      </div>
                      <h3 className="welcome-pillars__title mt-4">
                        {pillar.title}
                      </h3>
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
                From quick note to connected desk
              </h2>
            </div>

            <div className="welcome-workflow__grid">
              {WORKFLOW_STEPS.map((step) => (
                <m.article
                  key={step.num}
                  {...reveal}
                  className="welcome-workflow__step"
                >
                  <span className="welcome-workflow__num">{step.num}</span>
                  <h3 className="welcome-workflow__title">{step.title}</h3>
                  <p className="welcome-workflow__desc">{step.description}</p>
                  <div className="welcome-workflow__hint">
                    <span>{step.hintLabel}</span>
                    <KbdGroup>
                      {step.hintKeys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </KbdGroup>
                  </div>
                </m.article>
              ))}
            </div>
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
                    Open your desk in the browser or on macOS
                  </h2>
                  <p className="welcome-cta__desc">
                    Jump straight into the web workspace with zero setup, or
                    install the Apple Silicon Electron shell for a dedicated
                    desktop window.
                  </p>
                  <div className="welcome-cta__actions">
                    <Button asChild size="lg" className="welcome-hero__cta">
                      <a href="/" data-testid="welcome-cta-open-button">
                        Launch Bento now
                        <IconArrowRight aria-hidden />
                      </a>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="welcome-hero__cta"
                    >
                      <a href={RELEASES_URL} target="_blank" rel="noreferrer">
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
                      <span className="welcome-cta__platform-name">Web App</span>
                    </div>
                    <p className="welcome-cta__platform-detail">
                      Runs in any desktop browser at least 1024px wide. Saves
                      automatically to IndexedDB.
                    </p>
                  </div>

                  <div className="welcome-cta__platform">
                    <div className="welcome-cta__platform-head">
                      <IconDeviceDesktop
                        aria-hidden
                        className="welcome-cta__platform-icon"
                      />
                      <span className="welcome-cta__platform-name">
                        Desktop Shell
                      </span>
                    </div>
                    <p className="welcome-cta__platform-detail">
                      Signed-free Apple Silicon .dmg via Electron, or build
                      locally for macOS, Windows, and Linux.
                    </p>
                  </div>
                </div>
              </div>
            </m.div>
          </div>
        </section>
      </main>

      <footer className="welcome-footer">
        <div className="welcome-footer__inner">
          <div className="welcome-footer__brand">
            <BentoLogo className="welcome-footer__logo" />
            <span className="welcome-footer__copy">
              Bento — Local-first notes, docs &amp; sheets in your browser.
            </span>
          </div>

          <div className="welcome-footer__links">
            <a href="/" className="welcome-footer__link">
              Workspace
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="welcome-footer__link"
            >
              GitHub
            </a>
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className="welcome-footer__link"
            >
              Releases
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
