import { m } from "motion/react";
import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { TagDot } from "@/components/tag-chip";
import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";
import { type FileKind, KIND_LABEL, kindOf } from "@/lib/file-types";
import { useAppSelector } from "@/store";
import type { SmartFolder, SmartRule } from "@/store/meta-slice";
import { collator, getPath } from "@/store/selectors";
import { Collapse } from "@/features/workspace-hub/hub-motion";
import {
  HubSelect,
  type HubSelectOption,
} from "@/features/workspace-hub/HubSelect";

const DAY_OPTIONS = [1, 3, 7, 14, 30, 90, 365];
const SIZE_OPTIONS: { label: string; value: number }[] = [
  { label: "100 KB", value: 100 * 1024 },
  { label: "1 MB", value: 1024 * 1024 },
  { label: "10 MB", value: 10 * 1024 * 1024 },
];
const DAY_OPTIONS_LIST: HubSelectOption[] = [
  { value: "", label: "Any time" },
  ...DAY_OPTIONS.map((d) => ({
    value: String(d),
    label: d === 1 ? "1 day" : `${d} days`,
  })),
];
const LINK_OPTIONS: HubSelectOption[] = [
  { value: "any", label: "Any" },
  { value: "orphan", label: "Nothing links here" },
  { value: "linked", label: "Linked from another file" },
];

/**
 * Form for one custom smart folder: its name and every rule field — kinds,
 * tags (or "untagged"), edited / created within, name contains, folder,
 * links and minimum size. Saves through `onSave`; nothing is stored until
 * then.
 *
 * Test ids: `rule-editor` (root), `rule-editor-name-input`,
 * `rule-editor-kind-<kind>-button`, `rule-editor-tag-<id>-button`,
 * `rule-editor-untagged-input`, `rule-editor-edited-select`,
 * `rule-editor-created-select`, `rule-editor-contains-input`,
 * `rule-editor-folder-select`, `rule-editor-links-select`,
 * `rule-editor-size-select`, `rule-editor-save-button`,
 * `rule-editor-cancel-button`, `rule-editor-error-message`.
 *
 * CSS: BEM block `hub-form` (`src/styles/hub-files.css`).
 *
 * @param props.initial - The folder being edited (a new one has a fresh id).
 * @param props.onSave - Called with the finished folder.
 * @param props.onCancel - Leaves without saving.
 */
