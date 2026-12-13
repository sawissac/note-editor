import "@/styles/bulk-rename.css";

import { IconArrowRight, IconPencil } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/cn";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  applyRenames,
  inTreeOrder,
  planRenames,
  type RenamePlanRow,
  type RenameRule,
} from "@/store/bulk-actions";
import { uiActions } from "@/store/ui-slice";

type Mode = RenameRule["mode"];

/**
 * Renames every row in `ui.bulkRenameIds` by one rule, with a live preview:
 *
 * - **Find & replace** — text (or a regex, `$1` for groups) in each name,
 *   optionally case-sensitive;
 * - **Prefix / suffix** — text added before and after each name;
 * - **Numbered** — a pattern per row: `{name}` the old name, `{n}` the
 *   row's number (`{n:3}` zero-padded to 3), `{ext}` the extension,
 *   `{date}` today (YYYY-MM-DD). Rows are numbered in tree order.
 *
 * "Keep extensions" (on by default) applies the rule to the name without
 * its extension. The preview lists old → new per row; a row that would
 * clash (a name taken in its folder, two rows on one name, a change of
 * Word / Excel / PDF type, invalid characters) or is unchanged says why
 * and is skipped. Rename applies the others; note links follow through
 * `note-link-sync`.
 *
 * Test ids: `bulk-rename-dialog` (root), `bulk-rename-dialog-mode-<mode>-trigger`,
 * `-find-input`, `-replace-input`, `-regex-switch`, `-case-switch`,
 * `-prefix-input`, `-suffix-input`, `-pattern-input`, `-start-input`,
 * `-keep-ext-switch`, `-error-message`, `-preview-list`, `-row-<id>`,
 * `-summary-message`, `-apply-button`.
 *
 * CSS: BEM block `bulk-rename` (`src/styles/bulk-rename.css`).
 */
