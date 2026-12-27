import type * as React from "react";

import {
  Bone,
  Field,
  Line,
  type Shape,
  Split,
  times,
} from "@/features/editors/skeletons/parts";

/** A settings group: a heading bone over its rows. */
function Group({
  block,
  w,
  children,
}: {
  block: string;
  w: number;
  children: React.ReactNode;
}) {
  return (
    <div className={`${block}__section`}>
      <Bone className={`${block}__heading`} w={`${w}%`} />
      {children}
    </div>
  );
}

/** A labelled control: a small label line over its field. */
function Labelled({
  block,
  w = 30,
  children,
}: {
  block: string;
  w?: number;
  children?: React.ReactNode;
}) {
  return (
    <div className={`${block}__field`}>
      <Line w={`${w}%`} size="small" />
      {children ?? <Field />}
    </div>
  );
}

/** Colour tones for swatches and chips, from warm to cool. */
const TONES = ["rose", "amber", "olive", "teal", "indigo", "slate"] as const;

/* ── QR ──────────────────────────────────────────────────────────────── */

const QR_FINDERS = ["top-left", "top-right", "bottom-left"] as const;
/** The modules around the finders of a 10 × 10 code, on or off. */
const QR_MODULES = times(73, (i) => (i * 7 + (i >> 2) * 3) % 9 < 4);

/**
 * QR code: the code on its stage (three finder squares and a scatter of
 * modules), then the settings: content, dots, corners, background, logo,
 * output.
 */
export const QrShape: Shape = () => (
  <Split size="20rem">
    <div className="qr-skeleton__stage-area">
      <div className="qr-skeleton__stage">
        <div className="qr-skeleton__code">
          {QR_FINDERS.map((corner) => (
            <div
              key={corner}
              className={`qr-skeleton__finder qr-skeleton__finder--${corner}`}
            >
              <span className="qr-skeleton__ring" />
              <Bone className="qr-skeleton__eye" />
            </div>
          ))}
          {QR_MODULES.map((on, i) => (
            <span key={i} className={on ? "qr-skeleton__module" : undefined} />
          ))}
        </div>
      </div>
      <Line w={190} size="small" />
    </div>
    <div className="qr-skeleton__side">
      <Group block="qr-skeleton" w={22}>
        <div className="qr-skeleton__toggles">
          <Bone
            className="qr-skeleton__toggle qr-skeleton__toggle--selected"
            w={56}
          />
          <Bone className="qr-skeleton__toggle" w={64} />
          <Bone className="qr-skeleton__toggle" w={48} />
          <Bone className="qr-skeleton__toggle" w={72} />
        </div>
        <Labelled block="qr-skeleton" w={28}>
          <Bone className="qr-skeleton__text" />
        </Labelled>
      </Group>
      <Group block="qr-skeleton" w={14}>
        <div className="qr-skeleton__pair">
          <Labelled block="qr-skeleton" w={40} />
          <Labelled block="qr-skeleton" w={36}>
            <div className="qr-skeleton__row">
              <Bone className="qr-skeleton__chip" />
              <Field />
            </div>
          </Labelled>
        </div>
        <Labelled block="qr-skeleton" w={32}>
          <div className="qr-skeleton__row">
            <Bone className="qr-skeleton__chip" />
            <Field />
          </div>
        </Labelled>
        <div className="qr-skeleton__check">
          <Bone className="qr-skeleton__box" />
          <Line w="46%" />
        </div>
      </Group>
      <Group block="qr-skeleton" w={30}>
        <div className="qr-skeleton__pair">
          <Labelled block="qr-skeleton" w={40} />
          <Labelled block="qr-skeleton" w={36} />
        </div>
      </Group>
      <Group block="qr-skeleton" w={26}>
        <Labelled block="qr-skeleton" w={30}>
          <div className="qr-skeleton__row">
            <Bone className="qr-skeleton__chip" />
            <Field />
          </div>
        </Labelled>
        <div className="qr-skeleton__range">
          <Bone className="qr-skeleton__track" />
          <Bone className="qr-skeleton__value" />
        </div>
      </Group>
      <Group block="qr-skeleton" w={20}>
        <div className="qr-skeleton__row">
          <Bone className="qr-skeleton__logo" />
          <Field />
        </div>
        <div className="qr-skeleton__range">
          <Bone className="qr-skeleton__track" />
          <Bone className="qr-skeleton__value" />
        </div>
      </Group>
      <Group block="qr-skeleton" w={18}>
        <div className="qr-skeleton__range">
          <Bone className="qr-skeleton__track" />
          <Bone className="qr-skeleton__value" />
        </div>
        <div className="qr-skeleton__range">
          <Bone className="qr-skeleton__track" />
          <Bone className="qr-skeleton__value" />
        </div>
        <Labelled block="qr-skeleton" w={36} />
      </Group>
    </div>
  </Split>
);

