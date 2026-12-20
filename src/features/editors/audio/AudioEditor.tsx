import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconFolderOpen,
  IconMicrophone,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlayerStopFilled,
  IconPlus,
  IconSubtitles,
} from "@tabler/icons-react";
import * as React from "react";
import { useDropzone } from "react-dropzone";
import { useDefaultLayout } from "react-resizable-panels";

import { AudioArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { writableAudioFormats } from "@/lib/audio-codec";
import {
  AUDIO_ACCEPT,
  AUDIO_FORMATS,
  type AudioFormat,
  isAudioProject,
  sniffAudioFormat,
} from "@/lib/audio-formats";
import {
  decodeSource,
  joinClips,
  renderMix,
  stripPeaks,
} from "@/lib/audio-mix";
import {
  type AudioClip,
  type AudioNoteRef,
  type AudioOutput,
  type AudioProject,
  type AudioSource,
  type AudioTranscript,
  clipLength,
  clipOf,
  clipOffsets,
  clipsSignature,
  DEFAULT_OUTPUT,
  fitFades,
  formatTime,
  locate,
  MIN_CLIP_SECONDS,
  newId,
  parseTime,
  readProject,
  splitClip,
  stripExtension,
  totalLength,
  writeProject,
} from "@/lib/audio-project";
import {
  cleanCorrection,
  transcriptNote,
  transcriptToMarkdown,
} from "@/lib/audio-transcript";
import { runAi } from "@/lib/ai-run";
import { providerInfo } from "@/lib/chat-doc";
import { transcriptFixPrompt } from "@/system-prompts";
import { cn } from "@/lib/cn";
import * as ui from "@/lib/ui-styles";
import { useDragSensors } from "@/lib/dnd-sensors";
import { baseNameLength, kindOf } from "@/lib/file-types";
import { hrefOf } from "@/lib/note-links";
import { downloadFile, storage } from "@/lib/storage";
import { speechFromBuffer, transcribeSpeech } from "@/lib/voice-model";
import { addFileWithContent, openFile, saveContent } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  saveOpenEditors,
  usePaneFocused,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { PaneSkeleton } from "@/features/editors/PaneSkeleton";
import { useBinaryAutosave } from "@/features/editors/use-binary-autosave";
import { BarIconButton, errorText } from "@/features/editors/audio/audio-ui";
import { AudioClipBlock } from "@/features/editors/audio/AudioClipBlock";
import { AudioClipPanel } from "@/features/editors/audio/AudioClipPanel";
import { AudioExportMenu } from "@/features/editors/audio/AudioExportMenu";
import {
  AudioTranscriptPanel,
  type TranscriptPhase,
} from "@/features/editors/audio/AudioTranscriptPanel";
import { useAiSetup } from "@/features/editors/use-ai-key";
import {
  ClipPlayer,
  playheadIn,
  usePlayer,
} from "@/features/editors/audio/clip-player";

/** The recorder brings wavesurfer.js; it loads the first time Record is used. */
const AudioRecorder = React.lazy(() =>
  import("@/features/editors/audio/AudioRecorder").then((m) => ({
    default: m.AudioRecorder,
  })),
);

/** A sound ready to play: its stored form, decoded audio and strip outline. */
type Loaded = { source: AudioSource; buffer: AudioBuffer; peaks: Float32Array };
type History = { stack: AudioClip[][]; index: number };
type Notice = { tone: "info" | "error"; text: string };
/** Where Split cuts: a clip, and seconds into its sound. */
type Cursor = { clipId: string; time: number };

/** Undo steps kept. Steps are clip lists, so they are small. */
const HISTORY_STEPS = 300;
/** Largest file accepted as a clip. */
const MAX_FILE_BYTES = 200 * 1024 * 1024;
/** What the drop zone and Add files take: sounds and other `.audio` files. */
const ACCEPT = {
  ...AUDIO_ACCEPT,
  "application/vnd.note-editor.audio": [".audio"],
};
const EMPTY: AudioClip[] = [];
/** Panel ids of the clips ⇄ transcript split (its saved layouts use them). */
const CLIPS_PANEL = "audio-clips";
const TRANSCRIPT_PANEL = "audio-transcript";
/** The AI correction gives up after this long; the words stay as heard. */
const CORRECT_TIMEOUT_MS = 180_000;
/** How long an info notice ("Added 1 clip.") stays up. Errors stay. */
const NOTICE_MS = 5000;

/** The cursor as seconds into the joined clips; 0 without one. */
function cursorOffset(clips: readonly AudioClip[], cursor: Cursor | null) {
  const index = cursor ? clips.findIndex((c) => c.id === cursor.clipId) : -1;
  if (!cursor || index < 0) return 0;
  const clip = clips[index];
  const local = Math.min(
    clipLength(clip),
    Math.max(0, cursor.time - clip.start),
  );
  return clipOffsets(clips)[index] + local;
}

async function loadSource(source: AudioSource): Promise<Loaded> {
  const buffer = await decodeSource(source);
  return {
    source: {
      ...source,
      sampleRate: buffer.sampleRate,
      duration: buffer.duration,
    },
    buffer,
    peaks: stripPeaks(buffer),
  };
}

/** `clip` held inside a sound `duration` seconds long. */
function conform(clip: AudioClip, duration: number): AudioClip {
  const start = Math.max(0, Math.min(clip.start, duration - MIN_CLIP_SECONDS));
  const end = Math.min(duration, Math.max(clip.end, start + MIN_CLIP_SECONDS));
  return fitFades({ ...clip, start: Math.max(0, start), end });
}

/**
 * The `.audio` editor: clips — recordings and imported files — side by
 * side on a track, played left to right as a single sound. Record or add
 * files (or other `.audio` files from the workspace), drag blocks into
 * order, then work on the selected clip in the panel pinned at the bottom
 * with the dock (the track stays centred above):
 * trim it on a small strip, split, duplicate, set volume and fades. The
 * dock's position field shows where playback (or the cursor) is in the
 * joined clips; type a time there to move to it. While recording, the
 * recorder takes the bottom instead. Export joins the clips into one file.
 * Transcribe in the file bar (beside Ask AI) opens
 * {@link AudioTranscriptPanel} on the right: it runs Whisper (on the
 * device) over the joined clips, has AI correct the words when the
 * workspace has a key (`transcript-fix` prompt, Ask AI's key and model),
 * and shows the result in the Markdown editor,
 * where selected text can go to Ask AI; the file bar's Ask AI reads the
 * whole transcript. Save as Markdown writes it into a note next to the
 * file (saving again updates the same note).
 * No big waveform view. Mounted by {@link AudioPane}.
 *
 * @remarks
 * Status: stable — Type: feature
 *
 * State & behavior: the file is a clip list (`@/lib/audio-project`); the
 * sounds are kept byte for byte and decoded once, so edits only change the
 * list and undo is cheap ({@link HISTORY_STEPS} steps). A plain sound
 * opens as one clip and stays plain until the first edit. Edits autosave
 * (the list, not a re-encode); exports join the clips with Web Audio and
 * encode them in the format picked under Export, which is stored in the
 * file so explorer downloads use it too. Playback schedules every clip on
 * one `AudioContext` ({@link ClipPlayer}) and stops on any edit.
 * The transcript (Markdown, with a signature of the clips it came from)
 * and the saved note's id live in the file (`@/lib/audio-project`); they
 * autosave but are not undo steps; a new or corrected transcript (and
 * Clear) is written at once, even if the file was closed meanwhile. The
 * file opens with the panel showing when it has a transcript.
 *
 * Accessibility: the track is a labelled group of sortable blocks (a
 * focused block: Space lifts it, ← / → move it, Space drops); every
 * control is labelled. Keys while the pane is focused (not in a field):
 * Space play / pause all, S split at the cursor, ⌘D duplicate, Delete
 * removes the selected clip, ← / → select, ⌥← / ⌥→ move it, ⌘Z / ⇧⌘Z
 * undo / redo, Esc deselects.
 *
 * Test ids: root `audio-editor`, `audio-editor-undo-button`,
 * `audio-editor-redo-button`, `audio-editor-track`,
 * `audio-editor-select-message`,
 * `audio-editor-empty-message`, `audio-editor-empty-add-button`,
 * `audio-editor-empty-record-button`,
 * `audio-editor-empty-workspace-trigger`, `audio-editor-play-button`,
 * `audio-editor-stop-button`, `audio-editor-position-input`,
 * `audio-editor-clock-message`, `audio-editor-recording-message`,
 * `audio-editor-recorder-loading-message`,
 * `audio-editor-notice-message`, `audio-editor-busy-message`,
 * `audio-editor-record-button`, `audio-editor-add-button`,
 * `audio-editor-workspace-trigger`, `audio-editor-workspace-<nodeId>-item`,
 * `audio-editor-file-input`, `audio-editor-error-message`,
 * `audio-editor-transcribe-button` (file bar: transcript panel toggle).
 *
 * CSS classes: `audio-shell` and its `__main` element (the clips beside
 * the transcript panel, in a resizable split whose width is remembered
 * for all `.audio` files); `audio-pane` (`--drop`) and its `__scroll`, `__body`,
 * `__track`, `__placeholder`, `__empty-status`, `__controls`, `__hint`,
 * `__dock`, `__dock-group`, `__position`, `__clock`, `__notice`
 * (`--error`), `__spacer`, `__message`, `__bar-icon` elements.
 *
 * Edge cases:
 * - A sound that won't decode → the editor shows an error and leaves the
 *   file untouched.
 * - Files over 200 MB, or that aren't audio, are skipped with a note.
 * - An empty list is allowed; downloading it gives the `.audio` file.
 *   While it is empty the bottom controls are hidden: the empty state
 *   offers Record, Add and From workspace, and shows the notices.
 * - Info notices ("Added 1 clip.") clear after a few seconds or on the
 *   next edit; errors stay until the next edit.
 * - A typed position past the end puts the cursor at the end of the last
 *   clip; an unreadable one is ignored.
 * - The first transcription downloads the speech model (~249 MB, once).
 *   Closing the file mid-transcription drops that result.
 * - Clips changed after transcribing → the panel says the transcript is
 *   out of date and offers Transcribe again.
 *
 * Dependencies: dnd kit (reorder), react-dropzone (drop / pick files),
 * wavesurfer.js Record plugin (recorder), Mediabunny (decode fallback,
 * encode), Transformers.js (Whisper, `@/lib/voice-model`) — the last three
 * load on first use.
 */
export function AudioEditor({
  id,
  name,
  content,
  isDark,
  registerSave,
}: AudioEditorProps) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const parentId = nodes[id]?.parentId ?? null;
  const baseName = name.slice(0, baseNameLength(name)) || "audio";

  const [phase, setPhase] = React.useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const sourcesRef = React.useRef(new Map<string, Loaded>());
  const [sourcesVersion, bumpSources] = React.useReducer(
    (n: number) => n + 1,
    0,
  );
  const [history, setHistoryState] = React.useState<History>({
    stack: [EMPTY],
    index: 0,
  });
  const historyRef = React.useRef(history);
  const [output, setOutputState] = React.useState<AudioOutput>(DEFAULT_OUTPUT);
  const outputRef = React.useRef(output);
  const [formats, setFormats] = React.useState<AudioFormat[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [cursor, setCursor] = React.useState<Cursor | null>(null);
  const [recording, setRecording] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [player] = React.useState(() => new ClipPlayer());
  const dirty = React.useRef(false);
  /** The transcript side panel (Transcribe in the file bar). */
  const [panelOpen, setPanelOpen] = React.useState(false);
  // The panel's width, as last dragged, for every `.audio` file.
  const splitLayout = useDefaultLayout({
    id: "audio-transcript-split",
    panelIds: panelOpen ? [CLIPS_PANEL, TRANSCRIPT_PANEL] : [CLIPS_PANEL],
    onlySaveAfterUserInteractions: true,
  });
  /** What the joined clips say, as Markdown; edits land here. */
  const [transcript, setTranscriptState] = React.useState<
    AudioTranscript | undefined
  >();
  const transcriptRef = React.useRef(transcript);
  /** Bumped by each transcription, to reload the panel's editor. */
  const [editorKey, bumpEditor] = React.useReducer((n: number) => n + 1, 0);
  /** Whisper writing the words, then AI correcting them; null when idle. */
  const [transcriptPhase, setTranscriptPhase] =
    React.useState<TranscriptPhase>(null);
  /** The AI's correction so far, shown while it streams. */
  const [correction, setCorrection] = React.useState("");
  /** Stops an AI correction when the file closes. */
  const correctAbort = React.useRef<AbortController | null>(null);
  // The key and model the app's small AI actions use (Ask AI's choice).
  const { key: aiKey } = useAiSetup();
  const aiKeyRef = React.useRef(aiKey);
  aiKeyRef.current = aiKey;
  /** The Markdown note the transcript was saved to ("Save as Markdown"). */
  const [note, setNoteState] = React.useState<AudioNoteRef | undefined>();
  const noteRef = React.useRef(note);
  const mountedRef = React.useRef(true);

  const clips = history.stack[history.index];
  const clipsRef = React.useRef(clips);
  clipsRef.current = clips;
  const buffers = React.useMemo(
    () =>
      new Map(
        [...sourcesRef.current].map(([key, loaded]) => [key, loaded.buffer]),
      ),
    // Rebuilt whenever a sound is added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sourcesVersion],
  );
  const selectedIndex = clips.findIndex((c) => c.id === selectedId);
  const selectedClip = selectedIndex >= 0 ? clips[selectedIndex] : null;
  const isBusy = busy !== null;
  const total = totalLength(clips);

  React.useEffect(() => () => player.dispose(), [player]);
  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      correctAbort.current?.abort();
    };
  }, []);

  // Info notices fade on their own, so "Added 1 clip." doesn't outlive
  // the clip. Errors stay until the next action.
  React.useEffect(() => {
    if (notice?.tone !== "info") return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  /* ── Load ─────────────────────────────────────────────────────────── */

  React.useEffect(() => {
    let live = true;
    (async () => {
      const bytes =
        content instanceof ArrayBuffer ? content : new ArrayBuffer(0);
      const project = readProject(bytes, name);
      for (const source of project.sources) {
        let loaded: Loaded;
        try {
          loaded = await loadSource(source);
        } catch (error) {
          throw new Error(
            `“${source.name}” could not be decoded (${errorText(error)}).`,
          );
        }
        if (!live) return;
        sourcesRef.current.set(source.id, loaded);
      }
      const first = project.clips.flatMap((clip) => {
        const loaded = sourcesRef.current.get(clip.sourceId);
        return loaded ? [conform(clip, loaded.buffer.duration)] : [];
      });
      const start = { stack: [first], index: 0 };
      historyRef.current = start;
      setHistoryState(start);
      outputRef.current = project.output;
      setOutputState(project.output);
      transcriptRef.current = project.transcript;
      setTranscriptState(project.transcript);
      // A file with a transcript opens with it showing.
      setPanelOpen(!!project.transcript);
      noteRef.current = project.note;
      setNoteState(project.note);
      setSelectedId(first[0]?.id ?? null);
      bumpSources();
      setPhase("ready");
    })().catch((error: unknown) => {
      if (!live) return;
      setLoadError(errorText(error));
      setPhase("error");
    });
    return () => {
      live = false;
    };
    // Read once per mounted file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (phase !== "ready") return;
    let live = true;
    void writableAudioFormats().then((list) => live && setFormats(list));
    return () => {
      live = false;
    };
  }, [phase]);

  /* ── Saving ───────────────────────────────────────────────────────── */

  const projectNow = (): AudioProject => ({
    clips: historyRef.current.stack[historyRef.current.index],
    sources: [...sourcesRef.current.values()].map((l) => l.source),
    output: outputRef.current,
    transcript: transcriptRef.current,
    note: noteRef.current,
  });

  const save = async () => {
    if (!dirty.current) return;
    dirty.current = false;
    try {
      await dispatch(saveContent(id, writeProject(projectNow())));
    } catch (error) {
      dirty.current = true;
      setNotice({ tone: "error", text: `Not saved: ${errorText(error)}` });
    }
  };
  useSaveHandler(registerSave, save);
  const autosave = useBinaryAutosave(save);
  const changed = () => {
    dirty.current = true;
    autosave.onChange();
  };

  /* ── History ──────────────────────────────────────────────────────── */

  const setHistory = (next: History) => {
    historyRef.current = next;
    setHistoryState(next);
  };

  /** Makes `next` the clip list, as one undo step. */
  const commit = (next: AudioClip[]) => {
    const h = historyRef.current;
    const stack = [...h.stack.slice(0, h.index + 1), next].slice(
      -HISTORY_STEPS,
    );
    setHistory({ stack, index: stack.length - 1 });
    player.stop();
    setNotice(null);
    changed();
  };

  const go = (delta: number) => {
    const h = historyRef.current;
    const index = h.index + delta;
    if (isBusy || index < 0 || index >= h.stack.length) return;
    setHistory({ ...h, index });
    player.stop();
    setNotice(null);
    changed();
  };
  const canUndo = history.index > 0;
  const canRedo = history.index < history.stack.length - 1;

  const setOutput = (next: AudioOutput) => {
    outputRef.current = next;
    setOutputState(next);
    changed();
  };

  /* ── Clip edits ───────────────────────────────────────────────────── */

  const replaceClip = (clip: AudioClip) =>
    commit(clipsRef.current.map((c) => (c.id === clip.id ? clip : c)));

  const removeClip = (clipId: string) => {
    const list = clipsRef.current;
    const index = list.findIndex((c) => c.id === clipId);
    if (index < 0) return;
    const next = list.filter((c) => c.id !== clipId);
    commit(next);
    setSelectedId(next[Math.min(index, next.length - 1)]?.id ?? null);
    if (cursor?.clipId === clipId) setCursor(null);
  };

  const duplicateClip = (clipId: string) => {
    const list = clipsRef.current;
    const index = list.findIndex((c) => c.id === clipId);
    if (index < 0) return;
    const copy = { ...list[index], id: newId() };
    commit([...list.slice(0, index + 1), copy, ...list.slice(index + 1)]);
    setSelectedId(copy.id);
  };

  const moveClip = (clipId: string, delta: number) => {
    const list = clipsRef.current;
    const from = list.findIndex((c) => c.id === clipId);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= list.length) return;
    commit(arrayMove(list, from, to));
  };

  /** Cuts `clipId` at the playhead (while playing) or the cursor. */
  const split = (clipId: string) => {
    const list = clipsRef.current;
    const index = list.findIndex((c) => c.id === clipId);
    if (index < 0) return;
    const state = player.getState();
    const at =
      (state.playing ? playheadIn(state, clipId) : null) ??
      (cursor?.clipId === clipId ? cursor.time : null);
    if (at === null) {
      setNotice({
        tone: "info",
        text: "Click the clip's strip where it should be cut, then split.",
      });
      return;
    }
    const halves = splitClip(list[index], at);
    if (!halves) return;
    commit([...list.slice(0, index), ...halves, ...list.slice(index + 1)]);
    setSelectedId(halves[1].id);
    setCursor(null);
  };

  // True from drag start until just after the drop, so the keys that lift,
  // move and drop a clip with the keyboard aren't read as shortcuts too.
  const draggingRef = React.useRef(false);
  const endDrag = () => {
    setTimeout(() => {
      draggingRef.current = false;
    }, 0);
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    endDrag();
    if (!over || active.id === over.id) return;
    const list = clipsRef.current;
    const from = list.findIndex((c) => c.id === active.id);
    const to = list.findIndex((c) => c.id === over.id);
    if (from >= 0 && to >= 0) commit(arrayMove(list, from, to));
  };
  // A few px of mouse travel first, so clicking the grip still focuses it.
  const sensors = useDragSensors(
    { coordinateGetter: sortableKeyboardCoordinates },
    4,
  );

  /* ── Adding sounds ────────────────────────────────────────────────── */

  /**
   * Turns each file into clips — a sound becomes one, another `.audio`
   * file brings all of its clips — and inserts them after the selected
   * clip (else at the end).
   */
  const addFiles = async (items: { name: string; bytes: ArrayBuffer }[]) => {
    if (!items.length) return;
    player.stop();
    setBusy(items.length > 1 ? `Adding ${items.length} files…` : "Adding…");
    setNotice(null);
    const added: AudioClip[] = [];
    const skipped: string[] = [];
    for (const item of items) {
      try {
        if (item.bytes.byteLength > MAX_FILE_BYTES) {
          throw new Error("over 200 MB");
        }
        if (isAudioProject(item.bytes)) {
          const project = readProject(item.bytes, item.name);
          const ids = new Map<string, string>();
          for (const source of project.sources) {
            const fresh = { ...source, id: newId() };
            sourcesRef.current.set(fresh.id, await loadSource(fresh));
            ids.set(source.id, fresh.id);
          }
          for (const clip of project.clips) {
            const sourceId = ids.get(clip.sourceId)!;
            const { buffer } = sourcesRef.current.get(sourceId)!;
            added.push(
              conform({ ...clip, id: newId(), sourceId }, buffer.duration),
            );
          }
        } else {
          const source: AudioSource = {
            id: newId(),
            name: stripExtension(item.name),
            format: sniffAudioFormat(item.bytes),
            sampleRate: null,
            duration: null,
            bytes: item.bytes,
          };
          const loaded = await loadSource(source);
          sourcesRef.current.set(source.id, loaded);
          added.push(conform(clipOf(loaded.source), loaded.buffer.duration));
        }
      } catch {
        skipped.push(item.name);
      }
    }
    bumpSources();
    if (added.length) {
      const list = clipsRef.current;
      const at = selectedIndex >= 0 ? selectedIndex + 1 : list.length;
      commit([...list.slice(0, at), ...added, ...list.slice(at)]);
      setSelectedId(added[added.length - 1].id);
    }
    setBusy(null);
    if (skipped.length) {
      setNotice({
        tone: "error",
        text: `Not added (not audio, unreadable or too big): ${skipped.join(", ")}`,
      });
    } else if (added.length) {
      setNotice({
        tone: "info",
        text:
          added.length === 1 ? "Added 1 clip." : `Added ${added.length} clips.`,
      });
    }
  };

  const addRecording = async (blob: Blob) => {
    setRecording(false);
    const taken = clipsRef.current
      .map((c) => /^Recording (\d+)$/.exec(c.name)?.[1])
      .filter(Boolean)
      .map(Number);
    const label = `Recording ${Math.max(0, ...taken) + 1}`;
    await addFiles([{ name: label, bytes: await blob.arrayBuffer() }]);
  };

  const dropzone = useDropzone({
    accept: ACCEPT,
    noClick: true,
    noKeyboard: true,
    multiple: true,
    disabled: phase !== "ready" || isBusy,
    onDrop: (files) =>
      void Promise.all(
        files.map(async (f) => ({
          name: f.name,
          bytes: await f.arrayBuffer(),
        })),
      ).then(addFiles),
    onDropRejected: (rejections) =>
      setNotice({
        tone: "error",
        text: `Not added: ${rejections.map((r) => r.file.name).join(", ")}`,
      }),
  });

  /** Other `.audio` files in the workspace, by path. */
  const workspaceAudio = React.useMemo(
    () =>
      Object.values(nodes)
        .filter(
          (n) => n.type === "file" && n.id !== id && kindOf(n.name) === "audio",
        )
        .map((n) => ({
          id: n.id,
          name: n.name,
          path: getPath(nodes, n.id).join("/"),
        }))
        .sort((a, b) => a.path.localeCompare(b.path)),
    [nodes, id],
  );

  const addFromWorkspace = async (nodeId: string, nodeName: string) => {
    const bytes = await storage.getContent(nodeId);
    if (!(bytes instanceof ArrayBuffer) || !bytes.byteLength) {
      setNotice({ tone: "error", text: `${nodeName} is empty.` });
      return;
    }
    await addFiles([{ name: nodeName, bytes }]);
  };

  /* ── Transcript ───────────────────────────────────────────────────── */

  /** Stores an edit of the transcript (autosaved; not an undo step). */
  const setTranscript = (next: AudioTranscript) => {
    transcriptRef.current = next;
    setTranscriptState(next);
    changed();
  };

  /**
   * Makes `next` the transcript and writes the file now, not after the
   * autosave pause: a transcription is too costly to lose. Still written
   * when the file was closed meanwhile.
   */
  const commitTranscript = (next: AudioTranscript | undefined) => {
    transcriptRef.current = next;
    if (mountedRef.current) {
      setTranscriptState(next);
      dirty.current = true;
      void save();
    } else {
      void dispatch(saveContent(id, writeProject(projectNow()))).catch(
        () => undefined,
      );
    }
  };

  /** Whether AI can correct `from`: a key, and words that were heard. */
  const willCorrect = (from: AudioTranscript) =>
    !!aiKeyRef.current && !!from.heard?.trim();

  /**
   * Has AI correct Whisper's words (`from.heard`) with the transcript-fix
   * prompt, streaming into the panel, and opens the result in the editor.
   * On failure the words stay as heard and a notice says why.
   */
  const correct = async (from: AudioTranscript) => {
    const key = aiKeyRef.current;
    if (!key || !willCorrect(from)) return;
    correctAbort.current?.abort();
    const abort = new AbortController();
    correctAbort.current = abort;
    setTranscriptPhase("correcting");
    setCorrection("");
    setNotice(null);
    try {
      const reply = await runAi({
        key,
        system: await transcriptFixPrompt(),
        turns: `<transcript>\n${from.heard}\n</transcript>`,
        signal: AbortSignal.any([
          abort.signal,
          AbortSignal.timeout(CORRECT_TIMEOUT_MS),
        ]),
        onText: (text) => mountedRef.current && setCorrection(text),
        fresh: true,
      });
      const markdown = cleanCorrection(reply);
      if (!markdown) throw new Error("the AI sent back no text");
      commitTranscript({
        ...from,
        markdown,
        fixedBy: key.model || providerInfo(key.provider).defaultModel,
        at: Date.now(),
      });
      if (mountedRef.current) bumpEditor();
    } catch (error) {
      if (!mountedRef.current || abort.signal.aborted) return;
      const timedOut =
        error instanceof DOMException && error.name === "TimeoutError";
      setNotice({
        tone: "error",
        text: `Not corrected by AI (${timedOut ? "it took too long" : errorText(error)}). The transcript shows the words as heard.`,
      });
    } finally {
      if (correctAbort.current === abort) correctAbort.current = null;
      if (mountedRef.current) {
        setTranscriptPhase(null);
        setCorrection("");
      }
    }
  };

  /**
   * Runs Whisper over the clips joined as they play (trims and order
   * included), stores the words, then has AI correct them when the
   * workspace has a key. Replaces what was there.
   */
  const transcribe = async () => {
    const list = clipsRef.current;
    if (transcriptPhase || !list.length) return;
    player.stop();
    setTranscriptPhase("transcribing");
    setNotice(null);
    let heard: AudioTranscript | null = null;
    try {
      const joined = await renderMix(list, buffers);
      const text = await transcribeSpeech(await speechFromBuffer(joined));
      heard = {
        markdown: transcriptToMarkdown(text),
        heard: text,
        clips: clipsSignature(list),
        at: Date.now(),
      };
      commitTranscript(heard);
      if (mountedRef.current) bumpEditor();
    } catch (error) {
      if (mountedRef.current) {
        setNotice({ tone: "error", text: errorText(error) });
      }
    } finally {
      // Straight on to "correcting" when AI will take over, without a flash
      // of the raw words in between.
      if (mountedRef.current && !(heard && willCorrect(heard))) {
        setTranscriptPhase(null);
      }
    }
    if (heard && willCorrect(heard) && mountedRef.current) await correct(heard);
  };

  /** Removes the transcript from the file (a saved note stays). */
  const clearTranscript = () => {
    correctAbort.current?.abort();
    commitTranscript(undefined);
    bumpEditor();
    setNotice({ tone: "info", text: "Transcript cleared." });
  };

  /** The saved note, while it still exists as a file. */
  const noteNode = note ? nodes[note.fileId] : undefined;
  const linkedNote = noteNode?.type === "file" ? noteNode : undefined;

  /**
   * Writes the transcript into a Markdown note next to the file:
   * `<name> transcript.md` the first time, the same note after that.
   */
  const saveTranscriptNote = async () => {
    const markdown = transcriptRef.current?.markdown ?? "";
    if (!markdown.trim()) return;
    setBusy("Saving the transcript…");
    setNotice(null);
    try {
      const text = transcriptNote({
        title: `${baseName} transcript`,
        audio: { name, href: hrefOf(nodes, id) },
        markdown,
        savedAt: Date.now(),
      });
      let saved: FsNode;
      if (linkedNote) {
        // An open editor flushes first, then re-reads the new text; the
        // version history keeps what was there.
        await saveOpenEditors([linkedNote.id]);
        await dispatch(saveContent(linkedNote.id, text));
        dispatch(uiActions.contentReplaced([linkedNote.id]));
        saved = linkedNote;
      } else {
        saved = await dispatch(
          addFileWithContent(`${baseName} transcript.md`, parentId, text, {
            open: false,
          }),
        );
      }
      const ref = { fileId: saved.id, at: Date.now() };
      noteRef.current = ref;
      setNoteState(ref);
      changed();
      setNotice({
        tone: "info",
        text: `${linkedNote ? "Updated" : "Saved"} ${saved.name}.`,
      });
    } catch (error) {
      setNotice({ tone: "error", text: `Not saved: ${errorText(error)}` });
    } finally {
      setBusy(null);
    }
  };

  /* ── Playback ─────────────────────────────────────────────────────── */

  const playingAll = usePlayer(player, (s) => s.playing && s.scope === "all");

  /** Pauses and leaves the cursor where playback stopped. */
  const pause = () => {
    const state = player.pause();
    if (!state.scope) return;
    const clip =
      state.scope === "all"
        ? state.clips[locate(state.clips, state.position)?.index ?? -1]
        : state.clips[0];
    const time = clip ? playheadIn(state, clip.id) : null;
    if (clip && time !== null) setCursor({ clipId: clip.id, time });
  };

  const playAll = () => {
    if (player.getState().playing) {
      pause();
      return;
    }
    const list = clipsRef.current;
    let from = cursorOffset(list, cursor);
    if (from >= totalLength(list) - 0.05) from = 0;
    player.play(list, buffers, from, "all");
  };

  const playClip = (clip: AudioClip) => {
    const state = player.getState();
    if (
      state.playing &&
      state.scope !== "all" &&
      state.scope?.clipId === clip.id
    ) {
      pause();
      return;
    }
    let from =
      cursor?.clipId === clip.id ? Math.max(0, cursor.time - clip.start) : 0;
    if (from >= clipLength(clip) - 0.05) from = 0;
    setSelectedId(clip.id);
    player.play([clip], buffers, from, { clipId: clip.id });
  };

  const moveCursor = (clip: AudioClip, time: number) => {
    setCursor({ clipId: clip.id, time });
    setSelectedId(clip.id);
    const state = player.getState();
    if (!state.playing) return;
    // Clicking a strip while playing jumps there.
    if (state.scope === "all") {
      const list = clipsRef.current;
      const index = list.findIndex((c) => c.id === clip.id);
      player.play(
        list,
        buffers,
        clipOffsets(list)[index] + (time - clip.start),
        "all",
      );
    } else {
      player.play([clip], buffers, time - clip.start, { clipId: clip.id });
    }
  };

  /** Puts the cursor `seconds` into the joined clips (the dock's field). */
  const seekTo = (seconds: number) => {
    const list = clipsRef.current;
    if (!list.length) return;
    const hit = locate(list, seconds);
    const clip = list[hit?.index ?? list.length - 1];
    moveCursor(clip, clip.start + (hit ? hit.local : clipLength(clip)));
  };

  /* ── Export ───────────────────────────────────────────────────────── */

  const exportJoined = async (
    format: AudioFormat,
    target: "download" | "copy",
  ) => {
    player.stop();
    setBusy("Joining the clips…");
    setNotice(null);
    try {
      const chosen = { ...outputRef.current, format };
      if (chosen.format !== outputRef.current.format) setOutput(chosen);
      const joined = await joinClips(
        { ...projectNow(), output: chosen },
        buffers,
      );
      if (!joined) return;
      const info = AUDIO_FORMATS[joined.format];
      if (target === "download") {
        downloadFile(`${baseName}.${info.ext}`, joined.bytes, info.mime);
        setNotice({
          tone: "info",
          text: `Downloaded ${baseName}.${info.ext}.`,
        });
      } else {
        const node = await dispatch(
          addFileWithContent(
            `${baseName}-joined.audio`,
            parentId,
            joined.bytes,
            {
              open: false,
            },
          ),
        );
        setNotice({ tone: "info", text: `Saved ${node.name}.` });
      }
    } catch (error) {
      setNotice({ tone: "error", text: `Export failed: ${errorText(error)}` });
    } finally {
      setBusy(null);
    }
  };

  /* ── Keyboard ─────────────────────────────────────────────────────── */

  const paneFocused = usePaneFocused();
  const keyRef = React.useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyRef.current = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      !paneFocused ||
      phase !== "ready" ||
      recording ||
      draggingRef.current ||
      e.defaultPrevented ||
      target?.closest(
        "input, textarea, select, [contenteditable], [role=dialog], [role=menu], [role=listbox], [role=slider], [role=separator]",
      ) ||
      // Space / Enter on a focused button press (or lift) that button.
      ((e.key === " " || e.key === "Enter") &&
        target?.closest("button, [role=button], [role=switch]"))
    ) {
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const selected = clipsRef.current[selectedIndex];
    const handled = () => e.preventDefault();
    if (mod && key === "z") {
      handled();
      go(e.shiftKey ? 1 : -1);
    } else if (mod && key === "y") {
      handled();
      go(1);
    } else if (isBusy) {
      return;
    } else if (mod && key === "d") {
      if (!selected) return;
      handled();
      duplicateClip(selected.id);
    } else if (mod) {
      return;
    } else if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      if (!selected) return;
      handled();
      moveClip(selected.id, e.key === "ArrowLeft" ? -1 : 1);
    } else if (e.altKey) {
      return;
    } else if (e.key === " ") {
      handled();
      playAll();
    } else if (key === "s") {
      const clipId = selected?.id ?? cursor?.clipId;
      if (!clipId) return;
      handled();
      split(clipId);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (!selected) return;
      handled();
      removeClip(selected.id);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const list = clipsRef.current;
      if (!list.length) return;
      handled();
      const step = e.key === "ArrowLeft" ? -1 : 1;
      const next =
        selectedIndex < 0
          ? step > 0
            ? 0
            : list.length - 1
          : Math.min(list.length - 1, Math.max(0, selectedIndex + step));
      setSelectedId(list[next].id);
    } else if (e.key === "Escape") {
      setSelectedId(null);
    }
  };
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ── Render ───────────────────────────────────────────────────────── */

  if (phase === "error") {
    return (
      <div
        className="audio-pane__message"
        role="alert"
        data-testid="audio-editor-error-message"
      >
        <IconAlertTriangle aria-hidden className="pane-icon" />
        This audio could not be opened: {loadError}
      </div>
    );
  }
  if (phase === "loading") return <PaneSkeleton kind="audio" />;

  const disabled = isBusy || recording;
  /** Adding / joining progress, or the last notice. */
  const status = busy ? (
    <span
      className="audio-pane__notice"
      role="status"
      data-testid="audio-editor-busy-message"
    >
      {busy}
    </span>
  ) : notice ? (
    <span
      className={cn(
        "audio-pane__notice",
        notice.tone === "error" && "audio-pane__notice--error",
      )}
      role={notice.tone === "error" ? "alert" : "status"}
      title={notice.text}
      data-testid="audio-editor-notice-message"
    >
      {notice.tone === "error" ? (
        <IconAlertTriangle aria-hidden className="pane-icon" />
      ) : null}
      {notice.text}
    </span>
  ) : null;
  /** Adds the clips of another `.audio` file; hidden when there is none. */
  const workspaceMenu = (testId: string) =>
    workspaceAudio.length ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled}
            data-testid={testId}
          >
            <IconFolderOpen aria-hidden className="pane-icon" />
            From workspace
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="audio-pane__menu">
          <DropdownMenuLabel>Add the clips of…</DropdownMenuLabel>
          {workspaceAudio.map((file) => (
            <DropdownMenuItem
              key={file.id}
              data-testid={`audio-editor-workspace-${file.id}-item`}
              onSelect={() => void addFromWorkspace(file.id, file.name)}
            >
              {file.path}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;
  const startRecording = () => {
    player.stop();
    setNotice(null);
    setRecording(true);
  };

  return (
    <>
      <FileBarSlot>
        <ButtonGroup aria-label="History">
          <BarIconButton
            label="Undo (⌘Z)"
            testId="audio-editor-undo-button"
            disabled={!canUndo || isBusy}
            onClick={() => go(-1)}
          >
            <IconArrowBackUp />
          </BarIconButton>
          <BarIconButton
            label="Redo (⇧⌘Z)"
            testId="audio-editor-redo-button"
            disabled={!canRedo || isBusy}
            onClick={() => go(1)}
          >
            <IconArrowForwardUp />
          </BarIconButton>
        </ButtonGroup>
        {/* Last in the slot, so it sits beside the file bar's Ask AI. */}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={ui.paneToolbarBtn}
          aria-pressed={panelOpen}
          data-active={panelOpen ? "" : undefined}
          title={
            panelOpen
              ? "Hide the transcript"
              : "Show the transcript: turn the clips' words into text"
          }
          data-testid="audio-editor-transcribe-button"
          onClick={() => setPanelOpen((open) => !open)}
        >
          <IconSubtitles aria-hidden />
          Transcribe
        </Button>
      </FileBarSlot>

      {/* The clips, and the transcript panel on their right when open;
          drag the rule between them to resize the panel. */}
      <div className="audio-shell" {...autosave.guardProps}>
        <ResizableGroup
          orientation="horizontal"
          defaultLayout={splitLayout.defaultLayout}
          onLayoutChanged={splitLayout.onLayoutChanged}
        >
          <ResizablePanel id={CLIPS_PANEL} minSize="320px">
            <div
              {...dropzone.getRootProps({
                className: cn(
                  "audio-pane audio-shell__main",
                  dropzone.isDragActive && "audio-pane--drop",
                ),
                // Keeps the workspace's drop overlay away from sounds dropped here.
                "data-audio-drop-target": "",
                "data-testid": "audio-editor",
              } as React.HTMLAttributes<HTMLDivElement>)}
            >
              <input
                {...dropzone.getInputProps()}
                data-testid="audio-editor-file-input"
              />
              <div className="audio-pane__scroll">
                <div className="audio-pane__body">
                  {clips.length ? (
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragStart={() => {
                        draggingRef.current = true;
                      }}
                      onDragEnd={onDragEnd}
                      onDragCancel={endDrag}
                    >
                      <SortableContext
                        items={clips.map((c) => c.id)}
                        strategy={horizontalListSortingStrategy}
                      >
                        <div
                          className="audio-pane__track"
                          role="group"
                          aria-label="Clips, played left to right"
                          data-testid="audio-editor-track"
                        >
                          {clips.map((clip, index) => {
                            const loaded = sourcesRef.current.get(
                              clip.sourceId,
                            )!;
                            return (
                              <AudioClipBlock
                                key={clip.id}
                                clip={clip}
                                index={index}
                                duration={loaded.buffer.duration}
                                peaks={loaded.peaks}
                                cursor={
                                  cursor?.clipId === clip.id
                                    ? cursor.time
                                    : null
                                }
                                selected={clip.id === selectedId}
                                isDark={isDark}
                                disabled={disabled}
                                player={player}
                                onPick={(time) => moveCursor(clip, time)}
                              />
                            );
                          })}
                        </div>
                      </SortableContext>
                    </DndContext>
                  ) : recording ? (
                    <p
                      className="audio-pane__placeholder"
                      data-testid="audio-editor-recording-message"
                    >
                      Press Start below to record. When you stop, the take is
                      added here as a clip.
                    </p>
                  ) : (
                    <EmptyState
                      art={<AudioArt />}
                      title="Record or add audio"
                      testId="audio-editor-empty-message"
                      actions={
                        <>
                          <Button
                            type="button"
                            size="sm"
                            data-testid="audio-editor-empty-record-button"
                            disabled={disabled}
                            onClick={startRecording}
                          >
                            <IconMicrophone aria-hidden className="pane-icon" />
                            Record
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            data-testid="audio-editor-empty-add-button"
                            disabled={disabled}
                            onClick={dropzone.open}
                          >
                            <IconPlus aria-hidden className="pane-icon" />
                            Add audio files
                          </Button>
                          {workspaceMenu(
                            "audio-editor-empty-workspace-trigger",
                          )}
                        </>
                      }
                      body={
                        status ? (
                          <div className="audio-pane__empty-status">
                            {status}
                          </div>
                        ) : null
                      }
                      tips={[
                        {
                          keys: "Drag",
                          label: "a clip sideways to reorder it",
                        },
                        {
                          keys: "S",
                          label: "splits a clip where you clicked it",
                        },
                        { keys: "Space", label: "plays everything, joined" },
                      ]}
                    >
                      Each recording or file becomes a clip. They play one after
                      another and export as one file. Drop WAV, MP3, FLAC, Ogg,
                      WebM, M4A or AIFF files here.
                    </EmptyState>
                  )}
                </div>
              </div>

              {/* Stays at the bottom: the recorder while recording; otherwise the
            selected clip's tools, then the dock. Not shown until there is a
            clip (the empty state has its own buttons). */}
              {recording ? (
                <div className="audio-pane__controls">
                  <React.Suspense
                    fallback={
                      <p
                        className="audio-pane__hint"
                        data-testid="audio-editor-recorder-loading-message"
                      >
                        Opening the recorder…
                      </p>
                    }
                  >
                    <AudioRecorder
                      title="Record a new clip"
                      onDone={(blob) => void addRecording(blob)}
                      onCancel={() => setRecording(false)}
                    />
                  </React.Suspense>
                </div>
              ) : clips.length ? (
                <div className="audio-pane__controls">
                  {selectedClip ? (
                    <AudioClipPanel
                      key={selectedClip.id}
                      clip={selectedClip}
                      index={selectedIndex}
                      count={clips.length}
                      duration={
                        sourcesRef.current.get(selectedClip.sourceId)!.buffer
                          .duration
                      }
                      peaks={
                        sourcesRef.current.get(selectedClip.sourceId)!.peaks
                      }
                      cursor={
                        cursor?.clipId === selectedClip.id ? cursor.time : null
                      }
                      isDark={isDark}
                      disabled={disabled}
                      player={player}
                      onChange={replaceClip}
                      onCursor={(time) => moveCursor(selectedClip, time)}
                      onPlay={() => playClip(selectedClip)}
                      onSplit={() => split(selectedClip.id)}
                      onDuplicate={() => duplicateClip(selectedClip.id)}
                      onMove={(delta) => moveClip(selectedClip.id, delta)}
                      onDelete={() => removeClip(selectedClip.id)}
                    />
                  ) : (
                    <p
                      className="audio-pane__hint"
                      data-testid="audio-editor-select-message"
                    >
                      Click a clip to trim it, split it or set its volume. Drag
                      clips to change the order.
                    </p>
                  )}
                  <div
                    className="audio-pane__dock"
                    role="toolbar"
                    aria-label="Playback and adding"
                  >
                    <div className="audio-pane__dock-group">
                      <Button
                        type="button"
                        size="sm"
                        variant={playingAll ? "default" : "outline"}
                        disabled={!clips.length || disabled}
                        data-testid="audio-editor-play-button"
                        onClick={playAll}
                      >
                        {playingAll ? (
                          <IconPlayerPauseFilled
                            aria-hidden
                            className="pane-icon"
                          />
                        ) : (
                          <IconPlayerPlayFilled
                            aria-hidden
                            className="pane-icon"
                          />
                        )}
                        {playingAll ? "Pause" : "Play all"}
                      </Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Stop"
                        disabled={!clips.length}
                        data-testid="audio-editor-stop-button"
                        onClick={() => player.stop()}
                      >
                        <IconPlayerStopFilled aria-hidden />
                      </Button>
                      <DockPosition
                        player={player}
                        clips={clips}
                        cursorAt={cursorOffset(clips, cursor)}
                        total={total}
                        disabled={disabled}
                        onSeek={seekTo}
                      />
                    </div>

                    <span className="audio-pane__spacer" />
                    {status}

                    <div className="audio-pane__dock-group">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={disabled}
                        data-testid="audio-editor-record-button"
                        onClick={startRecording}
                      >
                        <IconMicrophone aria-hidden className="pane-icon" />
                        Record
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={disabled}
                        data-testid="audio-editor-add-button"
                        title="Add audio files (or drop them on the list)"
                        onClick={dropzone.open}
                      >
                        <IconPlus aria-hidden className="pane-icon" />
                        Add files
                      </Button>
                      {workspaceMenu("audio-editor-workspace-trigger")}
                      <AudioExportMenu
                        formats={formats}
                        output={output}
                        disabled={!clips.length || disabled || !formats.length}
                        onOutputChange={setOutput}
                        onDownload={(format) =>
                          void exportJoined(format, "download")
                        }
                        onSaveCopy={(format) =>
                          void exportJoined(format, "copy")
                        }
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </ResizablePanel>
          {panelOpen ? (
            <>
              <ResizableHandle aria-label="Resize the transcript panel" />
              <ResizablePanel
                id={TRANSCRIPT_PANEL}
                defaultSize="384px"
                minSize="280px"
                maxSize="70%"
                groupResizeBehavior="preserve-pixel-size"
              >
                <AudioTranscriptPanel
                  markdown={transcript?.markdown}
                  editorKey={editorKey}
                  phase={transcriptPhase}
                  correction={correction}
                  fixedBy={transcript?.fixedBy}
                  canCorrect={!!aiKey && !!transcript?.heard?.trim()}
                  hasAiKey={!!aiKey}
                  stale={
                    !!transcript && transcript.clips !== clipsSignature(clips)
                  }
                  canTranscribe={clips.length > 0}
                  disabled={disabled}
                  noteName={linkedNote?.name}
                  isDark={isDark}
                  onTranscribe={() => void transcribe()}
                  onChange={(markdown) =>
                    transcriptRef.current &&
                    setTranscript({ ...transcriptRef.current, markdown })
                  }
                  onCorrect={() =>
                    transcriptRef.current && void correct(transcriptRef.current)
                  }
                  onClear={clearTranscript}
                  onSave={() => void saveTranscriptNote()}
                  onOpenNote={() =>
                    linkedNote && dispatch(openFile(linkedNote.id))
                  }
                  onClose={() => setPanelOpen(false)}
                />
              </ResizablePanel>
            </>
          ) : null}
        </ResizableGroup>
      </div>
    </>
  );
}

/**
 * `[0:12.3] / 1:09.0 · 3 clips`: where you are in the joined clips — the
 * playhead while playing, else the cursor — as a field. Typing a time
 * (`1:05.2` or `65.2`) and pressing Enter puts the cursor there (and jumps
 * playback there); Esc leaves it as it was.
 */
function DockPosition({
  player,
  clips,
  cursorAt,
  total,
  disabled,
  onSeek,
}: {
  player: ClipPlayer;
  clips: readonly AudioClip[];
  /** The cursor, in seconds into the joined clips. */
  cursorAt: number;
  total: number;
  disabled: boolean;
  onSeek: (seconds: number) => void;
}) {
  const offsets = React.useMemo(() => clipOffsets(clips), [clips]);
  const playing = usePlayer(player, (s) => {
    const { scope } = s;
    if (!s.playing || !scope) return null;
    let at = s.position;
    if (scope !== "all") {
      // One clip playing on its own: its offset in the joined clips.
      const index = clips.findIndex((c) => c.id === scope.clipId);
      if (index < 0) return null;
      at += offsets[index];
    }
    return Math.floor(at * 10) / 10;
  });
  const shown = formatTime(playing ?? cursorAt, 1);

  // While the field has focus it holds what is typed, not the live time.
  const [draft, setDraft] = React.useState<string | null>(null);
  const focusText = React.useRef("");
  const cancelled = React.useRef(false);
  const commit = () => {
    const text = draft;
    setDraft(null);
    if (cancelled.current || text === null || text === focusText.current) {
      cancelled.current = false;
      return;
    }
    const seconds = parseTime(text);
    if (seconds !== null) onSeek(Math.min(total, Math.max(0, seconds)));
  };

  const count = clips.length;
  return (
    <>
      {/* A plain input: the kit's Input brings a full-width wrapper and a
          clear button, which don't suit a field inside the dock. */}
      <input
        type="text"
        inputMode="decimal"
        className="audio-pane__position"
        aria-label="Position in the joined clips"
        title="Type a time and press Enter to move the cursor there"
        disabled={disabled}
        data-testid="audio-editor-position-input"
        value={draft ?? shown}
        onFocus={(e) => {
          focusText.current = shown;
          setDraft(shown);
          e.currentTarget.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") {
            cancelled.current = true;
            e.currentTarget.blur();
          }
        }}
      />
      <span
        className="audio-pane__clock"
        data-testid="audio-editor-clock-message"
      >
        / {formatTime(total, 1)}
        {" · "}
        {count === 1 ? "1 clip" : `${count} clips`}
      </span>
    </>
  );
}

export type AudioEditorProps = {
  /** The `.audio` file's node id. */
  id: string;
  /** The file's name, for exports and a plain sound's clip name. */
  name: string;
  /** The file's bytes as stored: a clip list, a plain sound, or empty. */
  content: PaneProps["content"];
  /** Theme flag: the strips redraw in the new accent. */
  isDark: boolean;
  /** From the pane host: installs ⌘S / Save. */
  registerSave: PaneProps["registerSave"];
};
