import "@/styles/workspace-hub.css";

import {
  IconChartTreemap,
  IconCopy,
  IconFolderStar,
  IconLinkOff,
  IconSearch,
  IconStethoscope,
  IconTag,
  IconTemplate,
  IconTopologyStar3,
  IconTransform,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BrokenLinksSection } from "@/features/workspace-hub/BrokenLinksSection";
import { ConvertSection } from "@/features/workspace-hub/ConvertSection";
import { DashboardSection } from "@/features/workspace-hub/DashboardSection";
import { DiagnosticsSection } from "@/features/workspace-hub/DiagnosticsSection";
import { DuplicatesSection } from "@/features/workspace-hub/DuplicatesSection";
import { LinkMapSection } from "@/features/workspace-hub/LinkMapSection";
import { SavedSearchesSection } from "@/features/workspace-hub/SavedSearchesSection";
import { SmartFoldersSection } from "@/features/workspace-hub/SmartFoldersSection";
import { TagsSection } from "@/features/workspace-hub/TagsSection";
import { TemplatesSection } from "@/features/workspace-hub/TemplatesSection";
import { cn } from "@/lib/cn";
import { enter, exit, glide, quick } from "@/lib/motion";
import { useAppDispatch, useAppSelector } from "@/store";
import { type HubSection, uiActions } from "@/store/ui-slice";

type SectionDef = {
  id: HubSection;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  Component: React.ComponentType;
};

/** The hub's sections, in nav order. */
export const HUB_SECTIONS: SectionDef[] = [
  {
    id: "dashboard",
    label: "Files",
    icon: IconChartTreemap,
    Component: DashboardSection,
  },
  {
    id: "smart",
    label: "Smart folders",
    icon: IconFolderStar,
    Component: SmartFoldersSection,
  },
  { id: "tags", label: "Tags", icon: IconTag, Component: TagsSection },
  {
    id: "searches",
    label: "Saved searches",
    icon: IconSearch,
    Component: SavedSearchesSection,
  },
  {
    id: "links",
    label: "Link map",
    icon: IconTopologyStar3,
    Component: LinkMapSection,
  },
  {
    id: "broken",
    label: "Broken links",
    icon: IconLinkOff,
    Component: BrokenLinksSection,
  },
  {
    id: "duplicates",
    label: "Duplicates",
    icon: IconCopy,
    Component: DuplicatesSection,
  },
  {
    id: "diagnostics",
    label: "Diagnostics",
    icon: IconStethoscope,
    Component: DiagnosticsSection,
  },
  {
    id: "convert",
    label: "Batch convert",
    icon: IconTransform,
    Component: ConvertSection,
  },
  {
    id: "templates",
    label: "Templates",
    icon: IconTemplate,
    Component: TemplatesSection,
  },
];

/**
 * The Workspace hub: one dialog for everything about the workspace as a
 * whole — the file dashboard, smart folders, tags, saved searches, the
 * link map, broken links, duplicates, diagnostics, batch conversion and
 * templates. Open state is `ui.hubSection` (null = closed); `ui.hubFocus`
 * names what the open section should show first.
 *
 * @remarks
 * Motion: the active nav pill morphs from tab to tab (shared layout id);
 * the active icon springs up; a section change slides the panel in the
 * direction travelled (down the nav = content rises from below) while the
 * old one fades out. Sections bring their own motion (`hub-motion.tsx`).
 * Timings are the `@/lib/motion` tokens; "reduce motion" keeps the fades.
 *
 * Accessibility: the nav is a vertical `tablist` with roving focus —
 * ↑ / ↓ move, Home / End jump; the panel is its `tabpanel`.
 *
 * Sections are separate components (`*Section.tsx` here); only the open
 * one is mounted.
 *
 * Test ids: `workspace-hub` (root), `workspace-hub-nav-<section>-trigger`,
 * `workspace-hub-<section>-content`.
 *
 * CSS: BEM block `workspace-hub` (`src/styles/workspace-hub.css`).
 */