/* ── Colour ──────────────────────────────────────────────────────────── */

/** Palette of the scan: each swatch's share of the strip, and its tone. */
const COLOR_STRIP = [
  { tone: "rose", share: 22 },
  { tone: "amber", share: 14 },
  { tone: "olive", share: 18 },
  { tone: "teal", share: 12 },
  { tone: "indigo", share: 16 },
  { tone: "slate", share: 18 },
] as const;

/**
 * Colour palette editor: the scanned picture, its palette strip of big
 * colour swatches with their hex labels, then the settings column (image,
 * scan, and the editable list of colours).
 */
export const ColorShape: Shape = () => (
  <Split size="20rem">
    <div className="color-skeleton__stage-area">
      <div className="color-skeleton__figure">
        <Bone className="color-skeleton__picture" />
      </div>
      <div className="color-skeleton__strip">
        {COLOR_STRIP.map((s) => (
          <div
            key={s.tone}
            className={`color-skeleton__swatch tone-skeleton tone-skeleton--${s.tone}`}
            style={{ flexGrow: s.share }}
          >
            <span className="color-skeleton__tag" />
          </div>
        ))}
      </div>
    </div>
    <div className="color-skeleton__side">
      <Group block="color-skeleton" w={18}>
        <div className="color-skeleton__row">
          <Field />
          <Bone className="color-skeleton__button" />
        </div>
      </Group>
      <Group block="color-skeleton" w={14}>
        <Labelled block="color-skeleton" w={34} />
        <Labelled block="color-skeleton" w={28} />
        <div className="color-skeleton__check">
          <Bone className="color-skeleton__box" />
          <Line w="50%" />
        </div>
        <Line w="88%" size="small" />
      </Group>
      <Group block="color-skeleton" w={30}>
        {TONES.map((tone, i) => (
          <Labelled
            key={tone}
            block="color-skeleton"
            w={[30, 26, 34, 28, 32, 24][i]}
          >
            <div className="color-skeleton__row">
              <span
                className={`color-skeleton__chip tone-skeleton tone-skeleton--${tone}`}
              />
              <Field />
              <Bone className="color-skeleton__button" />
            </div>
          </Labelled>
        ))}
        <Field />
      </Group>
    </div>
  </Split>
);

/* ── Theme ───────────────────────────────────────────────────────────── */

/** Token groups as the editor lists them, and how many rows each has. */
const THEME_GROUPS = [
  { w: 22, rows: 5 },
  { w: 16, rows: 3 },
  { w: 18, rows: 3 },
  { w: 14, rows: 3 },
  { w: 20, rows: 2 },
  { w: 16, rows: 3 },
] as const;

/**
 * Theme editor: a miniature app window (sidebar, tabs, code, a card with
 * buttons, status bar) with the contrast ratios under it, then the settings
 * column: name and mode, the palette, and the token rows (swatch, name,
 * value) in groups.
 */
