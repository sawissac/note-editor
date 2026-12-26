/**
 * Talks to the user's own Supabase project for `.storage` files: the
 * sign-in (Supabase Auth), the file tree (the functions of
 * `cloud-setup.sql`) and the contents (a private bucket, gzipped, named by
 * their SHA-256). Loaded with the `.storage` editor only.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { CloudNode } from "@/lib/cloud-plan";
import { type FileContent, storage } from "@/lib/storage";

const BUCKET = "bento-files";

/**
 * Supabase signs in with an email address. A username becomes one at the
 * app's own domain; nothing is ever sent to it, which is why "Confirm email"
 * has to be off in the project.
 */
const EMAIL_DOMAIN = "note.wauxstudio.men";

export type Connection = { url: string; key: string };

export type CloudProblem =
  | "offline"
  | "key"
  | "setup"
  | "confirm-email"
  | "signed-out"
  | "outdated"
  | "too-big"
  | "other";

/** A failed call, with a message fit for the user. */
export class CloudError extends Error {
  constructor(
    message: string,
    readonly problem: CloudProblem = "other",
  ) {
    super(message);
  }
}

const offline = () =>
  new CloudError(
    "Can't reach your Supabase project. Check your internet connection, and that the project isn't paused.",
    "offline",
  );
const signedOut = () => new CloudError("Sign in again.", "signed-out");
const notSetUp = () =>
  new CloudError(
    "This project has no Bento tables yet. Run the SQL script in it, then try again.",
    "setup",
  );
const confirmEmail = () =>
  new CloudError(
    "Turn off “Confirm email” in your Supabase project, then try again.",
    "confirm-email",
  );

/** The parts of Supabase's different error objects used here. */
type RawError = {
  message?: string;
  code?: string;
  status?: number;
  statusCode?: string | number;
  name?: string;
};

function explain(raw: unknown): CloudError {
  if (raw instanceof CloudError) return raw;
  const error = (raw ?? {}) as RawError;
  const text = error.message ?? "";
  const status = Number(error.statusCode ?? error.status ?? 0);
  if (/bento: outdated|bento: content missing/.test(text)) {
    return new CloudError(
      "The cloud changed meanwhile. Press Sync again.",
      "outdated",
    );
  }
  if (/failed to fetch|fetch failed|networkerror|load failed/i.test(text)) {
    return offline();
  }
  if (/invalid api key|no api key/i.test(text)) {
    return new CloudError(
      "That key doesn't belong to this Supabase project.",
      "key",
    );
  }
  if (error.code === "PGRST202" || /bucket not found/i.test(text)) {
    return notSetUp();
  }
  if (
    /bento: signed out|jwt expired|invalid jwt/i.test(text) ||
    error.code === "PGRST301" ||
    error.code === "PGRST303"
  ) {
    return signedOut();
  }
  if (status === 413 || /exceeded the maximum allowed size/i.test(text)) {
    return new CloudError(
      "That file is too large for your project.",
      "too-big",
    );
  }
  return new CloudError(text || "Supabase had a problem. Try again.");
}

/* ── The connection ─────────────────────────────────────────────────── */

/**
 * Keeps the sign-in in IndexedDB rather than localStorage, which a
 * workspace backup copies in full.
 */
const sessionStore = {
  getItem: (name: string) => storage.getMeta<string>(name),
  setItem: async (name: string, value: string) => {
    await storage.setMeta(name, value);
  },
  removeItem: async (name: string) => {
    await storage.setMeta(name, null);
  },
};

const clients = new Map<string, SupabaseClient>();

function clientOf({ url, key }: Connection) {
  const id = `${url}|${key}`;
  let client = clients.get(id);
  if (!client) {
    client = createClient(url, key, {
      auth: {
        storage: sessionStore,
        storageKey: `cloud-auth:${url}`,
        detectSessionInUrl: false,
      },
    });
    clients.set(id, client);
  }
  return client;
}

