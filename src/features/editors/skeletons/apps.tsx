import type { CSSProperties } from "react";

import {
  Bone,
  type Shape,
  Split,
  times,
} from "@/features/editors/skeletons/parts";

/** Widths per file type row: name, summary, extensions. */
const APP_ROWS = [
  [96, 150, 120],
  [120, 84, 140],
  [88, 110, 70],
  [132, 96, 104],
  [76, 128, 92],
  [104, 88, 118],
  [140, 72, 96],
  [84, 120, 108],
  [100, 136, 80],
];
const LIB_WIDTHS = [72, 96, 84];

/** app.info: a heading, then a row per file type with libraries and switch. */
export const AppInfoShape: Shape = () => (
  <div className="app-info-skeleton">
    <div className="app-info-skeleton__inner">
      <header className="app-info-skeleton__header">
        <Bone className="app-info-skeleton__title" w={210} />
        <Bone className="app-info-skeleton__line" w="100%" />
        <Bone className="app-info-skeleton__line" w="92%" />
        <Bone className="app-info-skeleton__line" w="58%" />
        <Bone className="app-info-skeleton__count" w={170} />
      </header>
      <div className="app-info-skeleton__list">
        {times(13, (i) => (
          <div key={i} className="app-info-skeleton__row">
            <Bone className="app-info-skeleton__icon" />
            <div className="app-info-skeleton__text">
              <Bone
                className="app-info-skeleton__name"
                w={APP_ROWS[i % APP_ROWS.length][0]}
              />
              <Bone
                className="app-info-skeleton__summary"
                w={APP_ROWS[i % APP_ROWS.length][1]}
              />
              <Bone
                className="app-info-skeleton__names"
                w={APP_ROWS[i % APP_ROWS.length][2]}
              />
            </div>
            <div className="app-info-skeleton__libs">
              {(i % 3 === 2 ? [LIB_WIDTHS[0]] : LIB_WIDTHS.slice(0, 2)).map(
                (w, j) => (
                  <Bone key={j} className="app-info-skeleton__lib" w={w} />
                ),
              )}
            </div>
            <div className="app-info-skeleton__switch">
              {i % 4 === 3 ? null : (
                <Bone className="app-info-skeleton__toggle" />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  </div>
);

const LOG_FILES = [150, 118, 170];
const LOG_EVENTS = [72, 84, 96, 64];

/** Logger: the log file to write, which files to watch, and what to log. */
export const LoggerShape: Shape = () => (
  <div className="logger-skeleton">
    <div className="logger-skeleton__body">
      <section className="logger-skeleton__section">
        <Bone className="logger-skeleton__label" w={72} />
        <div className="logger-skeleton__files">
          {LOG_FILES.map((w, i) => (
            <div
              key={i}
              className={
                i === 0
                  ? "logger-skeleton__file logger-skeleton__file--picked"
                  : "logger-skeleton__file"
              }
            >
              <Bone className="logger-skeleton__radio" />
              <Bone className="logger-skeleton__icon" />
              <Bone className="logger-skeleton__path" w={w} />
            </div>
          ))}
          <div className="logger-skeleton__add">
            <Bone className="logger-skeleton__add-icon" />
            <Bone className="logger-skeleton__path" w={150} />
          </div>
        </div>
      </section>
      <section className="logger-skeleton__section">
        <Bone className="logger-skeleton__label" w={80} />
        <div className="logger-skeleton__scope">
          <Bone className="logger-skeleton__segment" w={84} />
          <Bone className="logger-skeleton__segment" w={132} />
        </div>
      </section>
      <section className="logger-skeleton__section">
        <Bone className="logger-skeleton__label" w={84} />
        <div className="logger-skeleton__events">
          {LOG_EVENTS.map((w, i) => (
            <div key={i} className="logger-skeleton__event">
              <div className="logger-skeleton__event-text">
                <Bone className="logger-skeleton__event-name" w={w} />
                <Bone
                  className="logger-skeleton__event-hint"
                  w={`${62 + i * 8}%`}
                />
              </div>
              <Bone className="logger-skeleton__toggle" />
            </div>
          ))}
        </div>
      </section>
    </div>
  </div>
);

const LINK_TARGETS = [
  [150, 30],
  [176, 36],
  [132, 30],
];

/** Link: the source file, then the files it generates with their status. */
export const LinkShape: Shape = () => (
  <div className="link-skeleton">
    <div className="link-skeleton__body">
      <section className="link-skeleton__section">
        <Bone className="link-skeleton__label" w={56} />
        <div className="link-skeleton__file link-skeleton__file--source">
          <Bone className="link-skeleton__icon" />
          <Bone className="link-skeleton__path" w="58%" />
          <div className="link-skeleton__end">
            <Bone className="link-skeleton__format" w={34} />
          </div>
        </div>
      </section>
      <Bone className="link-skeleton__arrow" />
      <section className="link-skeleton__section">
        <Bone className="link-skeleton__label" w={124} />
        <div className="link-skeleton__list">
          {LINK_TARGETS.map(([w, tag], i) => (
            <div key={i} className="link-skeleton__file">
              <Bone className="link-skeleton__icon" />
              <Bone className="link-skeleton__path" w={w} />
              <div className="link-skeleton__end">
                <Bone className="link-skeleton__format" w={tag} />
                <Bone className="link-skeleton__status" w={70} />
                <Bone className="link-skeleton__remove" />
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="link-skeleton__hint">
        <Bone className="link-skeleton__hint-icon" />
        <Bone className="link-skeleton__hint-line" w="90%" />
      </div>
    </div>
  </div>
);

const QUEUE = [
  [88, 40],
  [72, 40],
  [104, 56],
  [80, 40],
  [96, 56],
  [70, 40],
];
const PRESETS = [40, 40, 48, 48, 48, 40];

/** Timer: the countdown ring with its controls, the queue and the presets. */
export const TimerShape: Shape = () => (
  <div className="timer-skeleton">
    <div className="timer-skeleton__inner">
      <div className="timer-skeleton__hero">
        <div className="timer-skeleton__ring">
          <svg
            className="timer-skeleton__ring-svg"
            viewBox="0 0 200 200"
            aria-hidden
          >
            <circle
              className="timer-skeleton__track"
              cx="100"
              cy="100"
              r="92"
            />
            <circle
              className="timer-skeleton__bar"
              cx="100"
              cy="100"
              r="92"
              strokeDasharray={578}
              strokeDashoffset={230}
            />
          </svg>
          <div className="timer-skeleton__ring-text">
            <Bone className="timer-skeleton__hero-label" w={96} />
            <Bone className="timer-skeleton__clock" w={168} />
            <Bone className="timer-skeleton__state" w={60} />
          </div>
        </div>
        <div className="timer-skeleton__controls">
          <Bone className="timer-skeleton__control" />
          <Bone className="timer-skeleton__control timer-skeleton__control--primary" />
          <Bone className="timer-skeleton__control" />
        </div>
      </div>
      <section className="timer-skeleton__queue">
        <header className="timer-skeleton__queue-head">
          <Bone className="timer-skeleton__heading" w={56} />
          <Bone className="timer-skeleton__summary" w={84} />
        </header>
        <div className="timer-skeleton__list">
          {QUEUE.map(([w, time], i) => (
            <div
              key={i}
              className={
                i === 0
                  ? "timer-skeleton__row timer-skeleton__row--current"
                  : "timer-skeleton__row"
              }
            >
              <Bone className="timer-skeleton__handle" />
              <Bone className="timer-skeleton__index" />
              <Bone className="timer-skeleton__label" w={w} />
              <Bone className="timer-skeleton__time" w={time} />
              <Bone className="timer-skeleton__action" />
              <Bone className="timer-skeleton__action" />
            </div>
          ))}
        </div>
        <div className="timer-skeleton__presets">
          {PRESETS.map((w, i) => (
            <Bone key={i} className="timer-skeleton__preset" w={w} />
          ))}
        </div>
      </section>
    </div>
  </div>
);

/** Days in the month grid: how many event chips each cell shows. */
const CHIPS = [
  0, 1, 0, 2, 0, 0, 1, 0, 0, 1, 0, 0, 2, 0, 1, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0,
  0, 0, 0, 1, 0, 0, 0, 1, 0, 2, 0, 0, 1, 0, 0, 0,
];
const WEEKDAYS = [14, 18, 16, 14, 18, 20, 14];

/** Calendar: title, view switch and navigation over the month grid. */
export const CalendarShape: Shape = () => (
  <div className="calendar-skeleton">
    <header className="calendar-skeleton__head">
      <Bone className="calendar-skeleton__title" w={150} />
      <div className="calendar-skeleton__group">
        {[34, 40, 46, 40].map((w, i) => (
          <Bone key={i} className="calendar-skeleton__segment" w={w} />
        ))}
      </div>
      <div className="calendar-skeleton__group">
        <Bone className="calendar-skeleton__segment" w={14} />
        <Bone className="calendar-skeleton__segment" w={44} />
        <Bone className="calendar-skeleton__segment" w={14} />
      </div>
      <Bone className="calendar-skeleton__new" />
    </header>
    <div className="calendar-skeleton__body">
      <div className="calendar-skeleton__weekdays">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="calendar-skeleton__weekday">
            <Bone className="calendar-skeleton__weekday-line" w={w} />
          </div>
        ))}
      </div>
      <div className="calendar-skeleton__grid">
        {CHIPS.map((count, i) => (
          <div
            key={i}
            className={
              i === 15
                ? "calendar-skeleton__day calendar-skeleton__day--selected"
                : "calendar-skeleton__day"
            }
          >
            <div className="calendar-skeleton__day-head">
              <Bone className="calendar-skeleton__disc" />
            </div>
            {times(count, (j) => (
              <Bone key={j} className="calendar-skeleton__chip" />
            ))}
          </div>
        ))}
      </div>
    </div>
  </div>
);

const COLLECTIONS = [
  [58, 16],
  [72, 18],
  [64, 14],
];
const FOLDERS = [
  [0, 64],
  [1, 80],
  [1, 56],
  [0, 72],
  [0, 60],
];
const TAGS = [36, 48, 30, 56, 40];
const CARD_TITLES = [70, 90, 56, 84, 66, 78, 88, 60];

/** Bookmarks: collections, folders and tags beside a grid of cards. */
export const BookmarkShape: Shape = () => (
  <div className="bookmark-skeleton">
    <Split size="14rem" stacked="35%" side="start">
      <aside className="bookmark-skeleton__side">
        <nav className="bookmark-skeleton__nav">
          {COLLECTIONS.map(([w, count], i) => (
            <div
              key={i}
              className={
                i === 0
                  ? "bookmark-skeleton__item bookmark-skeleton__item--selected"
                  : "bookmark-skeleton__item"
              }
            >
              <Bone className="bookmark-skeleton__icon" />
              <Bone className="bookmark-skeleton__label" w={w} />
              <Bone className="bookmark-skeleton__count" w={count} />
            </div>
          ))}
        </nav>
        <section className="bookmark-skeleton__group">
          <div className="bookmark-skeleton__group-head">
            <Bone className="bookmark-skeleton__heading" w={52} />
            <Bone className="bookmark-skeleton__add" />
          </div>
          {FOLDERS.map(([depth, w], i) => (
            <div
              key={i}
              className="bookmark-skeleton__folder"
              style={{ "--depth": depth } as CSSProperties}
            >
              <Bone className="bookmark-skeleton__icon" />
              <Bone className="bookmark-skeleton__label" w={w} />
            </div>
          ))}
        </section>
        <section className="bookmark-skeleton__group">
          <div className="bookmark-skeleton__group-head">
            <Bone className="bookmark-skeleton__heading" w={40} />
          </div>
          <div className="bookmark-skeleton__tags">
            {TAGS.map((w, i) => (
              <Bone key={i} className="bookmark-skeleton__tag" w={w} />
            ))}
          </div>
        </section>
      </aside>
      <main className="bookmark-skeleton__main">
        <header className="bookmark-skeleton__head">
          <Bone className="bookmark-skeleton__title" w={130} />
          <div className="bookmark-skeleton__tools">
            <Bone className="bookmark-skeleton__search" />
            <Bone className="bookmark-skeleton__sort" />
          </div>
        </header>
        <div className="bookmark-skeleton__grid">
          {CARD_TITLES.map((w, i) => (
            <div key={i} className="bookmark-skeleton__card">
              <Bone className="bookmark-skeleton__media" />
              <div className="bookmark-skeleton__body">
                <div className="bookmark-skeleton__site">
                  <Bone className="bookmark-skeleton__logo" />
                  <Bone className="bookmark-skeleton__host" w={84} />
                </div>
                <Bone className="bookmark-skeleton__title-line" w={`${w}%`} />
                <Bone className="bookmark-skeleton__desc" w="100%" />
                <Bone
                  className="bookmark-skeleton__desc"
                  w={`${50 + i * 6}%`}
                />
                <div className="bookmark-skeleton__card-tags">
                  <Bone className="bookmark-skeleton__card-tag" w={34} />
                  <Bone className="bookmark-skeleton__card-tag" w={46} />
                </div>
                <div className="bookmark-skeleton__actions">
                  <Bone className="bookmark-skeleton__action" />
                  <Bone className="bookmark-skeleton__action" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </Split>
  </div>
);

/** Storage: this device and the cloud with Sync between, options, account. */
export const StorageShape: Shape = () => (
  <div className="storage-skeleton">
    <div className="storage-skeleton__body">
      <section className="storage-skeleton__panel">
        <div className="storage-skeleton__head">
          <Bone className="storage-skeleton__tone" />
          <div className="storage-skeleton__head-text">
            <Bone className="storage-skeleton__title" w="60%" />
            <Bone className="storage-skeleton__hint" w="42%" />
          </div>
          <Bone className="storage-skeleton__check" />
        </div>
        <div className="storage-skeleton__ends">
          <div className="storage-skeleton__end">
            <Bone className="storage-skeleton__end-icon" />
            <div className="storage-skeleton__end-text">
              <Bone className="storage-skeleton__name" w={84} />
              <Bone className="storage-skeleton__hint" w={70} />
            </div>
          </div>
          <div className="storage-skeleton__wire" />
          <Bone className="storage-skeleton__sync" />
          <div className="storage-skeleton__wire" />
          <div className="storage-skeleton__end storage-skeleton__end--cloud">
            <Bone className="storage-skeleton__end-icon" />
            <div className="storage-skeleton__end-text">
              <Bone className="storage-skeleton__name" w={60} />
              <Bone className="storage-skeleton__hint" w={76} />
            </div>
          </div>
        </div>
        <Bone className="storage-skeleton__note" w="64%" />
        <div className="storage-skeleton__track" />
        <div className="storage-skeleton__choices">
          {[54, 72].map((w) => (
            <div key={w} className="storage-skeleton__choice">
              <div className="storage-skeleton__choice-title">
                <Bone className="storage-skeleton__icon" />
                <Bone className="storage-skeleton__name" w={w} />
              </div>
              <Bone className="storage-skeleton__hint" w="96%" />
              <Bone className="storage-skeleton__hint" w="60%" />
            </div>
          ))}
        </div>
      </section>
      <section className="storage-skeleton__section">
        <Bone className="storage-skeleton__label" w={58} />
        <div className="storage-skeleton__card">
          <div className="storage-skeleton__option">
            <div className="storage-skeleton__option-text">
              <Bone className="storage-skeleton__name" w="62%" />
              <Bone className="storage-skeleton__hint" w="86%" />
            </div>
            <Bone className="storage-skeleton__toggle" />
          </div>
        </div>
      </section>
      <section className="storage-skeleton__section">
        <Bone className="storage-skeleton__label" w={64} />
        <div className="storage-skeleton__card">
          <div className="storage-skeleton__option">
            <div className="storage-skeleton__option-text">
              <Bone className="storage-skeleton__name" w={120} />
              <Bone className="storage-skeleton__hint" w="74%" />
            </div>
            <Bone className="storage-skeleton__button" w={100} />
            <Bone className="storage-skeleton__button" w={64} />
          </div>
          <div className="storage-skeleton__option">
            <div className="storage-skeleton__option-text">
              <Bone className="storage-skeleton__name" w={176} />
              <Bone className="storage-skeleton__hint" w="60%" />
            </div>
            <Bone className="storage-skeleton__button" w={84} />
          </div>
        </div>
      </section>
    </div>
  </div>
);

/** Chat: bubbles on the right, replies as text and code, the composer. */
export const ChatShape: Shape = () => (
  <div className="chat-skeleton">
    <div className="chat-skeleton__scroll">
      <div className="chat-skeleton__messages">
        <div className="chat-skeleton__message chat-skeleton__message--user">
          <div className="chat-skeleton__bubble chat-skeleton__bubble--user">
            <Bone className="chat-skeleton__line" w="78%" />
            <Bone className="chat-skeleton__line" w="52%" />
          </div>
        </div>
        <div className="chat-skeleton__message">
          <div className="chat-skeleton__reply">
            <Bone className="chat-skeleton__line" w="100%" />
            <Bone className="chat-skeleton__line" w="94%" />
            <Bone className="chat-skeleton__line" w="71%" />
          </div>
          <Tools />
        </div>
        <div className="chat-skeleton__message chat-skeleton__message--user">
          <div className="chat-skeleton__bubble chat-skeleton__bubble--user">
            <Bone className="chat-skeleton__line" w="44%" />
          </div>
        </div>
        <div className="chat-skeleton__message">
          <div className="chat-skeleton__reply">
            <Bone className="chat-skeleton__line" w="96%" />
            <Bone className="chat-skeleton__line" w="58%" />
            <div className="chat-skeleton__code">
              <div className="chat-skeleton__code-head">
                <Bone className="chat-skeleton__code-lang" w={40} />
              </div>
              <div className="chat-skeleton__code-body">
                <Bone className="chat-skeleton__code-line" w="54%" />
                <Bone className="chat-skeleton__code-line" w="78%" />
                <Bone className="chat-skeleton__code-line" w="36%" />
                <Bone className="chat-skeleton__code-line" w="62%" />
              </div>
            </div>
            <Bone className="chat-skeleton__line" w="88%" />
          </div>
          <Tools />
        </div>
        <div className="chat-skeleton__message chat-skeleton__message--user">
          <div className="chat-skeleton__bubble chat-skeleton__bubble--user">
            <Bone className="chat-skeleton__line" w="82%" />
            <Bone className="chat-skeleton__line" w="48%" />
          </div>
        </div>
        <div className="chat-skeleton__message">
          <div className="chat-skeleton__reply">
            <Bone className="chat-skeleton__line" w="100%" />
            <Bone className="chat-skeleton__line" w="67%" />
          </div>
          <Tools />
        </div>
      </div>
    </div>
    <div className="chat-skeleton__composer">
      <div className="chat-skeleton__box">
        <div className="chat-skeleton__editor">
          <Bone className="chat-skeleton__line" w="64%" />
        </div>
        <div className="chat-skeleton__toolbar">
          <div className="chat-skeleton__format-group">
            {times(3, (i) => (
              <Bone key={i} className="chat-skeleton__format" />
            ))}
          </div>
          <div className="chat-skeleton__format-group">
            <Bone className="chat-skeleton__format" />
          </div>
          <div className="chat-skeleton__format-group">
            <Bone className="chat-skeleton__format" />
            <Bone className="chat-skeleton__format" />
          </div>
        </div>
      </div>
      <div className="chat-skeleton__footer">
        <Bone className="chat-skeleton__round" />
        <div className="chat-skeleton__prompts">
          <Bone className="chat-skeleton__prompt" w={84} />
          <Bone className="chat-skeleton__prompt" w={104} />
          <Bone className="chat-skeleton__prompt" w={72} />
        </div>
        <Bone className="chat-skeleton__meter" />
        <Bone className="chat-skeleton__send" />
      </div>
    </div>
  </div>
);

/** The row under a reply: model name, then copy, retry and delete. */
function Tools() {
  return (
    <div className="chat-skeleton__tools">
      <Bone className="chat-skeleton__meta" />
      <Bone className="chat-skeleton__tool" />
      <Bone className="chat-skeleton__tool" />
      <Bone className="chat-skeleton__tool" />
    </div>
  );
}
