import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { formatChord } from "@/lib/keymap";

/**
 * A chord from `@/lib/keymap` as key caps: `mod+shift+p` → ⌘ ⇧ P on macOS,
 * Ctrl Shift P elsewhere.
 *
 * CSS: BEM block `key-caps` (`src/styles/key-caps.css`).
 */
export function KeyCaps({ chord }: { chord: string }) {
  const caps = formatChord(chord);
  if (!caps.length) return null;
  return (
    <KbdGroup className="key-caps" aria-label={caps.join(" ")}>
      {caps.map((cap, i) => (
        <Kbd key={i} className="key-caps__key">
          {cap}
        </Kbd>
      ))}
    </KbdGroup>
  );
}
