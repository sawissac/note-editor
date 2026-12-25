import {
  IconArrowUp,
  IconPlus,
  IconRepeat,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { PanelAction } from "@/features/editors/string-builder/PanelAction";
import { TemplateCode } from "@/features/editors/string-builder/TemplateCode";
import { cn } from "@/lib/cn";
import { enter, exit, glide } from "@/lib/motion";
import type { StringParam } from "@/lib/string-functions";
import {
  canClear,
  moveChangeUp,
  removeChange,
  removeTag,
  setSetting,
  showValue,
  type TagEdit,
  type TagPart,
  type TagSetting,
  type TagView,
  typedCode,
} from "@/lib/string-tag";
import type { Span } from "@/lib/string-template";

/** An edit, worked out on the text as it is when it is made. */
export type EditTag = (
  change: (view: TagView, text: string) => TagEdit | null,
  options?: {
    /** Edits with the same key in a row are undone together. */
    key?: string;
    /** The control goes away with this edit, so the editor takes the focus. */
    leaves?: boolean;
  },
) => void;

/** What is usually wanted between repeats. */
const BETWEEN = [
  { id: "line", label: "New line", value: "\n" },
  { id: "comma", label: "Comma", value: "," },
  { id: "space", label: "Space", value: " " },
  { id: "nothing", label: "Nothing", value: "" },
] as const;

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/**
 * One setting as a labelled field. Every usable value goes into the text as
 * it is typed; one that is not (a number half typed) stays in the field, is
 * marked, and is dropped when the field is left. In a number, the up and
 * down arrows count.
 */
function SettingField({
  label,
  param,
  setting,
  clearable,
  testId,
  onCode,
  onShow,
  onRemove,
}: {
  label: string;
  param: StringParam;
  /** Absent while it is left out of the code. */
  setting?: TagSetting;
  /** May be left empty. */
  clearable: boolean;
  testId: string;
  /**
   * Fires on every usable value.
   * @param code - the setting as code; null to leave it out
   */
  onCode: (code: string | null) => void;
  /** Fires on a click on a setting that is worked out by code. */
  onShow: (span: Span) => void;
  /** Fires on the × of one option of many; without it there is none. */
  onRemove?: () => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const id = React.useId();
  const code = setting?.value === null ? setting.code : null;
  const shown = draft ?? (setting?.value ? showValue(setting.value) : "");
  const usable = (typed: string) =>
    (clearable && typed === "") || typedCode(typed, param) !== null;
  const type = (typed: string) => {
    setDraft(typed);
    if (usable(typed)) {
      onCode(clearable && typed === "" ? null : typedCode(typed, param));
    }
  };
  return (
    <div
      className={cn(
        "piece-editor__field",
        !param.number && "piece-editor__field--long",
      )}
    >
      <label className="piece-editor__label" htmlFor={id}>
        {label}
      </label>
      <div className="piece-editor__control">
        {code !== null ? (
          <button
            id={id}
            type="button"
            className="piece-editor__code"
            title="Worked out by code. Click to show it in the text."
            data-testid={testId}
            onClick={() => setting && onShow(setting)}
          >
            <TemplateCode
              code={`{{ ${code} }}`}
              from={3}
              to={3 + code.length}
            />
          </button>
        ) : (
          <input
            id={id}
            type="text"
            inputMode={param.number ? "decimal" : undefined}
            className="piece-editor__input"
            placeholder={clearable ? "optional" : undefined}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={(draft !== null && !usable(draft)) || undefined}
            data-testid={testId}
            value={shown}
            onChange={(event) => type(event.target.value)}
            onBlur={() => setDraft(null)}
            onKeyDown={(event) => {
              const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
              if (!step || !param.number) return;
              event.preventDefault();
              const next = Number(shown || 0) + step;
              if (Number.isFinite(next)) {
                type(String(Number(next.toPrecision(15))));
              }
            }}
          />
        )}
        {onRemove ? (
          <button
            type="button"
            className="piece-editor__remove-option"
            aria-label={`Remove ${label.toLowerCase()}`}
            data-testid={`${testId}-remove-button`}
            onClick={onRemove}
          >
            <IconX className="piece-editor__small-icon" aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Every setting of the piece or of one change. */
function PartSettings({
  part,
  index,
  onEdit,
  onShow,
}: {
  part: TagPart;
  /** Its place in the tag: 0 is the piece, changes follow. */
  index: number;
  onEdit: EditTag;
  onShow: (span: Span) => void;
}) {
  const set = (at: number, code: string | null) =>
    onEdit((view) => setSetting(view, index, at, code), {
      key: `${index}:${at}`,
    });
  const fields = part.rest
    ? part.settings.map(() => part.params[0])
    : part.params;
  if (!fields.length && !part.rest) return null;
  return (
    <div className="piece-editor__fields">
      {fields.map((param, at) => (
        <SettingField
          key={at}
          label={
            part.rest ? `${capital(param.name)} ${at + 1}` : capital(param.name)
          }
          param={param}
          setting={part.settings[at]}
          clearable={canClear(part, at)}
          testId={`piece-editor-setting-${index}-${at}`}
          onCode={(code) => set(at, code)}
          onShow={onShow}
          onRemove={
            part.rest && fields.length > 1
              ? () =>
                  onEdit((view) => setSetting(view, index, at, null), {
                    leaves: true,
                  })
              : undefined
          }
        />
      ))}
      {part.rest ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="piece-editor__more"
          data-testid="piece-editor-add-option-button"
          onClick={() => {
            const next = part.settings.length;
            onEdit((view) =>
              setSetting(view, index, next, `"option ${next + 1}"`),
            );
          }}
        >
          <IconPlus aria-hidden />
          Add an option
        </Button>
      ) : null}
    </div>
  );
}

/** Title and explanation of what a tag makes. */
function describe({ parts: [first], savedAs }: TagView) {
  const saved = savedAs ? `, saved as ${savedAs}` : "";
  switch (first.kind) {
    case "repeat":
      return {
        title: "Repeat",
        text: "Writes the text up to {{ end }} this many times.",
      };
    case "text":
      return { title: `Your text${saved}`, text: null };
    case "saved":
      return {
        title: `${first.word}${saved}`,
        text: "The text you saved under this name.",
      };
    default:
      return {
        title: `${first.piece?.label ?? first.word}${saved}`,
        text: first.piece?.summary ?? null,
      };
  }
}

/** Changes with a key that stays the same when they trade places. */
function keyed(changes: TagPart[]) {
  const seen = new Map<string, number>();
  return changes.map((part, i) => {
    const nth = (seen.get(part.word) ?? 0) + 1;
    seen.set(part.word, nth);
    return { part, index: i + 1, id: `${part.word}-${nth}` };
  });
}

/**
 * Bottom of the string builder's panel, where it can grow without moving the
 * list being clicked: the piece at the cursor as a form. Its settings are fields, its changes a list to reorder and remove,
 * so nothing has to be edited as code. Inside a repeated text it is the
 * repeat that is shown. Without a piece it says how to get one, or nothing.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: every field holds only what is being typed; the text in
 * the editor is the one source. Typing in a field changes the text at once.
 * It is a preview of the template, not of the result: that takes a Build.
 *
 * Accessibility: every field has a label; numbers count with the up and down
 * arrow keys. After something is removed the editor takes the focus.
 *
 * Test ids: `piece-editor`, `piece-editor-note-message`,
 * `piece-editor-change-text-button`, `piece-editor-remove-button`,
 * `piece-editor-setting-<part>-<place>` (`…-remove-button` for an option),
 * `piece-editor-add-option-button`, `piece-editor-between-<id>-button`,
 * `piece-editor-changes-list`, `piece-editor-change-<place>-up-button`,
 * `piece-editor-change-<place>-remove-button`,
 * `piece-editor-add-change-button`, `piece-editor-show-text-button`,
 * `piece-editor-repeat-button`.
 *
 * CSS classes: BEM block `piece-editor` (`src/styles/string-builder.css`).
 *
 * Edge cases: a setting worked out by code (`padStart(counter)`) is shown as
 * that code; a click selects it in the editor.
 *
 * @example
 * ```tsx
 * <PieceEditor
 *   view={readTagAt(text, template, selection)}
 *   note={null}
 *   canChangeText={false}
 *   onEdit={edit}
 *   onAddChange={() => guide.current?.show("changes")}
 *   onShow={({ start, end }) => editor.reveal(start, end)}
 * />
 * ```
 */
export function PieceEditor({
  view,
  note,
  canChangeText,
  onEdit,
  onAddChange,
  onShow,
}: {
  /** The tag to edit; null when the cursor is at none. */
  view: TagView | null;
  /** Said in place of the form; null for nothing at all. */
  note: string | null;
  /** Plain text is selected, so the note comes with a button to change it. */
  canChangeText: boolean;
  onEdit: EditTag;
  /** Fires on "Add a change" and on "Change this text". */
  onAddChange: () => void;
  /**
   * Fires on whatever points at a place in the template.
   * @param span - the place
   */
  onShow: (span: Span) => void;
}) {
  if (!view) {
    if (!note) return null;
    return (
      <div className="piece-editor piece-editor--resting">
        <p
          className="piece-editor__note"
          data-testid="piece-editor-note-message"
        >
          {note}
        </p>
        {canChangeText ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="piece-editor-change-text-button"
            onClick={onAddChange}
          >
            Change this text
          </Button>
        ) : null}
      </div>
    );
  }

  const [first, ...changes] = view.parts;
  const { title, text } = describe(view);
  const { repeats, within } = view;
  const between = first.settings[1]?.value ?? (first.settings[1] ? null : "");
  return (
    <section
      className="piece-editor"
      aria-label="Piece at your cursor"
      data-testid="piece-editor"
    >
      <m.div
        key={view.start}
        className="piece-editor__body"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: enter }}
      >
        <header className="piece-editor__header">
          <h2 className="piece-editor__title">{title}</h2>
          <PanelAction
            label={
              first.kind === "repeat"
                ? "Stop repeating. The text stays, once."
                : "Take this piece out of the text"
            }
            testId="piece-editor-remove-button"
            onClick={() => onEdit(removeTag, { leaves: true })}
          >
            <IconTrash aria-hidden />
          </PanelAction>
        </header>
        {text ? <p className="piece-editor__text">{text}</p> : null}

        <PartSettings part={first} index={0} onEdit={onEdit} onShow={onShow} />
        {first.kind === "repeat" ? (
          <div
            className="piece-editor__choices"
            role="group"
            aria-label="Between"
          >
            {BETWEEN.map(({ id, label, value }) => (
              <button
                key={id}
                type="button"
                className={cn(
                  "builder-chip",
                  between === value && "builder-chip--current",
                )}
                aria-pressed={between === value}
                data-testid={`piece-editor-between-${id}-button`}
                onClick={() =>
                  onEdit((now) =>
                    setSetting(
                      now,
                      0,
                      1,
                      value ? typedCode(showValue(value), { name: id }) : null,
                    ),
                  )
                }
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}

        {changes.length ? (
          <ol
            className="piece-editor__changes"
            aria-label="Changes, first to last"
            data-testid="piece-editor-changes-list"
          >
            <AnimatePresence initial={false} mode="popLayout">
              {keyed(changes).map(({ part, index, id }) => (
                <m.li
                  key={id}
                  layout="position"
                  className="piece-editor__change"
                  title={part.piece?.summary}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  transition={{ layout: glide }}
                >
                  <div className="piece-editor__change-head">
                    <span className="piece-editor__change-title">
                      {part.piece?.label ?? part.word}
                    </span>
                    {index > 1 ? (
                      <PanelAction
                        label="Do this one step earlier"
                        testId={`piece-editor-change-${index}-up-button`}
                        onClick={() =>
                          onEdit((now) => moveChangeUp(now, index))
                        }
                      >
                        <IconArrowUp aria-hidden />
                      </PanelAction>
                    ) : null}
                    <PanelAction
                      label="Remove this change"
                      testId={`piece-editor-change-${index}-remove-button`}
                      onClick={() =>
                        onEdit((now) => removeChange(now, index), {
                          leaves: true,
                        })
                      }
                    >
                      <IconX aria-hidden />
                    </PanelAction>
                  </div>
                  <PartSettings
                    part={part}
                    index={index}
                    onEdit={onEdit}
                    onShow={onShow}
                  />
                </m.li>
              ))}
            </AnimatePresence>
          </ol>
        ) : null}

        <div className="piece-editor__footer">
          {first.kind === "repeat" ? (
            repeats ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="piece-editor-show-text-button"
                onClick={() => onShow(repeats.body)}
              >
                Select the repeated text
              </Button>
            ) : null
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="piece-editor-add-change-button"
              onClick={onAddChange}
            >
              <IconPlus aria-hidden />
              Add a change
            </Button>
          )}
          {within ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="piece-editor-repeat-button"
              onClick={() => onShow(within)}
            >
              <IconRepeat aria-hidden />
              Edit the repeat around it
            </Button>
          ) : null}
        </div>
      </m.div>
    </section>
  );
}
