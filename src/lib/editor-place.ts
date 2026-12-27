import { isCoarsePointer } from "@/lib/use-media-query";

/** Files whose place is kept; the ones left longest ago are dropped first. */
const MAX_PLACES = 200;

/**
 * Remembers where the user was in each file (scroll, caret), so an editor
 * that was unmounted by a tab switch opens again at the same spot. Kept in
 * memory only: a reload starts every file at its top.
 *
 * Each editor stores its own kind of place under its own key (a file id, a
 * Monaco model path).
 */
export function createPlaceStore<T>() {
  const places = new Map<string, T>();
  return {
    remember(key: string, place: T) {
      // Re-inserted, so the map stays in "last left" order.
      places.delete(key);
      places.set(key, place);
      if (places.size > MAX_PLACES) {
        const oldest = places.keys().next().value;
        if (oldest !== undefined) places.delete(oldest);
      }
    },
    recall: (key: string) => places.get(key),
  };
}

/**
 * Whether an editor that comes back may take the focus: nothing holds it, or
 * it is on the tab that was just clicked. Focus in the explorer, a dialog or
 * a search field stays where it is, and touch screens never get a keyboard
 * popping up by itself.
 */
export function canTakeFocus() {
  if (isCoarsePointer()) return false;
  const active = document.activeElement;
  return (
    !active ||
    active === document.body ||
    active.closest('[role="tab"]') !== null
  );
}
