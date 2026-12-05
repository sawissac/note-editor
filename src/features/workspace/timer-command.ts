import {
  type FileTargetPlan,
  planFileTarget,
  splitFileTarget,
} from "@/features/workspace/command-target";
import {
  formatDuration,
  MAX_DURATION_MS,
  newTimerId,
  serializeTimers,
} from "@/lib/timer-doc";
import { clearFinishedRuns, startTimer } from "@/lib/timer-runtime";
import type { AppThunk } from "@/store";
import { addFileWithContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

/**
 * The `:timer` command of quick open — a countdown without a file:
 *
 *     :timer 25m focus             → Enter starts it (shown in the timer dock)
 *     :timer 1h 30m  /  1:30  /  90s  /  10   (a bare number is minutes)
 *     :timer 25m focus > pomodoro  → Enter creates pomodoro.timer
 *
 * Quick timers run in `timer-runtime` under {@link QUICK_TIMER_FILE}, a file
 * id no node has: the dock shows them without an "Open" button.
 */

/** Pseudo file id that palette timers run under. */
export const QUICK_TIMER_FILE = "quick-timer";

export type TimerCommand = {
  /** What is typed before any `> file`. */
  text: string;
  target: string | null;
  /** The countdown, or why the text isn't one; null until typed. */
  parsed:
    | { ok: true; durationMs: number; label: string }
    | { ok: false; message: string }
    | null;
};

const UNIT_MS: Array<[RegExp, number]> = [
  [/^h(?:ours?|rs?)?$/i, 3_600_000],
  [/^m(?:in(?:ute)?s?)?$/i, 60_000],
  [/^s(?:ec(?:ond)?s?)?$/i, 1000],
];

const PART = /^(\d+(?:\.\d+)?)\s*([a-z]+)(?=[\s\d]|$)\s*/i;
const CLOCK = /^(\d+):(\d{1,2})(?::(\d{1,2}))?(?=\s|$)\s*/;
const BARE = /^(\d+(?:\.\d+)?)(?=\s|$)\s*/;

/**
 * The time at the start of `text` and the label after it:
 * `1h 30m deep work` → 5 400 000 ms + "deep work". Null when it does not
 * start with a time.
 */
export function parseDuration(
  text: string,
): { durationMs: number; label: string } | null {
  let rest = text.trim();
  const clock = CLOCK.exec(rest);
  if (clock) {
    const [a, b, c] = [clock[1], clock[2], clock[3]].map(Number);
    const ms =
      clock[3] !== undefined
        ? ((a * 60 + b) * 60 + c) * 1000
        : (a * 60 + b) * 1000;
    return { durationMs: ms, label: rest.slice(clock[0].length).trim() };
  }
  let ms = 0;
  let found = false;
  for (let part = PART.exec(rest); part; part = PART.exec(rest)) {
    const unit = UNIT_MS.find(([re]) => re.test(part![2]));
    if (!unit) break;
    ms += Number(part[1]) * unit[1];
    found = true;
    rest = rest.slice(part[0].length);
  }
  if (!found) {
    const bare = BARE.exec(rest);
    if (!bare) return null;
    ms = Number(bare[1]) * 60_000;
    rest = rest.slice(bare[0].length);
  }
  return { durationMs: Math.round(ms), label: rest.trim() };
}

/** `timer 25m focus > x` → its parts; null when it is not `timer …`. */
export function parseTimerCommand(term: string): TimerCommand | null {
  const match = /^timer(?:\s+([\s\S]*))?$/i.exec(term);
  if (!match) return null;
  const { body, target } = splitFileTarget(match[1] ?? "");
  if (!body) return { text: body, target, parsed: null };
  const duration = parseDuration(body);
  if (!duration) {
    return {
      text: body,
      target,
      parsed: {
        ok: false,
        message: "Start with a time, like 25m, 1h 30m, 1:30 or 90s.",
      },
    };
  }
  if (duration.durationMs <= 0) {
    return {
      text: body,
      target,
      parsed: { ok: false, message: "Give a time longer than zero." },
    };
  }
  if (duration.durationMs > MAX_DURATION_MS) {
    return {
      text: body,
      target,
      parsed: { ok: false, message: "Timers go up to 99h 59m 59s." },
    };
  }
  return { text: body, target, parsed: { ok: true, ...duration } };
}

/** The query text for a command, as completions write it back. */
export function timerQuery(text: string, target?: string) {
  return target === undefined ? `:timer ${text}` : `:timer ${text} > ${target}`;
}

/** The label a timer shows: what was typed, else its length ("25m"). */
export function timerLabel(label: string, durationMs: number) {
  return label || formatDuration(durationMs);
}

/** Starts a countdown in the timer dock, chiming when it ends. */
export function startQuickTimer(label: string, durationMs: number) {
  // Finished quick timers have no file to be reset from — drop them.
  clearFinishedRuns(QUICK_TIMER_FILE);
  startTimer(
    QUICK_TIMER_FILE,
    { id: newTimerId(), label: timerLabel(label, durationMs), durationMs },
    true,
  );
}

/** The `.timer` file `target` would create in `parentId`, or why it can't. */
export function planTimerTarget(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  target: string,
): FileTargetPlan {
  return planFileTarget(nodes, parentId, target, "timer");
}

/** Creates `name` in `parentId` holding this one timer, and opens it. */
export function createTimerFile(
  parentId: string | null,
  name: string,
  label: string,
  durationMs: number,
): AppThunk<Promise<FsNode>> {
  return (dispatch) =>
    dispatch(
      addFileWithContent(
        name,
        parentId,
        serializeTimers({
          version: 1,
          loop: false,
          sound: true,
          timers: [
            {
              id: newTimerId(),
              label: timerLabel(label, durationMs),
              durationMs,
            },
          ],
        }),
      ),
    );
}