export function WorkspaceHub() {
  const dispatch = useAppDispatch();
  const section = useAppSelector((s) => s.ui.hubSection);
  const [last, setLast] = React.useState<HubSection>("dashboard");
  const [direction, setDirection] = React.useState(1);
  if (section && section !== last) {
    const from = HUB_SECTIONS.findIndex((d) => d.id === last);
    const to = HUB_SECTIONS.findIndex((d) => d.id === section);
    setDirection(to >= from ? 1 : -1);
    setLast(section);
  }
  const current = section ?? last;
  const def = HUB_SECTIONS.find((d) => d.id === current) ?? HUB_SECTIONS[0];
  const navRef = React.useRef<HTMLDivElement>(null);

  const go = (id: HubSection) => dispatch(uiActions.hubOpened(id));

  const onNavKey = (e: React.KeyboardEvent) => {
    const i = HUB_SECTIONS.findIndex((d) => d.id === current);
    const next =
      e.key === "ArrowDown"
        ? (i + 1) % HUB_SECTIONS.length
        : e.key === "ArrowUp"
          ? (i - 1 + HUB_SECTIONS.length) % HUB_SECTIONS.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? HUB_SECTIONS.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    go(HUB_SECTIONS[next].id);
    navRef.current
      ?.querySelector<HTMLElement>(`[data-section="${HUB_SECTIONS[next].id}"]`)
      ?.focus();
  };

  return (
    <Dialog
      open={section !== null}
      onOpenChange={(open) => {
        if (!open) dispatch(uiActions.hubOpened(null));
      }}
    >
      <DialogContent
        className="h-[min(720px,calc(100dvh-2rem))] w-[min(1080px,96vw)]"
        data-testid="workspace-hub"
      >
        <DialogHeader>
          <DialogTitle className="workspace-hub__title">
            Workspace
            <AnimatePresence mode="popLayout" initial={false}>
              <m.span
                key={def.id}
                className="workspace-hub__crumb"
                initial={{ opacity: 0, y: 6 * direction }}
                animate={{ opacity: 1, y: 0, transition: quick }}
                exit={{ opacity: 0, y: -6 * direction, transition: exit }}
              >
                {def.label}
              </m.span>
            </AnimatePresence>
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="workspace-hub__body">
          <div
            ref={navRef}
            role="tablist"
            aria-orientation="vertical"
            aria-label="Workspace sections"
            className="workspace-hub__nav"
            onKeyDown={onNavKey}
          >
            {HUB_SECTIONS.map(({ id, label, icon: Icon }, i) => {
              const active = id === current;
              return (
                <m.button
                  key={id}
                  type="button"
                  role="tab"
                  id={`workspace-hub-tab-${id}`}
                  aria-selected={active}
                  aria-controls="workspace-hub-panel"
                  tabIndex={active ? 0 : -1}
                  data-section={id}
                  data-testid={`workspace-hub-nav-${id}-trigger`}
                  className={cn(
                    "workspace-hub__tab",
                    active && "workspace-hub__tab--active",
                  )}
                  onClick={() => go(id)}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{
                    opacity: 1,
                    x: 0,
                    transition: { ...enter, delay: 0.04 + i * 0.018 },
                  }}
                  whileTap={{ scale: 0.97 }}
                >
                  {active ? (
                    <m.span
                      layoutId="workspace-hub-pill"
                      className="workspace-hub__pill"
                      transition={glide}
                    />
                  ) : null}
                  <m.span
                    className="workspace-hub__tab-icon"
                    animate={{
                      scale: active ? 1.12 : 1,
                      rotate: active ? -6 : 0,
                    }}
                    transition={glide}
                  >
                    <Icon aria-hidden className="workspace-hub__nav-icon" />
                  </m.span>
                  <span className="workspace-hub__tab-label">{label}</span>
                </m.button>
              );
            })}
          </div>
          <div className="workspace-hub__stage">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <m.div
                key={def.id}
                id="workspace-hub-panel"
                role="tabpanel"
                aria-labelledby={`workspace-hub-tab-${def.id}`}
                className="workspace-hub__panel"
                data-testid={`workspace-hub-${def.id}-content`}
                custom={direction}
                initial={{ opacity: 0, y: 14 * direction, scale: 0.995 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
                exit={{
                  opacity: 0,
                  y: -8 * direction,
                  transition: exit,
                }}
              >
                <def.Component />
              </m.div>
            </AnimatePresence>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
