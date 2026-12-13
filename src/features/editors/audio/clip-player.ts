import * as React from "react";

import { scheduleClip } from "@/lib/audio-mix";
import { type AudioClip, clipLength, locate } from "@/lib/audio-project";

/** What is playing: every clip in order, or one clip on its own. */
export type PlayScope = "all" | { clipId: string };

export type PlayerState = {
  playing: boolean;
  scope: PlayScope | null;
  /** The clips being played, as they were when playback started. */
  clips: readonly AudioClip[];
  /** Seconds into the scope (the joined clips, or the one clip). */
  position: number;
};

const IDLE: PlayerState = {
  playing: false,
  scope: null,
  clips: [],
  position: 0,
};

/**
 * Live playback of an `.audio` clip list through one `AudioContext`. Every
 * clip is scheduled up front with {@link scheduleClip} (the same envelope
 * the export renders), so playback is gapless and needs no work per frame
 * beyond reporting the position. A tiny external store: components read it
 * with {@link usePlayer}, so only what shows the playhead re-renders.
 */
export class ClipPlayer {
  private ctx: AudioContext | null = null;
  private nodes: AudioBufferSourceNode[] = [];
  private listeners = new Set<() => void>();
  private frame = 0;
  /** Context time the scope's position 0 lines up with. */
  private origin = 0;
  private length = 0;
  private state: PlayerState = IDLE;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = () => this.state;

  private set(next: PlayerState) {
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  /**
   * Plays `clips` from `from` seconds into them; `scope` says whether they
   * are the whole list or one clip. Sounds without a buffer are skipped.
   */
  play(
    clips: readonly AudioClip[],
    buffers: ReadonlyMap<string, AudioBuffer>,
    from: number,
    scope: PlayScope,
  ) {
    this.halt();
    const ctx = (this.ctx ??= new AudioContext());
    void ctx.resume();
    const when = ctx.currentTime + 0.04;
    let at = 0;
    for (const clip of clips) {
      const length = clipLength(clip);
      const buffer = buffers.get(clip.sourceId);
      if (buffer && at + length > from) {
        const local = Math.max(0, from - at);
        this.nodes.push(
          scheduleClip(
            ctx,
            ctx.destination,
            buffer,
            clip,
            when + Math.max(0, at - from),
            local,
          ),
        );
      }
      at += length;
    }
    this.length = at;
    this.origin = when - from;
    this.set({ playing: true, scope, clips, position: from });
    const tick = () => {
      const position = Math.max(from, ctx.currentTime - this.origin);
      if (position >= this.length) {
        this.halt();
        this.set(IDLE);
        return;
      }
      this.set({ ...this.state, position });
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  /** Stops, keeping the scope and position (so play resumes there). */
  pause() {
    if (!this.state.playing) return this.state;
    const position = this.ctx
      ? Math.min(this.length, this.ctx.currentTime - this.origin)
      : this.state.position;
    this.halt();
    this.set({ ...this.state, playing: false, position });
    return this.state;
  }

  /** Stops and forgets where it was. */
  stop() {
    this.halt();
    if (this.state !== IDLE) this.set(IDLE);
  }

  private halt() {
    cancelAnimationFrame(this.frame);
    for (const node of this.nodes) {
      try {
        node.stop();
      } catch {
        // Never started (scheduled in the future) — nothing to stop.
      }
      node.disconnect();
    }
    this.nodes = [];
  }

  dispose() {
    this.halt();
    this.listeners.clear();
    void this.ctx?.close();
    this.ctx = null;
  }
}

/** A value derived from the player's state; re-renders only when it changes. */
export function usePlayer<T>(
  player: ClipPlayer,
  select: (state: PlayerState) => T,
): T {
  return React.useSyncExternalStore(player.subscribe, () =>
    select(player.getState()),
  );
}

/**
 * Where the playhead is inside `clipId`'s sound (seconds), or null when
 * that clip isn't playing or paused.
 */
export function playheadIn(state: PlayerState, clipId: string) {
  const { scope, clips, position } = state;
  if (!scope) return null;
  if (scope !== "all") {
    if (scope.clipId !== clipId) return null;
    const clip = clips[0];
    return clip ? clip.start + position : null;
  }
  const hit = locate(clips, position);
  if (!hit || clips[hit.index].id !== clipId) return null;
  return clips[hit.index].start + hit.local;
}
