import {
  IconLayoutList,
  IconPlus,
  IconTag,
  IconTagOff,
  IconTrash,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { TagChip, TagDot } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import { HubFileList } from "@/features/workspace-hub/HubFileList";
import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";
import { useAppDispatch, useAppSelector } from "@/store";
import {
  metaActions,
  TAG_COLORS,
  type Tag,
  type TagColor,
} from "@/store/meta-slice";
import { collator } from "@/store/selectors";
import {
  AnimatedNumber,
  Collapse,
  MotionItem,
  MotionList,
  NavPill,
  Rise,
  Swap,
} from "@/features/workspace-hub/hub-motion";

/** Pseudo-selections next to the tag ids. */
const GROUPED = "__grouped";
const UNTAGGED = "__untagged";

/**
 * Workspace hub → Tags: every tag with how many files carry it. Create a
 * tag (name + color), rename, recolor or delete one (delete asks once more
 * inline and takes the tag off every file), and see the files that carry
 * it. "All tags" groups every tagged file under its tags, with an
 * "Untagged" group last. Tags are put on files from the explorer.
 *
 * Test ids: `tags-section-new-name-input`, `tags-section-new-color-<c>-button`,
 * `tags-section-create-button`, `tags-section-item-<id>-button`,
 * `tags-section-grouped-button`, `tags-section-untagged-button`,
 * `tags-section-rename-input`, `tags-section-color-<c>-button`,
 * `tags-section-delete-button`, `tags-section-delete-confirm-button`,
 * `tags-section-error-message`; file lists `tags-section-files-*`.
 *
 * CSS: BEM blocks `hub-section`, `hub-nav`, `hub-form`, `hub-files`;
 * chips from `tag-chip`.
 */
export function TagsSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tagMap = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const tags = React.useMemo(
    () =>
      Object.values(tagMap).sort((a, b) => collator.compare(a.name, b.name)),
    [tagMap],
  );
  const [selected, setSelected] = React.useState<string>(
    tags[0]?.id ?? GROUPED,
  );
  const [newName, setNewName] = React.useState("");
  const [newColor, setNewColor] = React.useState<TagColor>("blue");
  const [error, setError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState(false);

  /** Tag id → files carrying it, most recent first. */
  const byTag = React.useMemo(() => {
    const map = new Map<string, string[]>();
    const untagged: string[] = [];
    const files = Object.values(nodes)
      .filter((n) => n.type === "file")
      .sort((a, b) => b.updatedAt - a.updatedAt);
    for (const n of files) {
      const own = (fileTags[n.id] ?? []).filter((t) => tagMap[t]);
      if (!own.length) untagged.push(n.id);
      for (const t of own) {
        const list = map.get(t);
        if (list) list.push(n.id);
        else map.set(t, [n.id]);
      }
    }
    return { map, untagged };
  }, [nodes, fileTags, tagMap]);

  const nameTaken = (name: string, except?: string) =>
    tags.some(
      (t) =>
        t.id !== except && t.name.toLowerCase() === name.trim().toLowerCase(),
    );

  const create = () => {
    const name = newName.trim();
    if (!name) return setError("Type a name for the tag.");
    if (nameTaken(name)) return setError(`There is already a tag “${name}”.`);
    const action = metaActions.tagCreated({ name, color: newColor });
    dispatch(action);
    setSelected(action.payload.id);
    setNewName("");
    setError(null);
  };

  const pick = (id: string) => {
    setSelected(id);
    setConfirm(false);
  };

  const current: Tag | undefined = tagMap[selected];

  return (
    <section className="hub-section" aria-label="Tags">
      <div className="hub-section__columns">
        <nav className="hub-section__side" aria-label="Tags">
          <button
            type="button"
            className={cn(
              "hub-nav",
              selected === GROUPED && "hub-nav--selected",
            )}
            onClick={() => pick(GROUPED)}
            data-testid="tags-section-grouped-button"
          >
            {selected === GROUPED ? <NavPill layoutId="tags-pill" /> : null}
            <IconLayoutList aria-hidden className="hub-nav__icon" />
            <span className="hub-nav__label">All tags, grouped</span>
          </button>
          <h3 className="hub-section__group-title">Tags</h3>
          {tags.length === 0 ? (
            <p className="hub-section__lead">No tags yet — make one below.</p>
          ) : (
            <AnimatePresence initial={false}>
              {tags.map((t) => (
                <Rise key={t.id} layout="position">
                  <button
                    type="button"
                    className={cn(
                      "hub-nav",
                      selected === t.id && "hub-nav--selected",
                    )}
                    onClick={() => pick(t.id)}
                    data-testid={`tags-section-item-${t.id}-button`}
                  >
                    {selected === t.id ? (
                      <NavPill layoutId="tags-pill" />
                    ) : null}
                    <span className="hub-nav__dot">
                      <TagDot tag={t} />
                    </span>
                    <span className="hub-nav__label">{t.name}</span>
                    <span className="hub-nav__count">
                      <AnimatedNumber
                        value={byTag.map.get(t.id)?.length ?? 0}
                      />
                    </span>
                  </button>
                </Rise>
              ))}
            </AnimatePresence>
          )}
          <button
            type="button"
            className={cn(
              "hub-nav",
              selected === UNTAGGED && "hub-nav--selected",
            )}
            onClick={() => pick(UNTAGGED)}
            data-testid="tags-section-untagged-button"
          >
            {selected === UNTAGGED ? <NavPill layoutId="tags-pill" /> : null}
            <IconTagOff aria-hidden className="hub-nav__icon" />
            <span className="hub-nav__label">Untagged</span>
            <span className="hub-nav__count">
              <AnimatedNumber value={byTag.untagged.length} />
            </span>
          </button>
          <h3 className="hub-section__group-title">New tag</h3>
          <input
            className="hub-form__input"
            placeholder="Tag name"
            aria-label="New tag name"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") create();
            }}
            data-testid="tags-section-new-name-input"
          />
          <ColorPicker
            value={newColor}
            onChange={setNewColor}
            testId="tags-section-new-color"
          />
          <Collapse open={!!error}>
            <p
              className="hub-form__error"
              role="alert"
              data-testid="tags-section-error-message"
            >
              {error}
            </p>
          </Collapse>
          <Button
            size="xs"
            variant="outline"
            onClick={create}
            data-testid="tags-section-create-button"
          >
            <IconPlus />
            Create tag
          </Button>
        </nav>

        <AnimatePresence mode="wait" initial={false}>
          <Rise key={selected} className="hub-section">
            {selected === GROUPED ? (
              <>
                <h2 className="hub-section__title">All tags</h2>
                <p className="hub-section__lead">
                  Every tagged file under each of its tags. Tag files from the
                  explorer: right-click a file (or a selection) → Tags.
                </p>
                <MotionList as="div" className="hub-section__groups">
                  {tags.map((t, index) => (
                    <MotionItem as="div" key={t.id} index={index}>
                      <h3 className="hub-section__group-title">
                        <TagChip tag={t} />
                        <span className="hub-section__count">
                          {byTag.map.get(t.id)?.length ?? 0}
                        </span>
                      </h3>
                      <HubFileList
                        ids={byTag.map.get(t.id) ?? []}
                        testId={`tags-section-files-${t.id}`}
                        empty="No file carries this tag yet."
                      />
                    </MotionItem>
                  ))}
                </MotionList>
                <h3 className="hub-section__group-title">
                  Untagged
                  <span className="hub-section__count">
                    {byTag.untagged.length}
                  </span>
                </h3>
                <HubFileList
                  ids={byTag.untagged}
                  testId="tags-section-files-untagged"
                  empty="Every file has a tag."
                />
              </>
            ) : selected === UNTAGGED || !current ? (
              <>
                <h2 className="hub-section__title">Untagged files</h2>
                <HubFileList
                  ids={byTag.untagged}
                  testId="tags-section-files-untagged-only"
                  empty="Every file has a tag."
                />
              </>
            ) : (
              <TagDetail
                key={current.id}
                tag={current}
                files={byTag.map.get(current.id) ?? []}
                nameTaken={(name) => nameTaken(name, current.id)}
                confirm={confirm}
                onConfirm={setConfirm}
                onDeleted={() => {
                  setConfirm(false);
                  setSelected(GROUPED);
                }}
              />
            )}
          </Rise>
        </AnimatePresence>
      </div>
    </section>
  );
}