export function BulkRenameDialog() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((s) => s.ui.bulkRenameIds);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const [mode, setMode] = React.useState<Mode>("replace");
  const [find, setFind] = React.useState("");
  const [replace, setReplace] = React.useState("");
  const [regex, setRegex] = React.useState(false);
  const [matchCase, setMatchCase] = React.useState(false);
  const [prefix, setPrefix] = React.useState("");
  const [suffix, setSuffix] = React.useState("");
  const [pattern, setPattern] = React.useState("{name}-{n:2}");
  const [start, setStart] = React.useState(1);
  const [keepExt, setKeepExt] = React.useState(true);

  const ordered = React.useMemo(() => inTreeOrder(nodes, ids), [nodes, ids]);
  const rule: RenameRule =
    mode === "replace"
      ? { mode, find, replace, regex, matchCase }
      : mode === "affix"
        ? { mode, prefix, suffix }
        : { mode, pattern, start };

  let rows: RenamePlanRow[] = [];
  let error: string | null = null;
  try {
    rows = planRenames(nodes, ordered, rule, keepExt);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  const ready = rows.filter((r) => r.problem === null).length;

  const close = () => dispatch(uiActions.bulkRenameRequested([]));
  const apply = () => {
    if (!ready) return;
    dispatch(applyRenames(rows));
    close();
  };

  return (
    <Dialog
      open={ids.length > 0}
      onOpenChange={(open) => (open ? null : close())}
    >
      <DialogContent
        className="w-[min(620px,94vw)]"
        data-testid="bulk-rename-dialog"
      >
        <DialogHeader>
          <DialogTitle>Rename {ordered.length} items</DialogTitle>
        </DialogHeader>
        <DialogBody className="bulk-rename__body">
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList>
              <TabsTrigger
                value="replace"
                data-testid="bulk-rename-dialog-mode-replace-trigger"
              >
                Find &amp; replace
              </TabsTrigger>
              <TabsTrigger
                value="affix"
                data-testid="bulk-rename-dialog-mode-affix-trigger"
              >
                Prefix / suffix
              </TabsTrigger>
              <TabsTrigger
                value="pattern"
                data-testid="bulk-rename-dialog-mode-pattern-trigger"
              >
                Numbered
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {mode === "replace" ? (
            <>
              <div className="bulk-rename__fields">
                <Field label="Find">
                  <Input
                    value={find}
                    onChange={(e) => setFind(e.target.value)}
                    placeholder={regex ? "Regular expression" : "Text"}
                    spellCheck={false}
                    autoFocus
                    data-testid="bulk-rename-dialog-find-input"
                  />
                </Field>
                <Field label="Replace with">
                  <Input
                    value={replace}
                    onChange={(e) => setReplace(e.target.value)}
                    placeholder={regex ? "$1 for groups" : "Text"}
                    spellCheck={false}
                    data-testid="bulk-rename-dialog-replace-input"
                  />
                </Field>
              </div>
              <div className="bulk-rename__options">
                <Toggle
                  label="Regex"
                  checked={regex}
                  onChange={setRegex}
                  testId="bulk-rename-dialog-regex-switch"
                />
                <Toggle
                  label="Match case"
                  checked={matchCase}
                  onChange={setMatchCase}
                  testId="bulk-rename-dialog-case-switch"
                />
              </div>
            </>
          ) : mode === "affix" ? (
            <div className="bulk-rename__fields">
              <Field label="Prefix">
                <Input
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  spellCheck={false}
                  autoFocus
                  data-testid="bulk-rename-dialog-prefix-input"
                />
              </Field>
              <Field label="Suffix">
                <Input
                  value={suffix}
                  onChange={(e) => setSuffix(e.target.value)}
                  spellCheck={false}
                  data-testid="bulk-rename-dialog-suffix-input"
                />
              </Field>
            </div>
          ) : (
            <>
              <div className="bulk-rename__fields">
                <Field label="Pattern">
                  <Input
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    spellCheck={false}
                    autoFocus
                    data-testid="bulk-rename-dialog-pattern-input"
                  />
                </Field>
                <Field label="Start at">
                  <Input
                    type="number"
                    min={0}
                    value={String(start)}
                    onChange={(e) =>
                      setStart(Math.max(0, Number(e.target.value) || 0))
                    }
                    data-testid="bulk-rename-dialog-start-input"
                  />
                </Field>
              </div>
              <p className="bulk-rename__hint">
                <code className="bulk-rename__code">{"{name}"}</code> old name,{" "}
                <code className="bulk-rename__code">{"{n}"}</code> number (
                <code className="bulk-rename__code">{"{n:3}"}</code> = 001),{" "}
                <code className="bulk-rename__code">{"{ext}"}</code> extension,{" "}
                <code className="bulk-rename__code">{"{date}"}</code> today.
                Numbered in tree order.
              </p>
            </>
          )}

          <div className="bulk-rename__options">
            <Toggle
              label="Keep extensions"
              checked={keepExt}
              onChange={setKeepExt}
              testId="bulk-rename-dialog-keep-ext-switch"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="bulk-rename__error"
              data-testid="bulk-rename-dialog-error-message"
            >
              {error}
            </p>
          ) : null}

          <ul
            className="bulk-rename__preview"
            aria-label="Preview"
            data-testid="bulk-rename-dialog-preview-list"
          >
            {rows.map((row) => (
              <li
                key={row.id}
                className={cn(
                  "bulk-rename__row",
                  row.problem && "bulk-rename__row--blocked",
                )}
                data-testid={`bulk-rename-dialog-row-${row.id}`}
              >
                <span className="bulk-rename__from" title={row.from}>
                  {row.from}
                </span>
                <IconArrowRight aria-hidden className="bulk-rename__arrow" />
                <span className="bulk-rename__to" title={row.to}>
                  {row.to}
                  {row.problem && row.problem !== "Unchanged" ? (
                    <span className="bulk-rename__problem">{row.problem}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </DialogBody>
        <DialogFooter>
          <span
            className="bulk-rename__summary"
            data-testid="bulk-rename-dialog-summary-message"
          >
            {ready} of {rows.length} will be renamed
          </span>
          <Button
            disabled={!ready}
            onClick={apply}
            data-testid="bulk-rename-dialog-apply-button"
          >
            <IconPencil />
            Rename {ready || ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A labelled rule field. */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="bulk-rename__field">
      <span className="bulk-rename__label">{label}</span>
      {children}
    </label>
  );
}

/** A small switch with its label. */
function Toggle({
  label,
  checked,
  onChange,
  testId,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  testId: string;
}) {
  return (
    <label className="bulk-rename__option">
      <Switch
        size="sm"
        checked={checked}
        onCheckedChange={onChange}
        data-testid={testId}
      />
      {label}
    </label>
  );
}