export const ThemeShape: Shape = () => (
  <Split size="22rem">
    <div className="theme-skeleton__stage-area">
      <div className="theme-skeleton__preview">
        <div className="theme-skeleton__sidebar">
          <Line w="56%" size="small" />
          <div className="theme-skeleton__item">
            <Line w="70%" />
          </div>
          <div className="theme-skeleton__item theme-skeleton__item--selected">
            <Line w="62%" />
          </div>
          <div className="theme-skeleton__item theme-skeleton__item--hover">
            <Line w="66%" />
          </div>
          <div className="theme-skeleton__item">
            <Line w="58%" />
          </div>
        </div>
        <div className="theme-skeleton__main">
          <div className="theme-skeleton__tabs">
            <div className="theme-skeleton__tab theme-skeleton__tab--active">
              <Line w={48} />
            </div>
            <div className="theme-skeleton__tab">
              <Line w={40} />
            </div>
          </div>
          <div className="theme-skeleton__body">
            <div className="theme-skeleton__code">
              <div className="theme-skeleton__gutter">
                <Line w={8} size="small" />
                <Line w={8} size="small" />
                <Line w={8} size="small" />
                <Line w={8} size="small" />
              </div>
              <div className="theme-skeleton__lines">
                <Line w="72%" />
                <Line w="48%" />
                <Line w="60%" />
                <Line w="34%" />
              </div>
            </div>
            <div className="theme-skeleton__card">
              <Line w="60%" size="title" />
              <Line w="92%" />
              <Line w="74%" />
              <Bone className="theme-skeleton__input" />
              <div className="theme-skeleton__actions">
                <div className="theme-skeleton__button theme-skeleton__button--solid" />
                <Bone className="theme-skeleton__button" />
              </div>
            </div>
          </div>
          <div className="theme-skeleton__status">
            <span className="theme-skeleton__dot theme-skeleton__dot--success" />
            <Line w={40} size="small" />
            <span className="theme-skeleton__dot theme-skeleton__dot--warn" />
            <span className="theme-skeleton__dot theme-skeleton__dot--error" />
          </div>
        </div>
      </div>
      <div className="theme-skeleton__contrast">
        {[64, 56, 60].map((w, i) => (
          <div key={i} className="theme-skeleton__ratio">
            <Line w={w} size="small" />
            <Line w={28} size="small" />
          </div>
        ))}
      </div>
    </div>
    <div className="theme-skeleton__side">
      <Group block="theme-skeleton" w={14}>
        <Labelled block="theme-skeleton" w={20} />
        <div className="theme-skeleton__toggles">
          <Bone className="theme-skeleton__toggle" />
          <Bone className="theme-skeleton__toggle" />
        </div>
      </Group>
      <Group block="theme-skeleton" w={16}>
        <Labelled block="theme-skeleton" w={44} />
        <Bone className="theme-skeleton__palette" />
        <div className="theme-skeleton__row">
          <Field />
          <Bone className="theme-skeleton__icon" />
        </div>
      </Group>
      {THEME_GROUPS.map((group, g) => (
        <Group key={g} block="theme-skeleton" w={group.w}>
          {times(group.rows, (i) => (
            <div key={i} className="theme-skeleton__token">
              <Bone className="theme-skeleton__swatch" />
              <Line w={[52, 64, 44, 58][i % 4]} />
              <Line w={36} size="small" />
            </div>
          ))}
        </Group>
      ))}
    </div>
  </Split>
);

/* ── Image ───────────────────────────────────────────────────────────── */

const IMAGE_CHIPS = [36, 44, 52, 40, 48] as const;

/**
 * Image editor: the picture on a checkerboard canvas with a mountain-and-sun
 * hint, a status bar, then the tools column: the Edit / Adjust / Export tabs
 * and the Edit tab (crop ratios, transform tools, resize, history).
 */
