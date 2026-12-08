import { SORT_OPTIONS } from "@/store/actions";
import type { HomeViewPrefs } from "@/store/ui-slice";

/**
 * How Home orders its cards: the explorer's "Sort by" keys, plus "custom" —
 * the tree's own manual order, which dragging cards in Folders sets.
 */
export type HomeSortKey = HomeViewPrefs["sort"];

export const HOME_SORT_OPTIONS: { key: HomeSortKey; label: string }[] = [
  { key: "custom", label: "Custom (drag to reorder)" },
  ...SORT_OPTIONS,
];
