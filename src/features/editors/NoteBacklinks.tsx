import { IconLink } from "@tabler/icons-react";
import * as React from "react";

import { FileIcon } from "@/lib/file-icons";
import { type Backlink, findBacklinks } from "@/lib/note-links";
import { openFile } from "@/store/actions";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { getPath } from "@/store/selectors";

/** Quiet time after the last workspace change before re-scanning notes. */
const RESCAN_MS = 700;

/**
 * "Linked from" strip under a note: every other Markdown note that links to
 * this file (see `@/lib/note-links`), as chips that open it. Re-scans a
 * moment after any file changes; hidden while nothing links here.
 *
 * Test ids: `note-backlinks`, `note-backlinks-item-<id>`.
 *
 * CSS: BEM block `note-backlinks` (`src/styles/note-links.css`).
 */
export function NoteBacklinks({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  // Any save touches `nodes`, so this re-runs after edits elsewhere too.
  const nodes = useAppSelector((s) => s.fs.nodes);
  const [links, setLinks] = React.useState<Backlink[]>([]);

  React.useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      void findBacklinks(store.getState().fs.nodes, id).then((found) => {
        if (live) setLinks(found);
      });
    }, RESCAN_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [nodes, id, store]);

  const present = links.filter((l) => nodes[l.id]);
  if (!present.length) return null;

  return (
    <nav
      className="note-backlinks"
      aria-label="Notes that link here"
      data-testid="note-backlinks"
    >
      <span className="note-backlinks__label">
        <IconLink aria-hidden className="note-backlinks__icon" />
        Linked from {present.length}
      </span>
      <ul className="note-backlinks__list">
        {present.map((link) => {
          const node = nodes[link.id];
          return (
            <li key={link.id}>
              <button
                type="button"
                className="note-backlinks__item"
                title={`${getPath(nodes, link.id).join(" / ")}${link.count > 1 ? ` · ${link.count} links` : ""}`}
                data-testid={`note-backlinks-item-${link.id}`}
                onClick={() => dispatch(openFile(link.id))}
              >
                <FileIcon name={node.name} />
                {node.name}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
