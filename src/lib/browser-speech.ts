/**
 * Speech to text with the browser's own recognizer (Web Speech API): Chrome,
 * Edge and Safari have it, Firefox does not. Chrome and Safari may send the
 * audio to Google or Apple to recognize it.
 */

/** The part of `SpeechRecognition` used here; TypeScript's DOM types lack it. */
type Recognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: SpeechRecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

/** One recording in progress, whichever service writes the text. */
export type Dictation = {
  /** The words, once stopped. Rejects on failure or {@link discard}. */
  text: Promise<string>;
  /** Stops listening; `text` settles soon after. */
  stop: () => void;
  /** Stops listening and throws the words away. */
  discard: () => void;
};

/** A promise settled from outside, by whichever event comes first. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** How long to wait for the last words after stopping. */
const LAST_WORDS_MS = 3000;

/** Errors that end a session but not the dictation: it just starts again. */
const PASSING = new Set(["no-speech", "aborted"]);

const ERRORS: Record<string, string> = {
  "not-allowed": "Allow the microphone for this site to dictate.",
  "service-not-allowed": "Speech recognition is turned off in this browser.",
  "audio-capture": "No microphone was found.",
  network:
    "Speech recognition could not reach its service. Check your connection.",
  "language-not-supported":
    "This browser can't recognize English speech. Try Chrome or Edge, or a Gemini chat.",
};

function recognizer(): (new () => Recognizer) | undefined {
  const w = window as unknown as Record<string, new () => Recognizer>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** The web app, where dictation works; the desktop app sends users there. */
const WEB_APP = "https://note.wauxstudio.men";

/**
 * Throws, with a message for the user, where dictation can't work. Electron
 * has the recognizer but not Google's key for its service, so it would only
 * fail with a `network` error once listening.
 */
export function assertSpeechAvailable() {
  if (/\bElectron\//.test(navigator.userAgent)) {
    throw new Error(
      `Speech to text isn't available in the desktop app. Please visit ${WEB_APP} to dictate.`,
    );
  }
  if (!recognizer()) {
    throw new Error(
      "This browser has no speech recognition. Use Chrome, Edge or Safari, or a Gemini chat.",
    );
  }
}

/** Dictation is English only; the browser's own kind (en-GB…) if it has one. */
function englishTag() {
  return navigator.language.startsWith("en") ? navigator.language : "en-US";
}

/**
 * Listens for English until stopped. The browser ends a session by itself after a
 * silence or about a minute, so a new one starts and the words add up.
 */
export function dictateInBrowser(lang = englishTag()): Dictation {
  assertSpeechAvailable();
  const Recognition = recognizer()!;
  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;

  const { promise, resolve, reject } = deferred<string>();
  const said: string[] = [];
  /** This session's words, including ones the browser may still revise. */
  let session = "";
  let state: "listening" | "stopping" | "over" = "listening";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const keepSession = () => {
    if (session.trim()) said.push(session.trim());
    session = "";
  };
  const settle = (error?: Error) => {
    if (state === "over") return;
    state = "over";
    clearTimeout(timer);
    recognition.onresult = recognition.onerror = recognition.onend = null;
    recognition.abort();
    keepSession();
    if (error) reject(error);
    else resolve(said.join(" "));
  };

  recognition.onresult = ({ results }) => {
    session = Array.from(results, (result) => result[0].transcript.trim())
      .filter(Boolean)
      .join(" ");
  };
  recognition.onerror = ({ error }) => {
    if (PASSING.has(error)) return;
    settle(new Error(ERRORS[error] ?? `Speech recognition failed (${error}).`));
  };
  recognition.onend = () => {
    if (state === "stopping") {
      settle();
      return;
    }
    keepSession();
    try {
      recognition.start();
    } catch (error) {
      settle(error instanceof Error ? error : new Error(String(error)));
    }
  };
  recognition.start();

  return {
    text: promise,
    stop: () => {
      if (state !== "listening") return;
      state = "stopping";
      timer = setTimeout(() => settle(), LAST_WORDS_MS);
      recognition.stop();
    },
    discard: () => settle(new DOMException("Discarded", "AbortError")),
  };
}
