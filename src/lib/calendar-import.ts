/**
 * Importing events into a `.calendar` file: reading pasted or dropped text
 * (our own JSON, a bare event array, an AI chat reply wrapped in a code fence,
 * or an `.ics` file from Apple Calendar / Google / Outlook / a holiday feed),
 * merging the result with what is already there, and the AI prompt the import
 * dialog offers for generating events (public holidays, school terms, …).
 *
 * `.ics` parsing uses ical.js, loaded on demand so it stays out of the entry
 * chunk. Times stay "floating" like the rest of the calendar: a timed `.ics`
 * event lands at its local wall-clock time on this device.
 */
import {
  addDays,
  addMinutes,
  type CalendarEvent,
  dateKey,
  dateTimeKey,
  EVENT_COLORS,
  type EventColor,
  newId,
  parseCalendar,
  sortEvents,
} from "@/lib/calendar";

export type ImportSource = "json" | "ics";

export interface ImportParseResult {
  source: ImportSource;
  /** Valid events, sorted, with fresh ids where the source had none. */
  events: CalendarEvent[];
  /** Entries dropped because their dates were missing or unreadable. */
  skipped: number;
}

export type ImportMode = "merge" | "replace";

export interface ImportPlan {
  /** The calendar's events after the import. */
  events: CalendarEvent[];
  /** Incoming events kept. */
  added: number;
  /** Incoming events dropped as duplicates. */
  duplicates: number;
}

/** Longest a recurring `.ics` series is expanded past its first occurrence. */
const RECUR_YEARS = 3;
/** Most occurrences taken from one recurring `.ics` event. */
const RECUR_MAX = 500;

/* ───────────────────────────── Parse ───────────────────────────── */

/**
 * Reads import text. `.ics` when it contains `BEGIN:VCALENDAR`, JSON
 * otherwise: a calendar document, any `{ events: [...] }`, or a bare event
 * array. A Markdown code fence and chatter around the JSON (an AI reply) are
 * ignored. Blank text is an empty result. Throws a short, readable `Error`
 * when the text is neither.
 */
export async function parseImportText(
  text: string,
): Promise<ImportParseResult> {
  if (!text.trim()) return { source: "json", events: [], skipped: 0 };
  if (/BEGIN:VCALENDAR/i.test(text)) return parseIcs(text);
  return parseJson(text);
}

/** The JSON inside `text`: from the first `{`/`[` to the last `}`/`]`. */
function extractJson(text: string) {
  const fenced = /```[a-z]*\s*\n?([\s\S]*?)```/i.exec(text);
  const body = fenced ? fenced[1] : text;
  const first = body.search(/[[{]/);
  const last = Math.max(body.lastIndexOf("}"), body.lastIndexOf("]"));
  if (first < 0 || last < first) return null;
  return body.slice(first, last + 1);
}

function parseJson(text: string): ImportParseResult {
  const json = extractJson(text);
  if (json === null) {
    throw new Error("No calendar JSON or .ics data found in this text.");
  }
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`This is not valid JSON (${reason}).`);
  }
  const list = Array.isArray(raw)
    ? raw
    : raw &&
        typeof raw === "object" &&
        Array.isArray((raw as { events?: unknown }).events)
      ? (raw as { events: unknown[] }).events
      : null;
  if (!list) {
    throw new Error(
      'Expected a calendar ({ "version": 1, "events": [...] }) or a list of events.',
    );
  }
  const { events } = parseCalendar(JSON.stringify({ events: list }));
  return { source: "json", events, skipped: list.length - events.length };
}

type IcalModule = (typeof import("ical.js"))["default"];
type IcalTime = InstanceType<IcalModule["Time"]>;
type IcalEvent = InstanceType<IcalModule["Event"]>;

async function parseIcs(text: string): Promise<ImportParseResult> {
  const ICAL = (await import("ical.js")).default;
  let root: InstanceType<IcalModule["Component"]>;
  try {
    root = new ICAL.Component(ICAL.parse(text));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`This .ics file could not be read: ${reason}`);
  }
  const events: CalendarEvent[] = [];
  let skipped = 0;
  for (const vevent of root.getAllSubcomponents("vevent")) {
    try {
      const item = new ICAL.Event(vevent);
      // A RECURRENCE-ID entry overrides one occurrence of a series; the
      // series' own expansion already produces that day.
      if (item.isRecurrenceException()) continue;
      const base = icsId(item.uid);
      if (!item.isRecurring()) {
        const event = icsEvent(item, item.startDate, item.endDate, base);
        if (event) events.push(event);
        else skipped++;
        continue;
      }
      const first = item.startDate.toJSDate();
      const limit = new Date(first);
      limit.setFullYear(limit.getFullYear() + RECUR_YEARS);
      const expand = item.iterator();
      let next: IcalTime | null | undefined;
      let count = 0;
      while (count < RECUR_MAX && (next = expand.next())) {
        if (next.toJSDate() > limit) break;
        const details = item.getOccurrenceDetails(next);
        const event = icsEvent(
          details.item,
          details.startDate,
          details.endDate,
          base ? `${base}-${count}` : undefined,
        );
        if (event) events.push(event);
        count++;
      }
      if (!count) skipped++;
    } catch {
      skipped++;
    }
  }
  return { source: "ics", events: sortEvents(events), skipped };
}

