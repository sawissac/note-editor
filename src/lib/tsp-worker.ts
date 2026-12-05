import inspect from "object-inspect";

/**
 * Runs one `.tsp` playground's compiled JavaScript. The pane starts a fresh
 * worker per run and terminates it on Stop or the next run, so an endless
 * loop never touches the page and no state leaks between runs.
 *
 * The code is an ES module (a blob: URL the pane made), loaded with dynamic
 * `import()`: top-level `await` and CDN imports work. `console` is patched
 * to post each call back, formatted here where the real values live (class
 * names, functions, cycles survive), with the call site in the emitted JS
 * for the pane to map back to a TypeScript line.
 */

export type TspRequest = { type: "run"; url: string };

export type TspLevel = "log" | "info" | "warn" | "error" | "debug";

/** Header and body cells of a `console.table`, already formatted. */
export type TspTable = { head: string[]; rows: string[][] };

/** 1-based line and column in the emitted JavaScript. */
export type TspFrame = { line: number; column: number };

export type TspResponse =
  | {
      type: "log";
      level: TspLevel;
      text: string;
      depth: number;
      at?: TspFrame;
      /** `console.table`: drawn as a table; `text` is its tab-separated copy. */
      table?: TspTable;
    }
  | { type: "clear" }
  | {
      type: "error";
      text: string;
      at?: TspFrame;
      /** Thrown after the top level finished (timer, promise). */
      uncaught: boolean;
    }
  | { type: "done"; ms: number; failed: boolean }
  | { type: "truncated"; limit: number };

/** Messages per run; past this the run keeps going but stays quiet. */
const MESSAGE_LIMIT = 5000;

// Typed with the app's DOM lib; `self` is the worker scope at run time.
const scope = self;
let userUrl = "";
let sent = 0;
let depth = 0;
const timers = new Map<string, number>();
const counts = new Map<string, number>();

