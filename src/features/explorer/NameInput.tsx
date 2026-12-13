import {
  IconAlertCircle,
  IconArrowRight,
  IconArrowsUpDown,
  IconCornerDownLeft,
} from "@tabler/icons-react";
import * as React from "react";

import { useShake } from "@/components/craft/use-shake";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { FileIcon } from "@/lib/file-icons";
import {
  baseNameLength,
  type FileKind,
  KIND_LABEL,
  kindOf,
} from "@/lib/file-types";

/**
 * The inline text field used for both "new item" and "rename" rows.
 *
 * - Enter commits (if valid), Escape cancels.
 * - Blur commits a valid, non-empty value and cancels otherwise, so clicking
 *   away never leaves a half-typed row behind.
 * - On rename the base name is pre-selected, leaving the extension alone.
 * - `validate` runs on every keystroke; its message renders under the field
 *   and blocks commit. Pressing Enter on a refused name shakes the field
 *   (`useShake`) so the "no" is felt, not just read.
 * - `suggest` lists complete names to pick from — `hello_world` offers
 *   `hello_world.md`, `.csv`, … ; ↑/↓ move, Enter or click picks, Tab fills
 *   the field without committing. Used by both create and rename.
 * - `currentKind` (rename) flags suggestions that would change the editor the
 *   file opens in.
 *
 * CSS: BEM block `name-input` (`src/styles/name-input.css`).
 */
export function NameInput({
  initialValue = "",
  placeholder,
  action = "create",
  currentKind,
  validate,
  suggest,
  onCommit,
  onCancel,
  "data-testid": testId,
}: {
  initialValue?: string;
  placeholder?: string;
  /** Verb shown in the keyboard hint under the suggestions. */
  action?: "create" | "rename";
  currentKind?: FileKind;
  validate: (value: string) => string | null;
  suggest?: (value: string) => string[];
  onCommit: (value: string) => boolean;
  onCancel: () => void;
  "data-testid"?: string;
}) {
  const ref = React.useRef<HTMLInputElement>(null);
  const listId = React.useId();
  const [value, setValue] = React.useState(initialValue);
  const [touched, setTouched] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const done = React.useRef(false);
  const [shakeRef, shake] = useShake<HTMLDivElement>();

  const options = React.useMemo(
    () =>
      (suggest?.(value) ?? []).map((name) => ({ name, error: validate(name) })),
    [suggest, validate, value],
  );
  const firstUsable = options.findIndex((o) => !o.error);
  const activeIndex =
    options[active] && !options[active].error ? active : firstUsable;
  const showList = options.length > 0;
  const error = showList ? null : touched || value ? validate(value) : null;

  // The list scrolls when it is long: keep the keyboard choice in view.
  React.useEffect(() => {
    if (!showList || activeIndex < 0) return;
    document
      .getElementById(`${listId}-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [showList, activeIndex, listId]);

  React.useEffect(() => {
    const input = ref.current;
    if (!input) return;
    input.focus();
    input.setSelectionRange(0, baseNameLength(initialValue));
  }, [initialValue]);

  const finish = (commit: boolean, next = value) => {
    if (done.current) return;
    if (commit) {
      setTouched(true);
      if (validate(next) || !onCommit(next)) {
        shake();
        return;
      }
    } else {
      onCancel();
    }
    done.current = true;
  };

  const move = (step: 1 | -1) => {
    if (!options.length) return;
    let i = activeIndex;
    for (let n = 0; n < options.length; n++) {
      i = (i + step + options.length) % options.length;
      if (!options[i].error) break;
    }
    setActive(i);
  };

  return (
    <div ref={shakeRef} className="name-input">
      <Input
        ref={ref}
        data-testid={testId}
        value={value}
        placeholder={placeholder}
        aria-label={placeholder ?? (action === "rename" ? "New name" : "Name")}
        aria-invalid={Boolean(error) || undefined}
        role={suggest ? "combobox" : undefined}
        aria-expanded={suggest ? showList : undefined}
        aria-controls={showList ? listId : undefined}
        aria-activedescendant={
          showList && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        aria-autocomplete={suggest ? "list" : undefined}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          setValue(e.target.value);
          setActive(0);
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (showList && e.key === "ArrowDown") {
            e.preventDefault();
            move(1);
          } else if (showList && e.key === "ArrowUp") {
            e.preventDefault();
            move(-1);
          } else if (showList && e.key === "Tab" && activeIndex >= 0) {
            e.preventDefault();
            setValue(options[activeIndex].name);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (showList && activeIndex >= 0) {
              finish(true, options[activeIndex].name);
            } else {
              finish(true);
            }
          } else if (e.key === "Escape") {
            e.preventDefault();
            finish(false);
          }
        }}
        onBlur={() => {
          if (!value.trim() || validate(value)) finish(false);
          else finish(true);
        }}
        className={
          error
            ? "name-input__field name-input__field--invalid"
            : "name-input__field"
        }
      />
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={
            action === "rename" ? "Suggested new names" : "Suggested names"
          }
          data-testid={testId ? `${testId}-suggestions` : undefined}
          className="name-input__list"
        >
          {options.map((option, i) => {
            const dot = option.name.lastIndexOf(".");
            const kind = kindOf(option.name);
            const changesKind =
              currentKind !== undefined && kind !== currentKind;
            const selected = i === activeIndex;
            return (
              <li
                key={option.name}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                aria-disabled={Boolean(option.error) || undefined}
                data-testid={testId ? `${testId}-option-${i}` : undefined}
                // Keep focus in the input so blur does not cancel the draft.
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => !option.error && setActive(i)}
                onClick={() => !option.error && finish(true, option.name)}
                title={
                  option.error ??
                  (changesKind
                    ? `Opens as ${KIND_LABEL[kind]} instead of ${KIND_LABEL[currentKind]}. The content is kept as-is.`
                    : undefined)
                }
                className={[
                  "name-input__option",
                  selected && "name-input__option--selected",
                  option.error && "name-input__option--disabled",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <FileIcon name={option.name} />
                <span className="name-input__option-name">
                  {option.name.slice(0, dot)}
                  <span className="name-input__option-ext">
                    {option.name.slice(dot)}
                  </span>
                </span>
                <span className="name-input__option-kind">
                  {option.error ? (
                    "exists"
                  ) : changesKind ? (
                    <>
                      <IconArrowRight
                        aria-label="changes type to"
                        className="name-input__option-kind-icon"
                      />
                      {KIND_LABEL[kind]}
                    </>
                  ) : (
                    KIND_LABEL[kind]
                  )}
                </span>
              </li>
            );
          })}
          <li role="presentation" className="name-input__hint">
            <span className="name-input__hint-item">
              <IconArrowsUpDown aria-hidden className="name-input__hint-icon" />
              choose
            </span>
            <span className="name-input__hint-item">
              <IconCornerDownLeft
                aria-hidden
                className="name-input__hint-icon"
              />
              {action}
            </span>
            <span className="name-input__hint-item">
              <Kbd className="name-input__key">Tab</Kbd>
              fill
            </span>
            <span className="name-input__hint-item">
              <Kbd className="name-input__key">Esc</Kbd>
              cancel
            </span>
          </li>
        </ul>
      ) : null}
      {error ? (
        <div role="alert" className="name-input__error">
          <IconAlertCircle aria-hidden className="name-input__error-icon" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}
