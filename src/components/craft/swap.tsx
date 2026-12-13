import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { exit, glide, pop, quick } from "@/lib/motion";

/**
 * Text swap: when the label changes ("Copy CSS" → "Copied"), the old words
 * lift away blurred, the new ones settle in, and the box morphs to the new
 * width so the button around it never jumps.
 *
 * @param props.children - The current label. Its text is the swap key.
 * @param props.id - Optional explicit key, when the same text should still
 *   count as a change (or different text should not).
 * @param props.className - Mixed onto the root.
 *
 * CSS: BEM block `text-swap` (`src/styles/craft.css`).
 */
export function TextSwap({
  children,
  id,
  className,
}: {
  children: React.ReactNode;
  id?: string;
  className?: string;
}) {
  const key = id ?? (typeof children === "string" ? children : "face");
  return (
    <m.span
      layout
      transition={{ layout: glide }}
      className={cn("text-swap", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={key}
          className="text-swap__face"
          initial={{ opacity: 0, y: "0.45em", filter: "blur(3px)" }}
          animate={{
            opacity: 1,
            y: "0em",
            filter: "blur(0px)",
            transition: quick,
          }}
          exit={{
            opacity: 0,
            y: "-0.45em",
            filter: "blur(3px)",
            transition: exit,
          }}
        >
          {children}
        </m.span>
      </AnimatePresence>
    </m.span>
  );
}

/**
 * Icon swap: one icon turns into another — the old one shrinks and spins
 * out blurred while the new one springs in. `id` names the state
 * (`"copy"` / `"done"`); the icon itself is the children.
 *
 * @param props.id - The state the icon stands for; a new id swaps.
 * @param props.children - The icon for that state.
 * @param props.className - Mixed onto the root (size it like the icon).
 *
 * CSS: BEM block `icon-swap` (`src/styles/craft.css`).
 *
 * @example
 * ```tsx
 * <IconSwap id={copied ? "done" : "copy"}>
 *   {copied ? <SuccessCheck /> : <IconCopy aria-hidden />}
 * </IconSwap>
 * ```
 */
export function IconSwap({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("icon-swap", className)}>
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={id}
          className="icon-swap__face"
          initial={{ opacity: 0, scale: 0.4, rotate: -45, filter: "blur(2px)" }}
          animate={{
            opacity: 1,
            scale: 1,
            rotate: 0,
            filter: "blur(0px)",
            transition: { ...pop, opacity: quick, filter: quick },
          }}
          exit={{
            opacity: 0,
            scale: 0.4,
            rotate: 45,
            filter: "blur(2px)",
            transition: exit,
          }}
        >
          {children}
        </m.span>
      </AnimatePresence>
    </span>
  );
}
