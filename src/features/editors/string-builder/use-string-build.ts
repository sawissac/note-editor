import * as React from "react";

import type {
  StringBuildRequest,
  StringBuildResponse,
} from "@/lib/string-build-worker";
import BuildWorker from "@/lib/string-build-worker?worker";
import {
  type BuiltPiece,
  parseTemplate,
  type TemplateError,
} from "@/lib/string-template";

/** A finished build. */
export type StringBuild = {
  /** Different for every build. */
  serial: number;
  /** The template it was made from. */
  template: string;
  pieces: BuiltPiece[];
  /** The whole result. */
  text: string;
};

/** What went wrong while building, and the template it happened in. */
export type BuildFailure = { template: string; error: TemplateError };

/** Most copies one build makes. */
export const MAX_COPIES = 1_000;

/**
 * The last result and copy count of every file opened this session, so
 * switching tabs does not lose a result that cannot be drawn again.
 */
const sessions = new Map<
  string,
  { copies: number; build: StringBuild | null }
>();

let lastSerial = 0;

/**
 * Builds string templates in a worker, which starts with the first build and
 * stops with the pane.
 *
 * @param fileId - Whose last result to pick up again.
 */
export function useStringBuild(fileId: string) {
  const [build, setBuild] = React.useState(
    () => sessions.get(fileId)?.build ?? null,
  );
  const [copies, setCopies] = React.useState(
    () => sessions.get(fileId)?.copies ?? 1,
  );
  const [failure, setFailure] = React.useState<BuildFailure | null>(null);
  const [running, setRunning] = React.useState(false);
  const worker = React.useRef<Worker | null>(null);
  const waiting = React.useRef<{ id: number; template: string } | null>(null);

  React.useEffect(() => {
    sessions.set(fileId, { copies, build });
  }, [fileId, copies, build]);

  React.useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
      waiting.current = null;
    },
    [],
  );

  const run = React.useCallback((template: string, times: number) => {
    if (waiting.current) return;
    const id = ++lastSerial;
    waiting.current = { id, template };
    setRunning(true);
    const fail = (error: TemplateError) => setFailure({ template, error });
    const current = (worker.current ??= new BuildWorker());
    current.onmessage = ({ data }: MessageEvent<StringBuildResponse>) => {
      if (data.id !== waiting.current?.id) return;
      waiting.current = null;
      setRunning(false);
      if (!data.outcome.ok) {
        fail(data.outcome.error);
        return;
      }
      const { pieces } = data.outcome;
      setFailure(null);
      setBuild({
        serial: id,
        template,
        pieces,
        text: pieces.map((piece) => piece.text).join(""),
      });
    };
    current.onerror = () => {
      current.terminate();
      worker.current = null;
      waiting.current = null;
      setRunning(false);
      fail({
        start: 0,
        end: 0,
        message: "The builder did not start. Reload the page and try again.",
      });
    };
    current.postMessage({
      id,
      text: template,
      copies: times,
    } satisfies StringBuildRequest);
  }, []);

  /**
   * Keeps the result after its template was only tidied: same tags in the
   * same order, so each piece now points at where its tag has moved.
   */
  const follow = React.useCallback((before: string, after: string) => {
    setBuild((build) => {
      if (build?.template !== before) return build;
      const { tags } = parseTemplate(after);
      const moved = new Map(
        parseTemplate(before).tags.map((tag, i) => [tag.start, tags[i]]),
      );
      const pieces = build.pieces.map((piece): BuiltPiece => {
        const tag = piece.from && moved.get(piece.from.start);
        return tag
          ? { text: piece.text, from: { start: tag.start, end: tag.end } }
          : piece;
      });
      return { ...build, template: after, pieces };
    });
  }, []);

  return { build, failure, running, copies, setCopies, run, follow };
}