export const ImageShape: Shape = () => (
  <Split size="19rem" stacked="50%">
    <div className="image-skeleton__viewer">
      <div className="image-skeleton__stage">
        <div className="image-skeleton__canvas">
          <div className="image-skeleton__frame">
            <div className="image-skeleton__picture">
              <span className="image-skeleton__sun" />
              <span className="image-skeleton__hill image-skeleton__hill--far" />
              <span className="image-skeleton__hill image-skeleton__hill--near" />
            </div>
          </div>
        </div>
      </div>
      <div className="image-skeleton__status">
        <Line w={96} size="small" />
        <Bone className="image-skeleton__swatch" />
        <Line w={64} size="small" />
        <span className="image-skeleton__spacer" />
        <Line w={48} size="small" />
      </div>
    </div>
    <div className="image-skeleton__side">
      <div className="image-skeleton__tabs">
        <div className="image-skeleton__tab image-skeleton__tab--active">
          <Line w={28} />
        </div>
        <div className="image-skeleton__tab">
          <Line w={44} />
        </div>
        <div className="image-skeleton__tab">
          <Line w={40} />
        </div>
      </div>
      <div className="image-skeleton__panel">
        <Group block="image-skeleton" w={18}>
          <div className="image-skeleton__chips">
            {IMAGE_CHIPS.map((w, i) => (
              <Bone
                key={i}
                className={
                  i === 0
                    ? "image-skeleton__chip image-skeleton__chip--selected"
                    : "image-skeleton__chip"
                }
                w={w}
              />
            ))}
          </div>
          <Field />
        </Group>
        <Group block="image-skeleton" w={22}>
          <div className="image-skeleton__grid">
            <Bone className="image-skeleton__tool" />
            <Bone className="image-skeleton__tool" />
            <Bone className="image-skeleton__tool" />
            <Bone className="image-skeleton__tool" />
            <Bone className="image-skeleton__tool" />
          </div>
        </Group>
        <Group block="image-skeleton" w={16}>
          <div className="image-skeleton__grid">
            <Labelled block="image-skeleton" w={36} />
            <Labelled block="image-skeleton" w={36} />
          </div>
          <div className="image-skeleton__check">
            <Bone className="image-skeleton__switch" />
            <Line w="46%" />
          </div>
          <div className="image-skeleton__grid">
            <Field />
            <Field />
          </div>
        </Group>
        <Group block="image-skeleton" w={20}>
          <div className="image-skeleton__grid">
            <Field />
            <Field />
          </div>
        </Group>
      </div>
    </div>
  </Split>
);

/* ── Audio ───────────────────────────────────────────────────────────── */

/** Clips on the track: a longer clip is wider and has more waveform bars. */
const AUDIO_CLIPS = [
  { bars: 24, name: 34 },
  { bars: 40, name: 24 },
  { bars: 14, name: 40 },
] as const;

/** Waveform bar height: a slow swell of loudness with some jitter on it. */
const wave = (clip: number, bar: number) =>
  `${Math.round(
    18 +
      46 * Math.abs(Math.sin(bar / 4.5 + clip * 2)) +
      ((bar * 37 + clip * 11) % 28),
  )}%`;

/**
 * Audio: the clips side by side on their track as waveforms, then the dock
 * with playback on the left and recording, adding and export on the right.
 */
export const AudioShape: Shape = () => (
  <div className="audio-skeleton">
    <div className="audio-skeleton__scroll">
      <div className="audio-skeleton__track">
        {AUDIO_CLIPS.map((clip, c) => (
          <div
            key={c}
            className="audio-skeleton__clip"
            style={{ flexGrow: clip.bars }}
          >
            <div className="audio-skeleton__clip-head">
              <Bone className="audio-skeleton__index" />
              <Line w={`${clip.name}%`} size="small" />
              <span className="audio-skeleton__spacer" />
              <Line w={26} size="small" />
            </div>
            <div className="audio-skeleton__wave">
              {times(clip.bars, (b) => (
                <Bone key={b} className="audio-skeleton__bar" h={wave(c, b)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
    <div className="audio-skeleton__dock">
      <Bone className="audio-skeleton__button" />
      <Bone className="audio-skeleton__button" />
      <Bone className="audio-skeleton__position" />
      <Line w={84} size="small" />
      <span className="audio-skeleton__spacer" />
      <Bone className="audio-skeleton__button" />
      <Bone className="audio-skeleton__button" />
      <Bone className="audio-skeleton__export" />
    </div>
  </div>
);