/**
 * Checks a project before it is used: the key fits, the script was run, and
 * sign-up works without an email. Resolves to the setup steps still missing;
 * throws when the project can't be reached or the key is not its own.
 */
export async function checkProject(
  connection: Connection,
): Promise<CloudError[]> {
  let response: Response;
  try {
    response = await fetch(`${connection.url}/auth/v1/settings`, {
      headers: { apikey: connection.key },
    });
  } catch {
    throw offline();
  }
  if (response.status === 401 || response.status === 403) {
    throw explain({ message: "Invalid API key" });
  }
  if (!response.ok) throw offline();
  const settings = (await response.json().catch(() => null)) as {
    mailer_autoconfirm?: boolean;
  } | null;
  const { error } = await clientOf(connection).rpc("bento_version");
  const missing: CloudError[] = [];
  if (error) {
    const known = explain(error);
    if (known.problem !== "setup") throw known;
    missing.push(known);
  }
  if (settings?.mailer_autoconfirm === false) missing.push(confirmEmail());
  return missing;
}

/* ── The account ────────────────────────────────────────────────────── */

export const PASSWORD_MIN = 8;

export function isUsername(name: string) {
  return /^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/i.test(name.trim());
}

async function sessionOf(connection: Connection) {
  const { data, error } = await clientOf(connection).auth.getSession();
  if (error) {
    const known = explain(error);
    throw known.problem === "offline" ? known : signedOut();
  }
  return data.session;
}

async function userIdOf(connection: Connection) {
  const session = await sessionOf(connection);
  if (!session) throw signedOut();
  return session.user.id;
}

const usernameOf = (email: string | undefined) => email?.split("@")[0] ?? "";

/** The signed-in username, or null. */
export async function currentUser(connection: Connection) {
  const session = await sessionOf(connection);
  return session ? usernameOf(session.user.email) : null;
}

/** Signs in, or creates the account first. Resolves to the username. */
export async function openAccount(
  connection: Connection,
  how: "sign-in" | "sign-up",
  username: string,
  password: string,
) {
  const { auth } = clientOf(connection);
  const credentials = {
    email: `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`,
    password,
  };
  const { data, error } =
    how === "sign-up"
      ? await auth.signUp(credentials)
      : await auth.signInWithPassword(credentials);
  if (error) {
    switch (error.code) {
      case "invalid_credentials":
        throw new CloudError("Wrong username or password.");
      case "user_already_exists":
      case "email_exists":
        throw new CloudError("That username is taken in this project.");
      case "email_not_confirmed":
      case "email_address_not_authorized":
      case "over_email_send_rate_limit":
        throw confirmEmail();
      case "signup_disabled":
        throw new CloudError("This Supabase project doesn't allow new users.");
      case "over_request_rate_limit":
        throw new CloudError("Too many tries. Wait a few minutes.");
      case "weak_password":
        throw new CloudError(error.message);
    }
    throw explain(error);
  }
  if (!data.session) throw confirmEmail();
  return usernameOf(data.session.user.email);
}

/** Signs this browser out; other devices stay signed in. */
export async function closeAccount(connection: Connection) {
  await clientOf(connection).auth.signOut({ scope: "local" });
}

/* ── The tree ───────────────────────────────────────────────────────── */

export type Manifest = {
  /** Id of this user's tree: a re-created one has another. */
  tree: string | null;
  revision: number;
  nodes: CloudNode[];
  /** Bytes stored. */
  used: number;
};

async function callFunction<T>(
  connection: Connection,
  name: string,
  args?: Record<string, unknown>,
): Promise<T> {
  await userIdOf(connection);
  const { data, error } = await clientOf(connection).rpc(name, args);
  if (error) throw explain(error);
  return data as T;
}

export function fetchManifest(connection: Connection) {
  return callFunction<Manifest>(connection, "bento_tree");
}

export function commitTree(
  connection: Connection,
  change: { base: number; upserts: CloudNode[]; deletes: string[] },
) {
  return callFunction<{ tree: string; revision: number }>(
    connection,
    "bento_commit",
    change,
  );
}

