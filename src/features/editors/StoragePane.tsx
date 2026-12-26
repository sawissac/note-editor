import "@/styles/storage-pane.css";
import {
  IconAlertTriangle,
  IconArrowDown,
  IconArrowsUpDown,
  IconArrowUp,
  IconCheck,
  IconCloud,
  IconCloudDownload,
  IconCloudUpload,
  IconCopy,
  IconDeviceLaptop,
  IconExternalLink,
  IconLoader2,
  IconRefresh,
} from "@tabler/icons-react";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import {
  checkProject,
  closeAccount,
  CloudError,
  type Connection,
  currentUser,
  isUsername,
  openAccount,
  PASSWORD_MIN,
} from "@/lib/cloud-api";
import type { Change } from "@/lib/cloud-plan";
import setupSql from "@/lib/cloud-setup.sql?raw";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  keyKind,
  parseStorage,
  projectRef,
  readEnv,
  readProjectUrl,
  serializeStorage,
  type StorageDoc,
} from "@/lib/storage-doc";
import * as ui from "@/lib/ui-styles";
import { saveContent } from "@/store/actions";
import {
  checkCloud,
  type CloudJob,
  type CloudResult,
  type CloudRun,
  type CloudState,
  emptyCloud,
  runCloud,
  useCloudJob,
} from "@/store/cloud-actions";
import { useAppDispatch } from "@/store";

const DASHBOARD = "https://supabase.com/dashboard";
/** Changes a group shows before "Show all". */
const GROUP_LIMIT = 8;
/** Changes listed at most, before "and N more". */
const LIST_LIMIT = 500;
const NO_CHANGES: Change[] = [];

const messageOf = (error: unknown) => {
  if (error instanceof CloudError) return error.message;
  console.error("[storage]", error);
  return "Something went wrong. See the console for details.";
};

const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

