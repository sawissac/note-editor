import "@/styles/prompter-variants.css";

import { m } from "motion/react";
import * as React from "react";

import { ScrollRow } from "@/components/scroll-row";
import { PrompterTooltip } from "@/features/editors/PrompterTooltip";
import { cn } from "@/lib/cn";
import { enter, exit, glide } from "@/lib/motion";
import type { PromptVariant } from "@/lib/prompter-doc";

type VariantPickerProps = {
  variants: readonly PromptVariant[];
  /** How many there are; more than `variants` when the list was cut. */
  total: number;
  /** The picked variant's id; `null` for "All". */
  picked: string | null;
  onPick: (id: string | null) => void;
};

/** The pills only name the variants: their prompts may change under them. */
function samePills(a: VariantPickerProps, b: VariantPickerProps) {
  return (
    a.total === b.total &&
    a.picked === b.picked &&
    a.onPick === b.onPick &&
    a.variants.length === b.variants.length &&
    a.variants.every((v, i) => {
      const other = b.variants[i];
      return (
        v.id === other.id && v.label === other.label && v.gist === other.gist
      );
    })
  );
}

/**
 * The options of a forked chain as a row of pills: "All" shows the prompt
 * with its options listed, the others the prompt with that option taken.
 * The highlight slides to the picked pill. Typing in the chain leaves the
 * pills alone until one's first words change.
 *
 * Test ids: `prompter-variants`, `prompter-variants-all-button`,
 * `prompter-variants-<variantId>-button`, `prompter-variants-more-message`.
 *
 * CSS: BEM block `prompter-variants` (`src/styles/prompter-variants.css`).
 */
export const VariantPicker = React.memo(function VariantPicker({
  variants,
  total,
  picked,
  onPick,
}: VariantPickerProps) {
  const thumb = `prompter-variants-thumb-${React.useId()}`;
  const pill = (
    id: string | null,
    label: string,
    hint: string,
    testId: string,
  ) => (
    <PrompterTooltip key={testId} label={hint}>
      <button
        type="button"
        className={cn(
          "prompter-variants__pill",
          picked === id && "prompter-variants__pill--picked",
        )}
        aria-pressed={picked === id}
        data-testid={testId}
        onClick={() => onPick(id)}
      >
        {picked === id ? (
          <m.span
            aria-hidden
            layoutId={thumb}
            className="prompter-variants__thumb"
            transition={glide}
          />
        ) : null}
        <span className="prompter-variants__label">{label}</span>
      </button>
    </PrompterTooltip>
  );

  return (
    <m.div
      className="prompter-variants"
      role="group"
      aria-label="Options"
      data-testid="prompter-variants"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1, transition: enter }}
      exit={{ height: 0, opacity: 0, transition: exit }}
    >
      <ScrollRow
        className="prompter-variants__scroller"
        contentClassName="prompter-variants__track"
        label="options"
        testId="prompter-variants-row"
      >
        {pill(
          null,
          "All",
          "The whole prompt, options listed",
          "prompter-variants-all-button",
        )}
        {variants.map((v) =>
          pill(
            v.id,
            v.label,
            v.gist || "This option is still empty",
            `prompter-variants-${v.id}-button`,
          ),
        )}
        {total > variants.length ? (
          <span
            className="prompter-variants__more"
            data-testid="prompter-variants-more-message"
          >
            +{total - variants.length} more
          </span>
        ) : null}
      </ScrollRow>
    </m.div>
  );
}, samePills);
