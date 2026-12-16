import "@/styles/emoji-picker.css";

import { EmojiPicker } from "frimousse";

/**
 * Searchable emoji grid (frimousse), lazy-loaded by the panes that use it so
 * the picker and its emoji data stay out of the entry chunk. The emoji data
 * is fetched from the Emojibase CDN on first open, then cached by frimousse.
 *
 * @param props.onPick - Called with the chosen emoji character.
 * @param props.testIdPrefix - Prefix for the search, list and emoji test ids.
 *
 * Test ids: `<prefix>-emoji-search-input`, `<prefix>-emoji-list`,
 * `<prefix>-emoji-<label>-button`.
 *
 * CSS: `emoji-picker` block (`src/styles/emoji-picker.css`).
 *
 * @example
 * ```tsx
 * <EmojiPickerPanel onPick={(emoji) => setEmoji(emoji)} testIdPrefix="x" />
 * ```
 */
export default function EmojiPickerPanel({
  onPick,
  testIdPrefix,
}: {
  onPick: (emoji: string) => void;
  testIdPrefix: string;
}) {
  return (
    <EmojiPicker.Root
      className="emoji-picker"
      columns={8}
      onEmojiSelect={({ emoji }) => onPick(emoji)}
    >
      <EmojiPicker.Search
        className="emoji-picker__search"
        placeholder="Search emoji"
        autoFocus
        data-testid={`${testIdPrefix}-emoji-search-input`}
      />
      <EmojiPicker.Viewport className="emoji-picker__viewport">
        <EmojiPicker.Loading className="emoji-picker__message">
          Loading…
        </EmojiPicker.Loading>
        <EmojiPicker.Empty className="emoji-picker__message">
          No emoji found.
        </EmojiPicker.Empty>
        <EmojiPicker.List
          className="emoji-picker__list"
          data-testid={`${testIdPrefix}-emoji-list`}
          components={{
            CategoryHeader: ({ category, ...props }) => (
              <div className="emoji-picker__category" {...props}>
                {category.label}
              </div>
            ),
            Row: ({ children, ...props }) => (
              <div className="emoji-picker__row" {...props}>
                {children}
              </div>
            ),
            Emoji: ({ emoji, ...props }) => (
              <button
                className="emoji-picker__emoji"
                data-testid={`${testIdPrefix}-emoji-${emoji.label.toLowerCase().replace(/\s+/g, "-")}-button`}
                {...props}
              >
                {emoji.emoji}
              </button>
            ),
          }}
        />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  );
}