export function RuleEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: SmartFolder;
  onSave: (folder: SmartFolder) => void;
  onCancel: () => void;
}) {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const [name, setName] = React.useState(initial.name);
  const [rule, setRule] = React.useState<SmartRule>(initial.rule);
  const [error, setError] = React.useState<string | null>(null);
  const set = (patch: Partial<SmartRule>) =>
    setRule((r) => ({ ...r, ...patch }));

  const kinds = React.useMemo(() => {
    const present = new Set<FileKind>();
    for (const n of Object.values(nodes)) {
      if (n.type === "file") present.add(kindOf(n.name));
    }
    for (const k of rule.kinds) present.add(k as FileKind);
    return [...present].sort((a, b) =>
      collator.compare(KIND_LABEL[a], KIND_LABEL[b]),
    );
  }, [nodes, rule.kinds]);

  const folders = React.useMemo(
    () =>
      Object.values(nodes)
        .filter((n) => n.type === "folder")
        .map((n) => ({ id: n.id, path: getPath(nodes, n.id).join(" / ") }))
        .sort((a, b) => collator.compare(a.path, b.path)),
    [nodes],
  );

  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const save = () => {
    if (!name.trim()) {
      setError("Give the smart folder a name.");
      return;
    }
    onSave({ id: initial.id, name: name.trim(), rule });
  };

  return (
    <div className="hub-form__panel" data-testid="rule-editor">
      <label className="hub-form__field">
        <span className="hub-form__field-label">Name</span>
        <input
          className="hub-form__input"
          value={name}
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
          placeholder="Work notes this month"
          data-testid="rule-editor-name-input"
        />
      </label>
      <div className="hub-form__field">
        <span className="hub-form__field-label">File types (any if none)</span>
        <div className="hub-form__chips">
          {kinds.map((k) => (
            <m.button
              key={k}
              whileTap={{ scale: 0.94 }}
              transition={glide}
              type="button"
              aria-pressed={rule.kinds.includes(k)}
              className={cn(
                "hub-form__chip",
                rule.kinds.includes(k) && "hub-form__chip--on",
              )}
              onClick={() => set({ kinds: toggle(rule.kinds, k) })}
              data-testid={`rule-editor-kind-${k}-button`}
            >
              {KIND_LABEL[k]}
            </m.button>
          ))}
        </div>
      </div>
      <div className="hub-form__field">
        <span className="hub-form__field-label">Tags (all of them)</span>
        <div className="hub-form__chips">
          {Object.values(tags).length === 0 ? (
            <span className="hub-section__lead">No tags yet.</span>
          ) : (
            Object.values(tags)
              .sort((a, b) => collator.compare(a.name, b.name))
              .map((t) => (
                <m.button
                  key={t.id}
                  whileTap={{ scale: 0.94 }}
                  transition={glide}
                  type="button"
                  aria-pressed={rule.tags.includes(t.id)}
                  disabled={!!rule.untagged}
                  className={cn(
                    "hub-form__chip",
                    rule.tags.includes(t.id) && "hub-form__chip--on",
                  )}
                  onClick={() => set({ tags: toggle(rule.tags, t.id) })}
                  data-testid={`rule-editor-tag-${t.id}-button`}
                >
                  <TagDot tag={t} />
                  {t.name}
                </m.button>
              ))
          )}
          <label className="hub-form__label">
            <Checkbox
              checked={!!rule.untagged}
              onChange={(e) =>
                set({
                  untagged: e.target.checked,
                  tags: e.target.checked ? [] : rule.tags,
                })
              }
              data-testid="rule-editor-untagged-input"
            />
            Only untagged files
          </label>
        </div>
      </div>
      <div className="hub-form__grid">
        <label className="hub-form__field">
          <span className="hub-form__field-label">Edited within</span>
          <HubSelect
            className="hub-form__select hub-form__select--block"
            value={String(rule.editedWithinDays ?? "")}
            onChange={(v) => set({ editedWithinDays: v ? Number(v) : null })}
            options={DAY_OPTIONS_LIST}
            testId="rule-editor-edited-select"
          />
        </label>
        <label className="hub-form__field">
          <span className="hub-form__field-label">Created within</span>
          <HubSelect
            className="hub-form__select hub-form__select--block"
            value={String(rule.createdWithinDays ?? "")}
            onChange={(v) => set({ createdWithinDays: v ? Number(v) : null })}
            options={DAY_OPTIONS_LIST}
            testId="rule-editor-created-select"
          />
        </label>
        <label className="hub-form__field">
          <span className="hub-form__field-label">Name contains</span>
          <input
            className="hub-form__input"
            value={rule.nameContains}
            onChange={(e) => set({ nameContains: e.target.value })}
            placeholder="e.g. draft"
            data-testid="rule-editor-contains-input"
          />
        </label>
        <label className="hub-form__field">
          <span className="hub-form__field-label">Inside folder</span>
          <HubSelect
            className="hub-form__select hub-form__select--block"
            value={rule.folderId ?? ""}
            onChange={(v) => set({ folderId: v || null })}
            options={[
              { value: "", label: "Anywhere" },
              ...folders.map((f) => ({ value: f.id, label: f.path })),
            ]}
            testId="rule-editor-folder-select"
          />
        </label>
        <label className="hub-form__field">
          <span className="hub-form__field-label">Links</span>
          <HubSelect
            className="hub-form__select hub-form__select--block"
            value={rule.links}
            onChange={(v) => set({ links: v as SmartRule["links"] })}
            options={LINK_OPTIONS}
            testId="rule-editor-links-select"
          />
        </label>
        <label className="hub-form__field">
          <span className="hub-form__field-label">At least</span>
          <HubSelect
            className="hub-form__select hub-form__select--block"
            value={String(rule.minSize ?? "")}
            onChange={(v) => set({ minSize: v ? Number(v) : null })}
            options={[
              { value: "", label: "Any size" },
              ...SIZE_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              })),
            ]}
            testId="rule-editor-size-select"
          />
        </label>
      </div>
      <Collapse open={!!error}>
        <p
          className="hub-form__error"
          role="alert"
          data-testid="rule-editor-error-message"
        >
          {error}
        </p>
      </Collapse>
      <div className="hub-form">
        <Button size="sm" onClick={save} data-testid="rule-editor-save-button">
          Save smart folder
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onCancel}
          data-testid="rule-editor-cancel-button"
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
