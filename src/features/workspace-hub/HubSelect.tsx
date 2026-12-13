import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** One choice of a {@link HubSelect}. `""` is allowed (e.g. "Any time"). */
export type HubSelectOption = { value: string; label: string };

/** Stands in for `""`, which Radix Select reserves for "no value". */
const EMPTY = "__hub-select-empty__";

const toItem = (value: string) => (value === "" ? EMPTY : value);
const fromItem = (value: string) => (value === EMPTY ? "" : value);

/**
 * The Workspace hub's dropdown: the shadcn {@link Select} with a plain
 * `value` / `options` API, so sections can swap a native `<select>` for it
 * one-for-one. An option whose value is `""` works (mapped to a sentinel
 * internally). Long lists open as a popper below the trigger.
 *
 * @remarks
 * Accessibility: the trigger is a `combobox` button; give it a name with
 * `ariaLabel` or wrap it in a `<label>`.
 *
 * Test ids: the trigger takes `testId`; the list `${testId}-content`; each
 * item `${testId}-<value>-item` (`empty` for `""`).
 *
 * @param props.value - Current value (`""` allowed).
 * @param props.onChange - Called with the picked option's value.
 * @param props.options - Choices, in order.
 * @param props.placeholder - Shown when `value` matches no option.
 * @param props.className - Width / layout class for the trigger (BEM element).
 */
export function HubSelect({
  value,
  onChange,
  options,
  placeholder,
  ariaLabel,
  className,
  disabled,
  testId,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly HubSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  testId?: string;
}) {
  const known = options.some((o) => o.value === value);
  return (
    <Select
      value={known ? toItem(value) : undefined}
      onValueChange={(v) => onChange(fromItem(v))}
      disabled={disabled}
    >
      <SelectTrigger
        size="sm"
        aria-label={ariaLabel}
        className={className}
        data-testid={testId}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        data-testid={testId ? `${testId}-content` : undefined}
      >
        {options.map((o) => (
          <SelectItem
            key={o.value || EMPTY}
            value={toItem(o.value)}
            data-testid={
              testId ? `${testId}-${o.value || "empty"}-item` : undefined
            }
          >
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