/* ── Contents ───────────────────────────────────────────────────────── */

const hex = (buffer: ArrayBuffer) =>
  Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

const bytesOf = (content: FileContent): Uint8Array<ArrayBuffer> =>
  typeof content === "string"
    ? new TextEncoder().encode(content)
    : new Uint8Array(content);

export async function hashContent(content: FileContent) {
  return hex(await crypto.subtle.digest("SHA-256", bytesOf(content)));
}

const through = (
  bytes: Blob,
  stream: CompressionStream | DecompressionStream,
) => new Response(bytes.stream().pipeThrough(stream)).arrayBuffer();

/** Stores a content under its hash; one that is already there is fine. */
export async function uploadContent(
  connection: Connection,
  hash: string,
  content: FileContent,
) {
  const userId = await userIdOf(connection);
  const zipped = await through(
    new Blob([bytesOf(content)]),
    new CompressionStream("gzip"),
  );
  const { error } = await clientOf(connection)
    .storage.from(BUCKET)
    .upload(`${userId}/${hash}`, zipped, { contentType: "application/gzip" });
  if (!error) return;
  const raw = error as RawError;
  if (
    Number(raw.statusCode) === 409 ||
    /already exists/i.test(raw.message ?? "")
  )
    return;
  throw explain(error);
}

/** Reads a content back and checks that it arrived whole. */
export async function downloadContent(
  connection: Connection,
  hash: string,
  encoding: CloudNode["encoding"],
): Promise<FileContent> {
  const userId = await userIdOf(connection);
  const { data, error } = await clientOf(connection)
    .storage.from(BUCKET)
    .download(`${userId}/${hash}`);
  if (error) throw explain(error);
  const damaged = new CloudError("A file in the cloud is damaged.");
  const bytes = await through(data, new DecompressionStream("gzip")).catch(
    () => {
      throw damaged;
    },
  );
  if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== hash) throw damaged;
  return encoding === "text" ? new TextDecoder().decode(bytes) : bytes;
}

/** Deletes contents no file uses any more, to free their space. */
export async function dropUnused(connection: Connection) {
  const names = await callFunction<string[]>(connection, "bento_unused");
  if (!names.length) return;
  const { error } = await clientOf(connection)
    .storage.from(BUCKET)
    .remove(names);
  if (error) throw explain(error);
}

/** Contents deleted per request. */
const WIPE_BATCH = 100;

/**
 * Deletes everything this account has in the cloud. The account itself stays,
 * and so does everything of other accounts in the project.
 */
export async function wipeFiles(
  connection: Connection,
  onProgress: (done: number, total: number) => void,
) {
  const userId = await userIdOf(connection);
  const client = clientOf(connection);
  const bucket = client.storage.from(BUCKET);
  const names: string[] = [];
  for (;;) {
    const { data, error } = await bucket.list(userId, {
      limit: 1000,
      offset: names.length,
    });
    if (error) throw explain(error);
    if (!data.length) break;
    names.push(...data.map((file) => `${userId}/${file.name}`));
  }
  // The tree goes too: the next upload starts one with a new id, so other
  // devices take their files for new ones, not for deleted in the cloud. It
  // goes twice, in case another device uploads in between.
  for (const table of ["bento_trees", "bento_nodes", "bento_trees"]) {
    const { error } = await client.from(table).delete().eq("user_id", userId);
    if (error) throw explain(error);
  }
  for (let at = 0; at < names.length; at += WIPE_BATCH) {
    onProgress(at, names.length);
    const { error } = await bucket.remove(names.slice(at, at + WIPE_BATCH));
    if (error) throw explain(error);
  }
}

/** Runs `task` over `items`, at most `limit` at a time; stops on a failure. */
export async function eachLimited<T>(
  items: readonly T[],
  limit: number,
  task: (item: T) => Promise<void>,
) {
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (next < items.length && !failed) {
      try {
        await task(items[next++]);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
}