/** One tag's editor (name, color, delete) above its files. */
function TagDetail({
  tag,
  files,
  nameTaken,
  confirm,
  onConfirm,
  onDeleted,
}: {
  tag: Tag;
  files: string[];
  nameTaken: (name: string) => boolean;
  confirm: boolean;
  onConfirm: (on: boolean) => void;
  onDeleted: () => void;
}) {
  const dispatch = useAppDispatch();
  const [name, setName] = React.useState(tag.name);
  const [error, setError] = React.useState<string | null>(null);

  const commit = () => {
    const next = name.trim();
    if (next === tag.name) return;
    if (!next) {
      setName(tag.name);
      return;
    }
    if (nameTaken(next)) {
      setError(`There is already a tag “${next}”.`);
      return;
    }
    dispatch(metaActions.tagUpdated({ id: tag.id, name: next }));
    setError(null);
  };

  return (
    <>
      <div className="hub-section__head">
        <IconTag aria-hidden className="hub-nav__icon" />
        <input
          className="hub-form__input"
          aria-label="Tag name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setName(tag.name);
          }}
          data-testid="tags-section-rename-input"
        />
        <ColorPicker
          value={tag.color}
          onChange={(color) =>
            dispatch(metaActions.tagUpdated({ id: tag.id, color }))
          }
          testId="tags-section-color"
        />
        <Swap id={confirm ? "confirm" : "idle"}>
          {confirm ? (
            <Button
              size="xs"
              variant="destructive"
              onClick={() => {
                dispatch(metaActions.tagDeleted(tag.id));
                onDeleted();
              }}
              data-testid="tags-section-delete-confirm-button"
            >
              <IconTrash />
              Remove from {files.length} file{files.length === 1 ? "" : "s"} and
              delete
            </Button>
          ) : (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => onConfirm(true)}
              data-testid="tags-section-delete-button"
            >
              <IconTrash />
              Delete tag
            </Button>
          )}
        </Swap>
      </div>
      <Collapse open={!!error}>
        <p
          className="hub-form__error"
          role="alert"
          data-testid="tags-section-rename-error-message"
        >
          {error}
        </p>
      </Collapse>
      <p className="hub-section__lead">
        {files.length} file{files.length === 1 ? "" : "s"} tagged{" "}
        <TagChip tag={tag} />. Deleting the tag leaves the files alone.
      </p>
      <HubFileList
        ids={files}
        testId={`tags-section-files-${tag.id}`}
        empty="No file carries this tag yet."
      />
    </>
  );
}

/** The nine tag tints as round swatches. */
function ColorPicker({
  value,
  onChange,
  testId,
}: {
  value: TagColor;
  onChange: (color: TagColor) => void;
  testId: string;
}) {
  return (
    <div className="hub-form__chips" role="radiogroup" aria-label="Tag color">
      {TAG_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          title={c}
          className={cn(
            "hub-form__swatch",
            value === c && "hub-form__swatch--on",
          )}
          onClick={() => onChange(c)}
          data-testid={`${testId}-${c}-button`}
        >
          {value === c ? (
            <m.span
              layoutId={`${testId}-ring`}
              className="hub-form__swatch-ring"
              transition={glide}
            />
          ) : null}
          <m.span
            className={cn("tag-dot", `tag-dot--${c}`)}
            animate={{ scale: value === c ? 1.35 : 1 }}
            whileHover={{ scale: value === c ? 1.35 : 1.2 }}
            transition={glide}
          />
        </button>
      ))}
    </div>
  );
}