function sizeText(bytes: number) {
  const mb = bytes / 1024 / 1024;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return mb >= 0.1 ? `${mb.toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

/** An error line, announced to screen readers when it appears. */
function ErrorLine({
  children,
  testId = "storage-pane-error-message",
}: {
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <p className="storage-pane__notice" role="alert" data-testid={testId}>
      <IconAlertTriangle aria-hidden className="storage-pane__icon" />
      {children}
    </p>
  );
}

/** One numbered setup step, with a tick or a warning once it was checked. */
function SetupStep({
  number,
  title,
  hint,
  done,
  problem,
  actions,
  children,
}: {
  number: 1 | 2 | 3;
  title: string;
  hint: string;
  /** Known to be right. */
  done: boolean;
  /** What is still wrong with it; wins over `done`. */
  problem?: string;
  /** Buttons beside the title. */
  actions: React.ReactNode;
  children?: React.ReactNode;
}) {
  const state = problem ? "problem" : done ? "done" : "open";
  return (
    <li className={`storage-pane__step storage-pane__step--${state}`}>
      <span
        role="img"
        aria-label={
          problem ? "Needs attention" : done ? "Done" : `Step ${number}`
        }
        className={`storage-pane__marker storage-pane__marker--${state}`}
        data-testid={`storage-pane-step-${number}-marker`}
      >
        {problem ? (
          <IconAlertTriangle aria-hidden className="storage-pane__icon" />
        ) : done ? (
          <IconCheck aria-hidden className="storage-pane__icon" />
        ) : (
          number
        )}
      </span>
      <div className="storage-pane__step-body">
        <div className="storage-pane__step-head">
          <div className="storage-pane__step-text">
            <h3 className="storage-pane__step-title">{title}</h3>
            <p className="storage-pane__hint">{hint}</p>
          </div>
          <div className="storage-pane__actions">{actions}</div>
        </div>
        {children}
        {problem ? (
          <ErrorLine testId={`storage-pane-step-${number}-error-message`}>
            {problem}
          </ErrorLine>
        ) : null}
      </div>
    </li>
  );
}

/**
 * First-time setup, in one panel: copy the SQL script into Supabase, turn off
 * email confirmation, paste the project's `.env` text or its address and key.
 * "Connect" checks the project before anything is saved, and marks the steps
 * that are still missing.
 */
function SetupView({
  doc,
  onConnect,
  onCancel,
}: {
  /** Current settings, to fill the form when the project is changed. */
  doc: StorageDoc;
  /**
   * Fires once the project passed every check.
   * @param connection - address and key to save
   */
  onConnect: (connection: Connection) => void;
  /** Goes back to the connected project; absent on first setup. */
  onCancel?: () => void;
}) {
  const [url, setUrl] = React.useState(doc.url);
  const [key, setKey] = React.useState(doc.key);
  const [env, setEnv] = React.useState("");
  const [typing, setTyping] = React.useState(Boolean(doc.url || doc.key));
  const [filled, setFilled] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  /** Whether the check got as far as the first two steps. */
  const [checked, setChecked] = React.useState(Boolean(onCancel));
  const [problems, setProblems] = React.useState<
    Partial<Record<1 | 2 | 3, string>>
  >({});
  const urlInput = React.useRef<HTMLInputElement>(null);
  const keyInput = React.useRef<HTMLInputElement>(null);
  const connectButton = React.useRef<HTMLButtonElement>(null);
  /** Where to go on after a paste, whose field is replaced by two others. */
  const next = React.useRef<React.RefObject<HTMLElement | null> | null>(null);
  const address = readProjectUrl(url);
  const project = projectRef(address ?? "") ?? "_";

  React.useEffect(() => {
    next.current?.current?.focus();
    next.current = null;
  }, [typing]);

  /** Another project: what was checked says nothing about it. */
  const change = (what: { url?: string; key?: string }) => {
    if (what.url !== undefined) setUrl(what.url);
    if (what.key !== undefined) setKey(what.key);
    setChecked(false);
    setProblems({});
    setFilled(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(setupSql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblems((old) => ({
        ...old,
        1: "The script could not be copied. Allow clipboard access.",
      }));
    }
  };

  /**
   * Fills the two fields from `.env` text and shows them. Returns the control
   * to go on with, or null when the text held neither value.
   */
  const readPasted = (text: string) => {
    const found = readEnv(text);
    if (!found.url && !found.key) {
      setProblems({
        3: found.hasSecret
          ? "That text only has a secret key. It opens everything in your project, so don't use it here. Copy the publishable key instead."
          : "No Supabase URL or publishable key in that text. Copy the whole .env block from the Connect window.",
      });
      return null;
    }
    change({ url: found.url ?? undefined, key: found.key ?? undefined });
    setFilled(
      [
        found.url && found.key
          ? "URL and key filled in. Press Connect."
          : found.url
            ? "URL filled in. The text has no publishable key, so add it here."
            : "Key filled in. The text has no project URL, so add it here.",
        found.hasSecret ? "The secret key in the text was left out." : "",
      ]
        .join(" ")
        .trim(),
    );
    setEnv("");
    setTyping(true);
    if (found.url && found.key) return connectButton;
    return found.url ? keyInput : urlInput;
  };

  const connect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!address) {
      setProblems({
        3: "That is not a project URL. It looks like https://….supabase.co.",
      });
      return;
    }
    const kind = keyKind(key);
    if (kind !== "publishable") {
      setProblems({
        3:
          kind === "secret"
            ? "That is a secret key. It opens everything in your project, so don't use it here. Copy the publishable key instead."
            : "That is not a publishable key. It starts with sb_publishable_.",
      });
      return;
    }
    const connection = { url: address, key: key.trim() };
    setBusy(true);
    setProblems({});
    setFilled(null);
    try {
      const missing = await checkProject(connection);
      if (!missing.length) {
        onConnect(connection);
        return;
      }
      setChecked(true);
      setProblems(
        Object.fromEntries(
          missing.map((e) => [e.problem === "setup" ? 1 : 2, e.message]),
        ),
      );
    } catch (problem) {
      setChecked(false);
      setProblems({ 3: messageOf(problem) });
    }
    setBusy(false);
  };

  return (
    <form
      className="storage-pane__body"
      data-testid="storage-pane-setup-form"
      onSubmit={(event) => void connect(event)}
    >
      <section className="storage-pane__panel">
        <div className="storage-pane__head">
          <span className="storage-pane__tone">
            <IconCloud aria-hidden />
          </span>
          <div className="storage-pane__head-text">
            <h2 className="storage-pane__title">
              {onCancel
                ? "Change your Supabase project"
                : "Connect your Supabase project"}
            </h2>
            <p className="storage-pane__hint">
              Your files are kept in a project you own, and open on your other
              devices. No project yet?{" "}
              <a
                className="storage-pane__link"
                href={`${DASHBOARD}/new/_`}
                target="_blank"
                rel="noreferrer"
                data-testid="storage-pane-new-project-link"
              >
                Create a free one
              </a>
              . Did steps 1 and 2 on another device? Go straight to step 3.
            </p>
          </div>
        </div>

        <ol className="storage-pane__steps">
          <SetupStep
            number={1}
            title="Run the SQL script"
            hint="Paste it into your project's SQL editor and press Run."
            done={checked}
            problem={problems[1]}
            actions={
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  data-testid="storage-pane-copy-sql-button"
                  onClick={() => void copy()}
                >
                  {copied ? <IconCheck /> : <IconCopy />}
                  {copied ? "Copied" : "Copy script"}
                </Button>
                <OpenLink
                  href={`${DASHBOARD}/project/${project}/sql/new`}
                  testId="storage-pane-sql-editor-link"
                >
                  SQL editor
                </OpenLink>
              </>
            }
          />
          <SetupStep
            number={2}
            title="Turn off “Confirm email”"
            hint="Open Email in the list and switch it off there. You sign in with a username, so there is no email to confirm."
            done={checked}
            problem={problems[2]}
            actions={
              <OpenLink
                href={`${DASHBOARD}/project/${project}/auth/providers`}
                testId="storage-pane-providers-link"
              >
                Sign-in providers
              </OpenLink>
            }
          />
          <SetupStep
            number={3}
            title="Paste the project's .env text"
            hint={
              typing
                ? "The key starts with sb_publishable_. Never use a secret key here."
                : "Copy it from the project's Connect window. The URL and key fill in by themselves."
            }
            done={address !== null && keyKind(key) === "publishable"}
            problem={problems[3]}
            actions={
              <OpenLink
                href={`${DASHBOARD}/project/${project}?showConnect=true`}
                testId="storage-pane-project-link"
              >
                Connect window
              </OpenLink>
            }
          >
            {typing ? (
              <div className="storage-pane__fields">
                {filled ? (
                  <p
                    className="storage-pane__result"
                    role="status"
                    data-testid="storage-pane-env-message"
                  >
                    <IconCheck aria-hidden className="storage-pane__icon" />
                    {filled}
                  </p>
                ) : null}
                <label className="storage-pane__field">
                  <span className="storage-pane__field-name">Project URL</span>
                  <Input
                    ref={urlInput}
                    value={url}
                    onChange={(e) => change({ url: e.target.value })}
                    placeholder="https://abcdefgh.supabase.co"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={busy}
                    data-testid="storage-pane-url-input"
                  />
                </label>
                <label className="storage-pane__field">
                  <span className="storage-pane__field-name">
                    Publishable key
                  </span>
                  <Input
                    ref={keyInput}
                    value={key}
                    onChange={(e) => change({ key: e.target.value })}
                    placeholder="sb_publishable_…"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={busy}
                    data-testid="storage-pane-key-input"
                  />
                </label>
              </div>
            ) : (
              <textarea
                className="storage-pane__env"
                aria-label="The project's .env text"
                value={env}
                rows={3}
                placeholder={
                  "VITE_SUPABASE_URL=https://…\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…"
                }
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                data-testid="storage-pane-env-input"
                onChange={(e) => setEnv(e.target.value)}
                onPaste={(e) => {
                  // Read here, so a secret key never lands in the field.
                  e.preventDefault();
                  next.current = readPasted(
                    e.clipboardData.getData("text/plain"),
                  );
                }}
                onBlur={() => {
                  if (env.trim()) readPasted(env);
                }}
              />
            )}
            <button
              key={typing ? "paste" : "type"}
              type="button"
              className="storage-pane__link storage-pane__link--alone"
              disabled={busy}
              data-testid="storage-pane-entry-mode-button"
              onClick={() => {
                setTyping(!typing);
                setFilled(null);
              }}
            >
              {typing
                ? "Paste .env text instead"
                : "Type the URL and key instead"}
            </button>
          </SetupStep>
        </ol>

        <div className="storage-pane__foot">
          <p className="storage-pane__hint storage-pane__hint--foot">
            Connect checks all three steps first.
          </p>
          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              data-testid="storage-pane-connect-cancel-button"
              onClick={onCancel}
            >
              Cancel
            </Button>
          ) : null}
          <Button
            ref={connectButton}
            type="submit"
            disabled={busy || !url.trim() || !key.trim()}
            data-testid="storage-pane-connect-button"
          >
            {busy ? <IconLoader2 className="storage-pane__spinner" /> : null}
            {busy ? "Checking…" : "Connect"}
          </Button>
        </div>
      </section>
    </form>
  );
}

/** A button that opens a page of the Supabase dashboard in a new tab. */
function OpenLink({
  href,
  testId,
  children,
}: {
  href: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noreferrer" data-testid={testId}>
        <IconExternalLink />
        {children}
      </a>
    </Button>
  );
}

/**
 * Username and password: sign in, or create an account in the project.
 * Creating one asks for the password twice, since it can't be reset.
 */
function SignInView({
  connection,
  notice,
  onSignedIn,
  onChangeProject,
}: {
  connection: Connection;
  /** Why the form is showing again, e.g. an expired sign-in. */
  notice: string | null;
  /**
   * Fires once signed in, also right after creating the account.
   * @param username - the account's username
   */
  onSignedIn: (username: string) => void;
  /** Fires on "Change project". */
  onChangeProject: () => void;
}) {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [repeated, setRepeated] = React.useState("");
  const [mode, setMode] = React.useState<"sign-in" | "sign-up">("sign-in");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(notice);

  const creating = mode === "sign-up";

  const submit = async () => {
    if (!isUsername(username)) {
      setError(
        "A username is 3 to 32 letters, digits, dots, dashes or underscores.",
      );
      return;
    }
    if (creating && password.length < PASSWORD_MIN) {
      setError(`Use at least ${PASSWORD_MIN} characters for the password.`);
      return;
    }
    if (creating && password !== repeated) {
      setError("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await openAccount(connection, mode, username, password));
    } catch (problem) {
      setError(messageOf(problem));
      setBusy(false);
    }
  };

  const empty = !username.trim() || !password || (creating && !repeated);
  return (
    <form
      className="storage-pane__body"
      data-testid="storage-pane-sign-in-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!empty) void submit();
      }}
    >
      <section className="storage-pane__panel">
        <div className="storage-pane__head">
          <span className="storage-pane__tone">
            <IconCloud aria-hidden />
          </span>
          <div className="storage-pane__head-text">
            <h2 className="storage-pane__title">
              {creating
                ? "Create your account"
                : "Sign in to your cloud storage"}
            </h2>
            <p className="storage-pane__hint">
              {creating
                ? "Keep the password safe: it can't be reset from here."
                : "First time here? Create an account."}
            </p>
          </div>
        </div>
        <div className="storage-pane__fields storage-pane__fields--panel">
          <label className="storage-pane__field">
            <span className="storage-pane__field-name">Username</span>
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              disabled={busy}
              data-testid="storage-pane-username-input"
            />
          </label>
          <label className="storage-pane__field">
            <span className="storage-pane__field-name">Password</span>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={creating ? "new-password" : "current-password"}
              disabled={busy}
              data-testid="storage-pane-password-input"
            />
          </label>
          {creating ? (
            <label className="storage-pane__field">
              <span className="storage-pane__field-name">Confirm password</span>
              <Input
                type="password"
                value={repeated}
                onChange={(e) => setRepeated(e.target.value)}
                autoComplete="new-password"
                disabled={busy}
                data-testid="storage-pane-confirm-password-input"
              />
            </label>
          ) : null}
          {error ? <ErrorLine>{error}</ErrorLine> : null}
          <p className="storage-pane__hint">
            Project: {new URL(connection.url).host}.{" "}
            <button
              type="button"
              className="storage-pane__link"
              disabled={busy}
              data-testid="storage-pane-change-project-button"
              onClick={onChangeProject}
            >
              Change project
            </button>
          </p>
        </div>
        <div className="storage-pane__foot">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            data-testid="storage-pane-switch-mode-button"
            onClick={() => {
              setMode(creating ? "sign-in" : "sign-up");
              setRepeated("");
              setError(null);
            }}
          >
            {creating ? "I have an account" : "Create an account"}
          </Button>
          <Button
            type="submit"
            disabled={busy || empty}
            data-testid={`storage-pane-${mode}-button`}
          >
            {busy ? <IconLoader2 className="storage-pane__spinner" /> : null}
            {creating ? "Create account" : "Sign in"}
          </Button>
        </div>
      </section>
    </form>
  );
}

const WHAT_LABEL: Record<Exclude<Change["what"], "order">, string> = {
  new: "New",
  changed: "Changed",
  moved: "Moved",
  deleted: "Deleted",
};

/** The three kinds of differences, by what settles them. */
const GROUPS = [
  { where: "both", title: "Changed in both places", Icon: IconAlertTriangle },
  { where: "here", title: "To upload", Icon: IconArrowUp },
  { where: "cloud", title: "To download", Icon: IconArrowDown },
] as const;

/** One group of files and folders that differ, the first few at first. */
function ChangeGroup({
  where,
  title,
  Icon,
  changes,
}: {
  where: Change["where"];
  title: string;
  Icon: typeof IconArrowUp;
  changes: Change[];
}) {
  const [open, setOpen] = React.useState(false);
  const headingId = React.useId();
  const rows = changes.filter((c) => c.what !== "order");
  const reordered = changes.length - rows.length;
  // One row more is shown rather than a button for a single row.
  const short = !open && rows.length > GROUP_LIMIT + 1;
  const shown = rows.slice(0, short ? GROUP_LIMIT : LIST_LIMIT);
  if (!changes.length) return null;
  return (
    <section className="storage-pane__section" aria-labelledby={headingId}>
      <h2
        id={headingId}
        className={
          where === "both"
            ? "storage-pane__group storage-pane__group--conflict"
            : "storage-pane__group"
        }
      >
        <Icon aria-hidden className="storage-pane__icon" />
        {title}
        <span className="storage-pane__count">{changes.length}</span>
      </h2>
      <ul
        className="storage-pane__changes"
        data-testid={`storage-pane-${where}-list`}
      >
        {shown.map((change) => {
          const path = change.path.split(" / ");
          const name = path.pop() ?? change.path;
          return (
            <li
              key={change.id}
              className="storage-pane__change"
              title={change.path}
              data-testid={`storage-pane-change-${change.id}-row`}
            >
              {change.type === "folder" ? (
                <FolderIcon open={false} />
              ) : (
                <FileIcon name={name} />
              )}
              <span className="storage-pane__file">
                <span className="storage-pane__name">{name}</span>
                {path.length ? (
                  <span className="storage-pane__folder">
                    {path.join(" / ")}
                  </span>
                ) : null}
              </span>
              {change.what === "order" ? null : (
                <span
                  className={`storage-pane__what storage-pane__what--${change.what}`}
                >
                  {WHAT_LABEL[change.what]}
                </span>
              )}
            </li>
          );
        })}
        {short ? (
          <li className="storage-pane__change storage-pane__change--action">
            <button
              type="button"
              className="storage-pane__more"
              data-testid={`storage-pane-${where}-more-button`}
              onClick={() => setOpen(true)}
            >
              Show all {rows.length}
            </button>
          </li>
        ) : rows.length > shown.length ? (
          <li className="storage-pane__change storage-pane__change--note">
            and {rows.length - shown.length} more
          </li>
        ) : null}
        {reordered ? (
          <li className="storage-pane__change storage-pane__change--note">
            {count(reordered, "item")} in a different order
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/** What the last upload, download or sync did, in one or more sentences. */
function describeResult(how: CloudRun, result: CloudResult) {
  const parts: string[] = [];
  if (result.sent) parts.push(`Uploaded ${count(result.sent, "file")}.`);
  if (result.received) {
    parts.push(`Brought ${count(result.received, "file")} here.`);
  }
  if (result.deleted) {
    parts.push(`Deleted ${count(result.deleted, "file")} from the cloud.`);
  }
  if (result.removed) {
    parts.push(
      `Moved ${count(result.removed, "file")} to the Trash here, deleted on another device.`,
    );
  }
  if (result.copies.length) {
    parts.push(
      `Changed in both places, so both versions were kept: ${result.copies.join(", ")}.`,
    );
  }
  if (result.tooBig.length) {
    parts.push(
      `Too large for your Supabase project, so not uploaded: ${result.tooBig.join(", ")}.`,
    );
  }
  if (how === "upload" && result.waiting) {
    parts.push(
      `${count(result.waiting, "change")} in the cloud ${result.waiting === 1 ? "is" : "are"} waiting. Press Sync to get ${result.waiting === 1 ? "it" : "them"}.`,
    );
  }
  if (!parts.length) {
    parts.push(
      how === "download"
        ? "Nothing new to download."
        : "Everything was already up to date.",
    );
  }
  if (how === "download" && result.secretsLeft) {
    parts.push(
      `${count(result.secretsLeft, ".env or API key file")} stayed in the cloud. To get ${result.secretsLeft === 1 ? "it" : "them"}, turn on the switch below and download again.`,
    );
  }
  return parts.join(" ");
}

const RUN_LABEL: Record<CloudRun, string> = {
  sync: "Last synced",
  upload: "Last uploaded",
  download: "Last downloaded",
};

/** "today at 14:32", "yesterday at 09:10", "3 Dec at 18:00". */
function whenText(at: number) {
  const date = new Date(at);
  const time = date.toLocaleTimeString(undefined, { timeStyle: "short" });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const day =
    date.toDateString() === new Date().toDateString()
      ? "today"
      : date.toDateString() === yesterday.toDateString()
        ? "yesterday"
        : date.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          });
  return `${day} at ${time}`;
}

const PHASE_LABEL: Record<CloudJob["phase"], string> = {
  compare: "Comparing files",
  down: "Downloading",
  up: "Uploading",
  finish: "Finishing",
  wipe: "Deleting from the cloud",
};

/** How things stand, for the headline and the line between the two ends. */
function summaryOf(state: CloudState | null, failed: boolean) {
  if (!state) {
    return failed
      ? { tone: "unknown", text: "Couldn't compare with the cloud" }
      : { tone: "busy", text: PHASE_LABEL.compare };
  }
  const { here, cloud, both } = tally(state);
  if (both) {
    return {
      tone: "conflict",
      text: `${count(both, "file")} changed in both places`,
    };
  }
  if (here && cloud) {
    return {
      tone: "pending",
      text: `${here} to upload, ${cloud} to download`,
    };
  }
  if (here) return { tone: "up", text: `${count(here, "change")} to upload` };
  if (cloud) {
    return { tone: "down", text: `${count(cloud, "change")} to download` };
  }
  return { tone: "settled", text: "Everything is in sync" };
}

function tally(state: CloudState | null) {
  const counts = { here: 0, cloud: 0, both: 0 };
  for (const change of state?.changes ?? []) counts[change.where]++;
  return counts;
}

/** The mark before the headline; its meaning is always in the text too. */
function ToneIcon({
  tone,
  draw,
}: {
  tone: string;
  /** Draws the tick: only right after a run, not on every visit. */
  draw: boolean;
}) {
  switch (tone) {
    case "busy":
      return <IconLoader2 aria-hidden className="storage-pane__spinner" />;
    case "settled":
      return <SuccessCheck draw={draw} className="storage-pane__tone-icon" />;
    case "up":
      return <IconArrowUp aria-hidden />;
    case "down":
      return <IconArrowDown aria-hidden />;
    case "pending":
      return <IconArrowsUpDown aria-hidden />;
    default:
      return <IconAlertTriangle aria-hidden />;
  }
}

/**
 * Asks before everything in the cloud is deleted. The username has to be
 * typed, because there is no way back.
 */
function WipeDialog({
  open,
  username,
  host,
  state,
  checking,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  username: string;
  /** Address of the Supabase project. */
  host: string;
  state: CloudState | null;
  /** The counts are being read again. */
  checking: boolean;
  /** Fires on "Cancel", Escape and a click outside. */
  onCancel: () => void;
  /** Fires on the delete button, once the username matches. */
  onConfirm: () => void;
}) {
  const [typed, setTyped] = React.useState("");
  const matches = typed.trim().toLowerCase() === username.toLowerCase();
  const onlyThere = state?.onlyInCloud ?? 0;
  React.useEffect(() => {
    if (open) setTyped("");
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent data-testid="storage-pane-wipe-dialog">
        <form
          className="storage-pane__wipe-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (matches && !checking) onConfirm();
          }}
        >
          <DialogHeader showCloseButton={false}>
            <DialogTitle>Delete all your files in the cloud?</DialogTitle>
          </DialogHeader>
          <DialogBody className="storage-pane__confirm">
            <DialogDescription className={ui.help}>
              This deletes {state ? count(state.files, "file") : "every file"}{" "}
              of {username} from {host} for good. It can't be undone. Files on
              your devices stay, and so do other accounts in the project.
            </DialogDescription>
            {onlyThere ? (
              <p
                className="storage-pane__notice"
                data-testid="storage-pane-wipe-warning-message"
              >
                <IconAlertTriangle aria-hidden className="storage-pane__icon" />
                {count(onlyThere, "file")} {onlyThere === 1 ? "is" : "are"} only
                in the cloud, or newer there. To keep{" "}
                {onlyThere === 1 ? "it" : "them"}, cancel and press Download
                first.
              </p>
            ) : null}
            <label className="storage-pane__field">
              <span className="storage-pane__hint">
                Type <strong>{username}</strong> to confirm
              </span>
              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                data-testid="storage-pane-wipe-input"
              />
            </label>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              data-testid="storage-pane-wipe-cancel-button"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!matches || checking}
              data-testid="storage-pane-wipe-confirm-button"
            >
              Delete all files
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Signed in. One panel shows this device and the cloud as two ends with Sync
 * between them, Upload under the one and Download under the other. Below it:
 * what differs, the option for secret files, and the account.
 */
function CloudView({
  id,
  connection,
  username,
  includeSecrets,
  onSecretsChange,
  onSignedOut,
}: {
  /** File id of the `.storage` file. */
  id: string;
  connection: Connection;
  username: string;
  includeSecrets: boolean;
  /**
   * Fires when the switch for `.env` and API key files is flipped.
   * @param on - whether they are uploaded from now on
   */
  onSecretsChange: (on: boolean) => void;
  /**
   * Fires after signing out, or when the sign-in is no longer valid.
   * @param notice - shown over the sign-in form; null after a sign-out
   */
  onSignedOut: (notice: string | null) => void;
}) {
  const dispatch = useAppDispatch();
  const job = useCloudJob();
  const syncHintId = React.useId();
  const [state, setState] = React.useState<CloudState | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<string | null>(null);
  const [doomed, setDoomed] = React.useState<string[] | null>(null);
  const answer = React.useRef<((yes: boolean) => void) | null>(null);
  const latestCheck = React.useRef(0);

  const fail = React.useCallback(
    (problem: unknown) => {
      if (problem instanceof CloudError && problem.problem === "signed-out") {
        onSignedOut("Your sign-in ended. Sign in again.");
      } else setError(messageOf(problem));
    },
    [onSignedOut],
  );

  const check = React.useCallback(async () => {
    const turn = ++latestCheck.current;
    setChecking(true);
    try {
      const next = await dispatch(checkCloud(connection, includeSecrets));
      if (turn === latestCheck.current) setState(next);
    } catch (problem) {
      if (turn === latestCheck.current) fail(problem);
    } finally {
      if (turn === latestCheck.current) setChecking(false);
    }
  }, [dispatch, connection, includeSecrets, fail]);

  React.useEffect(() => {
    void check();
    return () => {
      latestCheck.current++;
    };
  }, [check]);

  /** Closing the file while the question is open means "keep them". */
  React.useEffect(() => () => answer.current?.(false), []);

  const settle = (yes: boolean) => {
    answer.current?.(yes);
    answer.current = null;
    setDoomed(null);
  };
  const confirmDeletes = (paths: string[]) =>
    new Promise<boolean>((resolve) => {
      answer.current = resolve;
      setDoomed(paths);
    });

  const run = async (how: CloudRun) => {
    setError(null);
    setResult(null);
    try {
      const done = await dispatch(
        runCloud(id, connection, how, includeSecrets, confirmDeletes),
      );
      setResult(describeResult(how, done));
    } catch (problem) {
      fail(problem);
    }
    await check();
  };

  const host = new URL(connection.url).host;
  const project = projectRef(connection.url);
  const [wiping, setWiping] = React.useState(false);

  const wipe = async () => {
    setWiping(false);
    setError(null);
    setResult(null);
    try {
      await dispatch(emptyCloud(id, connection));
      setResult(
        "Deleted all your files in the cloud. The ones on this device are still here.",
      );
    } catch (problem) {
      fail(problem);
    }
    await check();
  };

  const busy = job !== null;
  const counts = tally(state);
  const summary = job
    ? { tone: "busy", text: PHASE_LABEL[job.phase] }
    : summaryOf(state, error !== null && !checking);
  const flow =
    job?.phase === "up" || job?.phase === "finish"
      ? "up"
      : job?.phase === "down"
        ? "down"
        : summary.tone === "settled"
          ? "settled"
          : null;
  const wire = flow
    ? `storage-pane__wire storage-pane__wire--${flow}`
    : "storage-pane__wire";
  const lastRun = state?.lastRun;

  return (
    <div className="storage-pane__body">
      <section className="storage-pane__panel" aria-label="Sync">
        <div className="storage-pane__head">
          <span
            className={`storage-pane__tone storage-pane__tone--${summary.tone}`}
          >
            <ToneIcon tone={summary.tone} draw={result !== null} />
          </span>
          <div className="storage-pane__head-text" role="status">
            <h2
              className="storage-pane__title"
              data-testid="storage-pane-summary-message"
            >
              {summary.text}
            </h2>
            {job ? (
              <p
                className="storage-pane__hint storage-pane__hint--numbers"
                data-testid="storage-pane-progress-message"
              >
                {job.total ? `${job.done} of ${job.total}` : "One moment…"}
              </p>
            ) : result ? (
              <p
                className="storage-pane__hint"
                data-testid="storage-pane-result-message"
              >
                {result}
              </p>
            ) : state ? (
              <p
                className="storage-pane__hint"
                data-testid="storage-pane-last-run-message"
              >
                {lastRun
                  ? `${RUN_LABEL[lastRun.how]} ${whenText(lastRun.at)}`
                  : "Not synced on this device yet"}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={busy || checking}
            data-testid="storage-pane-check-button"
            onClick={() => {
              setError(null);
              setResult(null);
              void check();
            }}
          >
            {checking && !busy ? "Checking…" : "Check again"}
          </Button>
        </div>

        <div className="storage-pane__ends">
          <div className="storage-pane__end">
            <span className="storage-pane__end-icon">
              <IconDeviceLaptop aria-hidden />
            </span>
            <span className="storage-pane__end-text">
              <span className="storage-pane__name">This device</span>
              <span className="storage-pane__hint">
                {!state
                  ? "…"
                  : counts.here + counts.both
                    ? count(counts.here + counts.both, "change")
                    : "Nothing new"}
              </span>
            </span>
          </div>
          <span aria-hidden className={wire} />
          <Button
            type="button"
            size="lg"
            className="storage-pane__sync"
            disabled={busy}
            aria-describedby={syncHintId}
            data-testid="storage-pane-sync-button"
            onClick={() => void run("sync")}
          >
            <IconRefresh />
            Sync
          </Button>
          <span aria-hidden className={wire} />
          <div className="storage-pane__end storage-pane__end--cloud">
            <span className="storage-pane__end-icon">
              <IconCloud aria-hidden />
            </span>
            <span className="storage-pane__end-text">
              <span className="storage-pane__name">Cloud</span>
              <span className="storage-pane__hint">
                {!state
                  ? "…"
                  : counts.cloud + counts.both
                    ? count(counts.cloud + counts.both, "change")
                    : "Nothing new"}
              </span>
            </span>
          </div>
        </div>
        <p
          id={syncHintId}
          className="storage-pane__hint storage-pane__hint--centered"
        >
          Sync gets what's new in the cloud, then uploads your changes.
        </p>

        <div className="storage-pane__track">
          {job ? (
            <Progress
              size="sm"
              value={job.total ? job.done : null}
              max={job.total || 1}
              aria-hidden
            />
          ) : null}
        </div>

        <div className="storage-pane__choices">
          <button
            type="button"
            className="storage-pane__choice"
            disabled={busy}
            data-testid="storage-pane-upload-button"
            onClick={() => void run("upload")}
          >
            <span className="storage-pane__choice-title">
              <IconCloudUpload aria-hidden className="storage-pane__icon" />
              Upload
            </span>
            <span className="storage-pane__hint">
              Sends your changes. Nothing changes on this device.
            </span>
          </button>
          <button
            type="button"
            className="storage-pane__choice"
            disabled={busy}
            data-testid="storage-pane-download-button"
            onClick={() => void run("download")}
          >
            <span className="storage-pane__choice-title">
              <IconCloudDownload aria-hidden className="storage-pane__icon" />
              Download
            </span>
            <span className="storage-pane__hint">
              Gets every cloud file, also ones you deleted here. Nothing changes
              in the cloud.
            </span>
          </button>
        </div>
      </section>

      {error ? <ErrorLine>{error}</ErrorLine> : null}

      {GROUPS.map((group) => (
        <ChangeGroup
          key={group.where}
          {...group}
          changes={
            state?.changes.filter((c) => c.where === group.where) ?? NO_CHANGES
          }
        />
      ))}

      <section className="storage-pane__section">
        <h2 className="storage-pane__label">Options</h2>
        <div className="storage-pane__card">
          <label className="storage-pane__option storage-pane__option--switch">
            <span className="storage-pane__option-text">
              <span className="storage-pane__name">
                Include .env and API key files
              </span>
              <span className="storage-pane__hint">
                {includeSecrets
                  ? "They hold passwords and keys. Whoever owns the Supabase project can read them."
                  : "They hold passwords and keys, so they stay on this device. Ones already uploaded stay in the cloud."}
              </span>
            </span>
            <Switch
              size="sm"
              checked={includeSecrets}
              disabled={busy}
              onCheckedChange={onSecretsChange}
              data-testid="storage-pane-secrets-switch"
            />
          </label>
        </div>
      </section>

      <section className="storage-pane__section">
        <h2 className="storage-pane__label">Account</h2>
        <div className="storage-pane__card">
          <div className="storage-pane__option">
            <span className="storage-pane__option-text">
              <span className="storage-pane__name">{username}</span>
              <span
                className="storage-pane__hint"
                data-testid="storage-pane-usage-message"
              >
                {state
                  ? `${count(state.files, "file")}, ${sizeText(state.used)} in ${host}`
                  : host}
              </span>
            </span>
            <span className="storage-pane__actions">
              {project ? (
                <Button asChild variant="ghost" size="sm">
                  <a
                    href={`${DASHBOARD}/project/${project}/storage/buckets`}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="storage-pane-dashboard-link"
                  >
                    <IconExternalLink />
                    Open Supabase
                  </a>
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                data-testid="storage-pane-sign-out-button"
                onClick={() =>
                  void closeAccount(connection)
                    .catch(() => undefined)
                    .then(() => onSignedOut(null))
                }
              >
                Sign out
              </Button>
            </span>
          </div>
          <div className="storage-pane__option">
            <span className="storage-pane__option-text">
              <span className="storage-pane__name">
                Delete all files in the cloud
              </span>
              <span className="storage-pane__hint">
                {state && !state.files && !state.used
                  ? "You have no files in the cloud."
                  : "Only yours, and for good. Files on your devices stay."}
              </span>
            </span>
            <span className="storage-pane__actions">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={busy || !state || (!state.files && !state.used)}
                data-testid="storage-pane-wipe-button"
                onClick={() => {
                  setWiping(true);
                  void check();
                }}
              >
                Delete all…
              </Button>
            </span>
          </div>
        </div>
      </section>

      <WipeDialog
        open={wiping}
        username={username}
        host={host}
        state={state}
        checking={checking}
        onCancel={() => setWiping(false)}
        onConfirm={() => void wipe()}
      />

      <Dialog
        open={doomed !== null}
        onOpenChange={(open) => {
          if (!open) settle(false);
        }}
      >
        <DialogContent data-testid="storage-pane-confirm-dialog">
          <DialogHeader showCloseButton={false}>
            <DialogTitle>
              Delete {count(doomed?.length ?? 0, "file")} from the cloud?
            </DialogTitle>
          </DialogHeader>
          <DialogBody className="storage-pane__confirm">
            <ul className="storage-pane__confirm-list">
              {doomed?.slice(0, 5).map((path) => (
                <li key={path} className="storage-pane__path">
                  {path}
                </li>
              ))}
              {(doomed?.length ?? 0) > 5 ? (
                <li className="storage-pane__hint">
                  and {(doomed?.length ?? 0) - 5} more
                </li>
              ) : null}
            </ul>
            <DialogDescription className={ui.help}>
              You deleted {doomed?.length === 1 ? "it" : "them"} on this device.
              Your other devices will move{" "}
              {doomed?.length === 1 ? "it" : "them"} to the Trash when they
              sync.
            </DialogDescription>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              data-testid="storage-pane-confirm-cancel-button"
              onClick={() => settle(false)}
            >
              Keep in the cloud
            </Button>
            <Button
              variant="destructive"
              data-testid="storage-pane-confirm-delete-button"
              onClick={() => settle(true)}
            >
              Delete from the cloud
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Editor for `.storage` files: keeps the workspace in the user's own Supabase
 * project. Nothing syncs by itself. Upload sends this device's changes,
 * Download gets the cloud's files, and Sync does both. `cloud-actions.ts` does
 * the work.
 *
 * @remarks
 * Status: stable — Type: editor pane
 *
 * State & behavior: three screens. Setup (no project yet, or "Change
 * project"), sign-in, and the connected view. The file holds the project's
 * address, its publishable key and the switch for secret files; the sign-in is
 * kept in IndexedDB by `cloud-api.ts`. An upload, download or sync goes on when
 * the file is closed, and only one runs at a time.
 *
 * Accessibility: fields are labelled, errors use `role="alert"`, progress and
 * results use `role="status"`.
 *
 * Test ids: listed under "StoragePane" in `data-test-id-list.md`; the root is
 * `storage-pane`.
 *
 * CSS classes: BEM block `storage-pane` (`src/styles/storage-pane.css`).
 *
 * Edge cases:
 * - A secret key is refused and never saved.
 * - Deletes in the cloud are asked about first; "Keep" goes on with the rest.
 * - "Delete all" empties only this account, after its username is typed.
 * - Files over the project's size limit are skipped and named.
 *
 * Dependencies: `@supabase/supabase-js` through `cloud-api.ts`.
 */
export default function StoragePane({ id, content, registerSave }: PaneProps) {
  const dispatch = useAppDispatch();
  const [doc, setDoc] = React.useState<StorageDoc>(() =>
    parseStorage(typeof content === "string" ? content : ""),
  );
  const persist = React.useCallback(
    (next: StorageDoc) => {
      setDoc(next);
      void dispatch(saveContent(id, serializeStorage(next)));
    },
    [dispatch, id],
  );
  useSaveHandler(registerSave, () =>
    dispatch(saveContent(id, serializeStorage(doc))),
  );

  const { url, key } = doc;
  const connection = React.useMemo<Connection | null>(
    () =>
      readProjectUrl(url) === url && keyKind(key) === "publishable"
        ? { url, key }
        : null,
    [url, key],
  );
  const [changing, setChanging] = React.useState(false);
  /** `undefined` while the saved sign-in is read. */
  const [user, setUser] = React.useState<string | null | undefined>();
  const [notice, setNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!connection) return;
    let stale = false;
    setUser(undefined);
    currentUser(connection)
      .then((name) => {
        if (!stale) setUser(name);
      })
      .catch((problem) => {
        if (stale) return;
        setNotice(messageOf(problem));
        setUser(null);
      });
    return () => {
      stale = true;
    };
  }, [connection]);

  const onSignedOut = React.useCallback((why: string | null) => {
    setNotice(why);
    setUser(null);
  }, []);

  const status = !connection
    ? "Not connected"
    : user
      ? `Signed in as ${user}`
      : "Signed out";

  return (
    <div className="storage-pane" data-testid="storage-pane">
      <FileBarSlot>
        <span
          className={
            connection && user
              ? "storage-pane__status storage-pane__status--on"
              : "storage-pane__status"
          }
          data-testid="storage-pane-status-message"
        >
          {status}
        </span>
      </FileBarSlot>
      {!connection || changing ? (
        <SetupView
          doc={doc}
          onConnect={(next) => {
            persist({ ...doc, ...next });
            setNotice(null);
            setChanging(false);
          }}
          onCancel={connection ? () => setChanging(false) : undefined}
        />
      ) : user === undefined ? null : user === null ? (
        <SignInView
          key={notice}
          connection={connection}
          notice={notice}
          onSignedIn={(name) => {
            setNotice(null);
            setUser(name);
          }}
          onChangeProject={() => setChanging(true)}
        />
      ) : (
        <CloudView
          id={id}
          connection={connection}
          username={user}
          includeSecrets={doc.includeSecrets}
          onSecretsChange={(includeSecrets) =>
            persist({ ...doc, includeSecrets })
          }
          onSignedOut={onSignedOut}
        />
      )}
    </div>
  );
}
