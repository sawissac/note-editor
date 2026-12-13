import * as React from "react";

import { cn } from "@/lib/cn";

export type CheckboxProps = Omit<React.ComponentProps<"input">, "type"> & {
  /**
   * Shows the mixed state (some but not all children picked): a dash
   * instead of the tick. Sets the native `indeterminate` property, which
   * has no HTML attribute.
   */
  indeterminate?: boolean;
};

/**
 * Checkbox with an animated check: checking fills the box with the accent
 * and draws the tick in one stroke; unchecking rubs it back out. The mixed
 * state draws a dash. A real `<input type="checkbox">` underneath, so
 * forms, labels, keyboard and `onChange` work as with a native one —
 * controlled or not.
 *
 * Local to this app (not in upstream compacto-ui).
 *
 * @param props.indeterminate - Mixed state (dash).
 * @param props.className - Merged onto the wrapping span; size the box
 *   here (default `size-3.5`, `size-5` on touch).
 * @param props.ref - Forwarded to the `<input>`.
 * @param props["data-testid"] - Lands on the `<input>`, like every other
 *   prop.
 *
 * @example
 * ```tsx
 * <label className="pane-field__check">
 *   <Checkbox checked={on} onChange={(e) => setOn(e.target.checked)} data-testid="x-checkbox" />
 *   Hidden network
 * </label>
 * ```
 */
function Checkbox({
  className,
  indeterminate = false,
  ref,
  ...props
}: CheckboxProps) {
  const inner = React.useRef<HTMLInputElement>(null);
  const setRef = React.useCallback(
    (node: HTMLInputElement | null) => {
      inner.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  React.useLayoutEffect(() => {
    if (inner.current) inner.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <span
      data-slot="checkbox"
      className={cn(
        "group/checkbox relative inline-grid size-3.5 shrink-0 place-items-center align-middle pointer-coarse:size-5",
        className,
      )}
    >
      <input
        ref={setRef}
        type="checkbox"
        data-slot="checkbox-input"
        className={cn(
          "border-app-border-mid bg-app-panel col-start-1 row-start-1 m-0 size-full cursor-pointer appearance-none rounded-[4px] border outline-none",
          "transition-[background-color,border-color,scale] duration-(--motion-duration-fast) ease-(--motion-ease-standard)",
          "hover:border-app-border-accent active:scale-85",
          "checked:border-app-accent checked:bg-app-accent indeterminate:border-app-accent indeterminate:bg-app-accent",
          "focus-visible:ring-app-accent focus-visible:ring-offset-app-bg focus-visible:ring-2 focus-visible:ring-offset-1",
          "disabled:cursor-not-allowed disabled:opacity-50",
        )}
        {...props}
      />
      <svg
        viewBox="0 0 16 16"
        aria-hidden
        className="stroke-app-on-solid pointer-events-none col-start-1 row-start-1 size-full fill-none stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path
          d="M4 8.4 6.7 11 12 5.4"
          pathLength={1}
          className="transition-[stroke-dashoffset] duration-(--motion-duration-fast) ease-(--motion-ease-accelerate) [stroke-dasharray:1] [stroke-dashoffset:1] group-has-checked/checkbox:delay-50 group-has-checked/checkbox:duration-(--motion-duration-base) group-has-checked/checkbox:ease-(--motion-ease-standard) group-has-checked/checkbox:[stroke-dashoffset:0]"
        />
        <path
          d="M4.5 8h7"
          pathLength={1}
          className="transition-[stroke-dashoffset] duration-(--motion-duration-fast) ease-(--motion-ease-standard) [stroke-dasharray:1] [stroke-dashoffset:1] group-has-indeterminate/checkbox:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
  );
}

export { Checkbox };
