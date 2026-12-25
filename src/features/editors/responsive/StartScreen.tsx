import { m } from "motion/react";
import * as React from "react";

import { CardStack } from "@/components/craft/card-stack";
import { TextReveal } from "@/components/craft/text-reveal";
import { DeviceGlyph } from "@/features/editors/responsive/DeviceGlyph";
import { SiteForm } from "@/features/editors/responsive/SiteForm";
import { enter, exit } from "@/lib/motion";
import { findDevice, QUICK_DEVICES } from "@/lib/responsive-devices";

/**
 * Renders what a new `.responsive` file opens on: a pile of three devices
 * and the form asking for one or more web addresses.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: the pile fans out while the pointer or focus is anywhere
 * on the panel. The heading arrives word by word.
 *
 * Composition: render inside `AnimatePresence`; it lifts away once a site is
 * added.
 *
 * Test ids: root `responsive-start`; the form's use the base
 * `responsive-start-form`.
 *
 * CSS classes: `responsive-start` (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <StartScreen onOpen={addSites} />
 * ```
 *
 * @see {@link SiteForm}
 */
export function StartScreen({
  onOpen,
}: {
  /** Fires with the form's result; see {@link SiteForm}. */
  onOpen: React.ComponentProps<typeof SiteForm>["onOpen"];
}) {
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  return (
    <m.div
      className="responsive-start"
      data-testid="responsive-start"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: enter }}
      exit={{ opacity: 0, scale: 1.03, transition: exit }}
    >
      <div
        className="responsive-start__panel"
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        <div aria-hidden className="responsive-start__art">
          <CardStack fanned={hovered || focused}>
            {QUICK_DEVICES.map(({ id, device }) => (
              <span key={id} className="responsive-start__card">
                <DeviceGlyph device={findDevice(device, [])} />
              </span>
            ))}
          </CardStack>
        </div>
        <h2 className="responsive-start__title">
          <TextReveal text="See your sites on every screen" />
        </h2>
        <p className="responsive-start__text">
          Add one web address, or paste several. Each site gets its own board,
          where you place phones, tablets and computers side by side.
        </p>
        <SiteForm
          autoFocus
          onOpen={onOpen}
          data-testid="responsive-start-form"
        />
      </div>
    </m.div>
  );
}