/** A short, file-safe id from an `.ics` UID, or `undefined` for a fresh one. */
function icsId(uid: string | null | undefined) {
  const clean = (uid ?? "")
    .split("@")[0]
    .replace(/[^a-z0-9-]/gi, "")
    .slice(0, 24);
  return clean || undefined;
}

const dayOf = (t: IcalTime) => new Date(t.year, t.month - 1, t.day);

function icsEvent(
  item: IcalEvent,
  start: IcalTime | null | undefined,
  end: IcalTime | null | undefined,
  id: string | undefined,
): CalendarEvent | null {
  if (!start) return null;
  const common = {
    id: id ?? newId(),
    title: (item.summary ?? "").trim(),
    color: "blue" as EventColor,
    location: item.location?.trim() || undefined,
    notes: item.description?.trim() || undefined,
  };
  if (start.isDate) {
    const first = dayOf(start);
    // DTEND of an all-day event is the day after the last one it covers.
    let last = end ? addDays(dayOf(end), -1) : first;
    if (last < first) last = first;
    return {
      ...common,
      start: dateKey(first),
      end: dateKey(last),
      allDay: true,
    };
  }
  const from = start.toJSDate();
  let to = end ? end.toJSDate() : addMinutes(from, 60);
  if (Number.isNaN(from.getTime())) return null;
  if (Number.isNaN(to.getTime()) || to < from) to = from;
  return { ...common, start: dateTimeKey(from), end: dateTimeKey(to) };
}

/* ───────────────────────────── Merge ───────────────────────────── */

const eventKey = (e: CalendarEvent) =>
  [e.title.trim().toLowerCase(), e.start, e.end, Boolean(e.allDay)].join("|");

/**
 * The calendar after importing `incoming`. `merge` keeps the existing events
 * and adds incoming ones that are not already there (same title, start, end
 * and all-day flag); `replace` keeps only the incoming events. Either way an
 * incoming event repeated in the import is kept once. `color`, when given,
 * recolours every incoming event.
 */
export function planImport(
  existing: CalendarEvent[],
  incoming: CalendarEvent[],
  mode: ImportMode,
  color?: EventColor,
): ImportPlan {
  const kept = mode === "merge" ? existing : [];
  const seen = new Set(kept.map(eventKey));
  const ids = new Set(kept.map((e) => e.id));
  const added: CalendarEvent[] = [];
  let duplicates = 0;
  for (const e of incoming) {
    const key = eventKey(e);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    let id = e.id;
    while (!id || ids.has(id)) id = newId();
    ids.add(id);
    added.push({ ...e, id, ...(color ? { color } : {}) });
  }
  return {
    events: sortEvents([...kept, ...added]),
    added: added.length,
    duplicates,
  };
}

/* ───────────────────────────── AI prompt ───────────────────────────── */

/**
 * A prompt to paste into any AI chat (ChatGPT, Claude, Gemini, …) so it
 * answers with events this calendar can import. `request` describes what to
 * generate — "public holidays in Thailand for 2027"; blank leaves a bracketed
 * placeholder to fill in.
 */
export function buildCalendarAiPrompt(request: string, today = new Date()) {
  const ask =
    request.trim() ||
    "[describe the events, e.g. public holidays in Thailand for 2027]";
  const year = today.getFullYear();
  return `Create calendar events for: ${ask}

Today is ${dateKey(today)}. Resolve relative dates ("next year", "this term") from today.

Reply with ONLY one JSON code block in exactly this shape, no commentary before or after:

\`\`\`json
{
  "version": 1,
  "events": [
    { "title": "New Year's Day", "start": "${year + 1}-01-01", "end": "${year + 1}-01-01", "allDay": true, "color": "red", "notes": "Public holiday" },
    { "title": "Team meeting", "start": "${year + 1}-01-05T09:00", "end": "${year + 1}-01-05T10:00", "color": "blue", "location": "Room 2" }
  ]
}
\`\`\`

Field rules:
- "title": short name of the event (required).
- All-day events: "allDay": true, "start" and "end" as YYYY-MM-DD. "end" is the LAST day the event covers (inclusive); a one-day event has end = start.
- Timed events: omit "allDay", "start" and "end" as YYYY-MM-DDTHH:mm in local time (24-hour, no time zone, no seconds). "end" is exclusive (the moment it finishes) and must not be before "start".
- "color": one of ${EVENT_COLORS.map((c) => `"${c}"`).join(", ")}. Use one colour per kind of event.
- Optional: "location" (text), "notes" (text), "id" (short unique string; may be omitted).
- No other fields.

Accuracy:
- Use real, verified dates only. Do not invent events or guess dates you are unsure of; leave them out instead.
- For holidays, mark observed or substitute days in "notes" (e.g. "Observed — substitute for Sunday holiday").
- If a date depends on an official announcement that is not yet made (lunar or moon-sighting dates), give the expected date and say so in "notes".`;
}
