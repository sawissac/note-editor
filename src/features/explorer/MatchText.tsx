import * as React from "react";

/**
 * `text` with the characters at `indices` wrapped in a `<mark>` carrying
 * `markClassName` (each caller's own BEM element, e.g. `tree-row__match`).
 * Runs of neighbouring characters share one mark.
 */
export function MatchText({
  text,
  indices,
  markClassName,
}: {
  text: string;
  indices?: readonly number[];
  markClassName: string;
}) {
  if (!indices?.length) return <>{text}</>;
  const hit = new Set(indices);
  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const on = hit.has(i);
    let j = i;
    while (j < text.length && hit.has(j) === on) j++;
    const chunk = text.slice(i, j);
    parts.push(
      on ? (
        <mark key={i} className={markClassName}>
          {chunk}
        </mark>
      ) : (
        chunk
      ),
    );
    i = j;
  }
  return <>{parts}</>;
}