function post(message: TspResponse) {
  // The end of a run always gets through.
  if (message.type === "done") {
    scope.postMessage(message);
    return;
  }
  if (sent === MESSAGE_LIMIT) {
    sent++;
    scope.postMessage({ type: "truncated", limit: MESSAGE_LIMIT });
    return;
  }
  if (sent > MESSAGE_LIMIT) return;
  sent++;
  scope.postMessage(message);
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** First frame of `stack` inside the user's module. */
function userFrame(stack: string | undefined): TspFrame | undefined {
  if (!stack || !userUrl) return undefined;
  const match = new RegExp(`${escapeRegExp(userUrl)}:(\\d+):(\\d+)`).exec(
    stack,
  );
  return match
    ? { line: Number(match[1]), column: Number(match[2]) }
    : undefined;
}

/** Like Node's `util.inspect`: one line when short, indented when not. */
function show(value: unknown): string {
  if (value instanceof Error) return errorText(value);
  const flat = inspect(value, { depth: 4 });
  return flat.length <= 72 ? flat : inspect(value, { depth: 4, indent: 2 });
}

function errorText(error: unknown): string {
  if (error instanceof Error) {
    const head = `${error.name}: ${error.message}`;
    return error.cause === undefined
      ? head
      : `${head}\n  [cause]: ${show(error.cause)}`;
  }
  return `Uncaught ${show(error)}`;
}

/** `console.log` formatting: `%s %d %i %f %o %O %c` in a leading string. */
function format(args: unknown[]) {
  let rest = args;
  const parts: string[] = [];
  const first = args[0];
  if (typeof first === "string" && /%[sdifoOjc%]/.test(first)) {
    let i = 1;
    parts.push(
      first.replace(/%([sdifoOjc%])/g, (token, flag: string) => {
        if (flag === "%") return "%";
        if (i >= args.length) return token;
        const value = args[i++];
        switch (flag) {
          case "s":
            return typeof value === "string" ? value : show(value);
          case "d":
          case "i":
            return String(Math.trunc(Number(value)));
          case "f":
            return String(Number(value));
          case "c":
            return "";
          default:
            return show(value);
        }
      }),
    );
    rest = args.slice(i);
  }
  for (const value of rest) {
    parts.push(typeof value === "string" ? value : show(value));
  }
  return parts.join(" ");
}

/** `console.table` cells, like the browser's: index column, then keys. */
function table(data: object, columns?: string[]): TspTable {
  const rows = Object.entries(data as Record<string, unknown>);
  const keys: string[] = [];
  let hasValues = false;
  for (const [, row] of rows) {
    if (row !== null && typeof row === "object") {
      for (const key of Object.keys(row)) {
        if (!keys.includes(key)) keys.push(key);
      }
    } else {
      hasValues = true;
    }
  }
  const cols = columns ?? keys;
  const head = ["(index)", ...cols, ...(hasValues ? ["Values"] : [])];
  const cell = (value: unknown) =>
    value === undefined ? "" : inspect(value, { depth: 1 });
  const body = rows.map(([index, row]) => {
    const isObject = row !== null && typeof row === "object";
    return [
      index,
      ...cols.map((key) =>
        isObject ? cell((row as Record<string, unknown>)[key]) : "",
      ),
      ...(hasValues ? [isObject ? "" : cell(row)] : []),
    ];
  });
  return { head, rows: body };
}

function emit(level: TspLevel, text: string, grid?: TspTable) {
  // Dev server only: Vite's client in the worker announces its socket.
  if (import.meta.env.DEV && text.startsWith("[vite]")) return;
  post({
    type: "log",
    level,
    text,
    depth,
    at: userFrame(new Error().stack),
    table: grid,
  });
}

const patched: Partial<Record<keyof Console, (...args: never[]) => void>> = {
  log: (...args: unknown[]) => emit("log", format(args)),
  info: (...args: unknown[]) => emit("info", format(args)),
  debug: (...args: unknown[]) => emit("debug", format(args)),
  warn: (...args: unknown[]) => emit("warn", format(args)),
  error: (...args: unknown[]) => emit("error", format(args)),
  dir: (value: unknown) => emit("log", show(value)),
  trace: (...args: unknown[]) =>
    emit("log", `Trace${args.length ? `: ${format(args)}` : ""}`),
  table: (data: unknown, columns?: string[]) => {
    if (data === null || typeof data !== "object") {
      emit("log", format([data]));
      return;
    }
    const grid = table(data, columns);
    const tsv = [grid.head, ...grid.rows].map((r) => r.join("\t")).join("\n");
    emit("log", tsv, grid);
  },
  assert: (condition: unknown, ...args: unknown[]) => {
    if (!condition)
      emit(
        "error",
        `Assertion failed${args.length ? `: ${format(args)}` : ""}`,
      );
  },
  count: (label = "default") => {
    const next = (counts.get(label) ?? 0) + 1;
    counts.set(label, next);
    emit("log", `${label}: ${next}`);
  },
  countReset: (label = "default") => {
    counts.delete(label);
  },
  time: (label = "default") => {
    timers.set(label, performance.now());
  },
  timeLog: (label = "default", ...args: unknown[]) => {
    const start = timers.get(label);
    if (start === undefined) {
      emit("warn", `Timer '${label}' does not exist`);
      return;
    }
    const ms = (performance.now() - start).toFixed(3);
    emit("log", [`${label}: ${ms} ms`, ...args.map(show)].join(" "));
  },
  timeEnd: (label = "default") => {
    patched.timeLog!(label as never);
    timers.delete(label);
  },
  group: (...args: unknown[]) => {
    if (args.length) emit("log", format(args));
    depth++;
  },
  groupCollapsed: (...args: unknown[]) => {
    if (args.length) emit("log", format(args));
    depth++;
  },
  groupEnd: () => {
    depth = Math.max(0, depth - 1);
  },
  clear: () => post({ type: "clear" }),
};
Object.assign(console, patched);

scope.addEventListener("error", (event) => {
  event.preventDefault();
  post({
    type: "error",
    text: errorText(event.error ?? event.message),
    at:
      userFrame((event.error as Error | undefined)?.stack) ??
      (event.filename === userUrl
        ? { line: event.lineno, column: event.colno }
        : undefined),
    uncaught: true,
  });
});

scope.addEventListener("unhandledrejection", (event) => {
  event.preventDefault();
  post({
    type: "error",
    text: `Uncaught (in promise) ${errorText(event.reason)}`,
    at: userFrame((event.reason as Error | undefined)?.stack),
    uncaught: true,
  });
});

scope.addEventListener("message", async (event: MessageEvent<TspRequest>) => {
  if (event.data.type !== "run") return;
  userUrl = event.data.url;
  const started = performance.now();
  try {
    await import(/* @vite-ignore */ userUrl);
    post({ type: "done", ms: performance.now() - started, failed: false });
  } catch (error) {
    post({
      type: "error",
      text: errorText(error),
      at: userFrame((error as Error | undefined)?.stack),
      uncaught: false,
    });
    post({ type: "done", ms: performance.now() - started, failed: true });
  }
});
