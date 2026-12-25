/**
 * The pieces a string-builder template (`.txt`, see `string-template.ts`)
 * can use: *makers* produce text (`number(1, 100)`, `name`), *changers*
 * rework the text on their left (`| upper`). This one list drives the
 * builder itself, the editor's autocomplete and the "How to use" guide, so
 * a piece added here shows up in all three.
 *
 * Case styles come from change-case, dates from date-fns, and mock people,
 * places and words from Faker — which the build worker loads, and hands in.
 */
import type { Faker } from "@faker-js/faker";
import {
  camelCase,
  constantCase,
  kebabCase,
  pascalCase,
  snakeCase,
} from "change-case";
import {
  addDays,
  differenceInCalendarDays,
  format,
  isValid,
  parseISO,
} from "date-fns";

import { randomIndex } from "@/lib/random-index";

/** Longest text a build may make, in characters. */
export const MAX_OUTPUT = 2_000_000;
/** Largest count a piece takes (letters, repeats, padding…). */
export const MAX_COUNT = 10_000;

/** One setting between a piece's parentheses. */
export type StringParam = {
  name: string;
  /** Only numbers are accepted. */
  number?: true;
  /** May be left out. */
  optional?: true;
};

type PieceBase = {
  /** The spelling the guide and autocomplete write. */
  name: string;
  /** Other spellings that work; case, `-` and `_` never matter. */
  aliases?: string[];
  /** What it is, in two or three words. */
  label: string;
  /** What it does, in one sentence. */
  summary: string;
  /** Heading it is listed under in the guide. */
  group: string;
  params?: StringParam[];
  /** Takes any number of settings (`params` then names the repeated one). */
  rest?: true;
  /** Settings written when it is inserted, as code: `["1", "100"]`. */
  sample?: string[];
};

/** A piece that produces text. */
export type Maker = PieceBase & {
  kind: "make";
  /** One result, for the guide. */
  example: string;
  /** Needs {@link MakeContext.faker}. */
  mock?: true;
  /** Which setting a single value is for, when it is not the first. */
  alone?: number;
  run: (args: Args, ctx: MakeContext) => string;
};

/** A piece that changes the text it is given. */
export type Changer = PieceBase & {
  kind: "change";
  /** Text the guide shows it on; "hello world" when absent. */
  from?: string;
  run: (text: string, args: Args) => string;
};

export type StringPiece = Maker | Changer;

/** What a maker may draw on. */
export type MakeContext = {
  /** Loaded only for templates that use a `mock` piece. */
  faker: Faker | null;
  /** The moment the build started: one build, one date. */
  now: Date;
  /** How often this spot in the template has run before, from 0. */
  uses: number;
};

/** The settings a piece was given, read by position. */
export class Args {
  constructor(private readonly values: readonly string[]) {}

  get count() {
    return this.values.length;
  }

  text(index: number, fallback = "") {
    return this.values[index] ?? fallback;
  }

  number(index: number, fallback: number) {
    const raw = this.values[index];
    return raw === undefined ? fallback : toNumber(raw);
  }

  /** A whole number from `min` to `max`; anything else is an error. */
  whole(index: number, fallback: number, min = 0, max = MAX_COUNT) {
    const n = this.number(index, fallback);
    if (!Number.isInteger(n) || n < min || n > max) {
      throw new Error(
        `Use a whole number from ${min.toLocaleString("en-US")} to ${max.toLocaleString("en-US")} here, not ${n}.`,
      );
    }
    return n;
  }
}

/** `"12.5"` or `"1,250"` → a number; text that is not one is an error. */
export function toNumber(text: string) {
  const n = isNumeric(text) ? Number(text.replace(/,/g, "")) : NaN;
  if (!Number.isFinite(n)) {
    throw new Error(`This needs a number, but got "${clip(text)}".`);
  }
  return n;
}

function isNumeric(text: string) {
  return /^\s*[-+]?(\d[\d,]*)?(\.\d+)?\s*$/.test(text) && /\d/.test(text);
}

function clip(text: string) {
  return text.length > 24 ? `${text.slice(0, 24)}…` : text;
}

/* ── Random helpers ──────────────────────────────────────────────── */

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = LOWER.toUpperCase();
const DIGITS = "0123456789";
const SYMBOLS = "!@#$%^&*-_=+?";

/** Uniform integer in [0, max) for any safe `max`. */
function randomBelow(max: number) {
  if (max <= 0x1_0000_0000) return randomIndex(max);
  // 53 random bits; draws past the last full block are thrown away.
  const limit = Math.floor(Number.MAX_SAFE_INTEGER / max) * max;
  const buf = new Uint32Array(2);
  let n: number;
  do {
    crypto.getRandomValues(buf);
    n = (buf[0] & 0x1f_ffff) * 0x1_0000_0000 + buf[1];
  } while (n >= limit);
  return n % max;
}

const oneOf = (chars: string) => chars[randomIndex(chars.length)];

function randomChars(chars: string, length: number) {
  let out = "";
  for (let i = 0; i < length; i += 1) out += oneOf(chars);
  return out;
}

function shuffled<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Whole number from `a` to `b`, both included, in either order. */
function between(a: number, b: number) {
  const lo = Math.ceil(Math.min(a, b));
  const hi = Math.floor(Math.max(a, b));
  const size = hi - lo + 1;
  if (size < 1) throw new Error(`There is no whole number from ${a} to ${b}.`);
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi + 1 - lo)) {
    throw new Error("That range is too large. For a long number, use digits.");
  }
  return lo + randomBelow(size);
}

/** Random number from `a` to `b` with exactly `places` decimals. */
function betweenDecimal(a: number, b: number, places: number) {
  const unit = 10 ** places;
  // Rounded first: 1.1 × 100 is 110.00000000000001, which would miss 1.10.
  const scale = (n: number) => Number((n * unit).toPrecision(15));
  return (between(scale(a), scale(b)) / unit).toFixed(places);
}

/* ── Text helpers ────────────────────────────────────────────────── */

/** A word with its accents and inner apostrophes ("don't"). */
const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’]*/gu;

const upperStart = (text: string) =>
  text.replace(/\p{L}/u, (letter) => letter.toUpperCase());

/** Rounds away float noise: 0.1 + 0.2 → 0.3. */
const tidy = (n: number) => String(Number(n.toPrecision(15)));

const noAccents = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");

function padding(text: string, args: Args) {
  const fill = args.text(1, " ") || " ";
  const missing = args.whole(0, 0) - [...text].length;
  return missing > 0
    ? [...fill.repeat(Math.ceil(missing / [...fill].length))]
        .slice(0, missing)
        .join("")
    : "";
}

const HTML: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/* ── Dates ───────────────────────────────────────────────────────── */

function writeDate(date: Date, pattern: string) {
  try {
    return format(date, pattern);
  } catch (error) {
    // date-fns explains the usual slips (YYYY → yyyy) and adds a link.
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `That date format does not work. ${reason.replace(/ (?:for formatting .*)?to the input .*$|;?\s*see:?\s*https?:\S+$/i, "")}.`,
    );
  }
}

function readDate(text: string) {
  const date = parseISO(text.trim());
  if (!isValid(date)) {
    throw new Error(
      `Write the date as year-month-day, like "2026-12-31", not "${clip(text)}".`,
    );
  }
  return date;
}

/* ── Makers ──────────────────────────────────────────────────────── */

const count = (name: string): StringParam => ({
  name,
  number: true,
  optional: true,
});
const optional = (name: string): StringParam => ({ name, optional: true });

/** A mock maker: only its Faker call differs. */
function mock(
  piece: Omit<Maker, "kind" | "mock" | "run">,
  run: (faker: Faker, args: Args) => string,
): Maker {
  return {
    ...piece,
    kind: "make",
    mock: true,
    run: (args, { faker }) => {
      if (!faker) throw new Error("The mock data did not load.");
      return run(faker, args);
    },
  };
}

const make = (piece: Omit<Maker, "kind">): Maker => ({
  ...piece,
  kind: "make",
});

export const MAKERS: readonly Maker[] = [
  make({
    name: "number",
    aliases: ["randomNumber", "random", "int", "integer"],
    label: "Random number",
    summary: "A whole number between two limits, both included.",
    group: "Numbers",
    params: [count("from"), count("to")],
    sample: ["1", "100"],
    example: "42",
    alone: 1,
    run: (args) =>
      args.count === 1
        ? String(between(1, args.number(0, 100)))
        : String(between(args.number(0, 1), args.number(1, 100))),
  }),
  make({
    name: "digits",
    aliases: ["digit", "figures", "figure"],
    label: "Number with N figures",
    summary:
      "A mock number with exactly this many figures. Never starts with 0.",
    group: "Numbers",
    params: [count("figures")],
    sample: ["6"],
    example: "402817",
    run: (args) => {
      const n = args.whole(0, 6, 1);
      return oneOf(DIGITS.slice(1)) + randomChars(DIGITS, n - 1);
    },
  }),
  make({
    name: "decimal",
    aliases: ["float"],
    label: "Decimal number",
    summary: "A number with decimals: from, to, then how many decimals.",
    group: "Numbers",
    params: [count("from"), count("to"), count("decimals")],
    sample: ["0", "10", "2"],
    example: "7.35",
    run: (args) =>
      betweenDecimal(
        args.number(0, 0),
        args.number(1, 1),
        args.whole(2, 2, 0, 10),
      ),
  }),
  make({
    name: "price",
    aliases: ["amount", "money"],
    label: "Price",
    summary: "An amount with two decimals between two limits.",
    group: "Numbers",
    params: [count("from"), count("to")],
    sample: ["5", "500"],
    example: "129.90",
    run: (args) => betweenDecimal(args.number(0, 5), args.number(1, 500), 2),
  }),
  make({
    name: "counter",
    aliases: ["count", "index", "rowNumber"],
    label: "Counting number",
    summary:
      "1, 2, 3… one step further each time it is reached, in a repeat or across copies.",
    group: "Numbers",
    params: [count("start"), count("step")],
    sample: ["1"],
    example: "1, 2, 3…",
    run: (args, { uses }) => tidy(args.number(0, 1) + uses * args.number(1, 1)),
  }),

  make({
    name: "string",
    aliases: ["randomString", "text", "chars"],
    label: "Random string",
    summary: "Letters and figures mixed, as long as you say.",
    group: "Random text",
    params: [count("length")],
    sample: ["8"],
    example: "k7Qm2xRb",
    run: (args) => randomChars(LOWER + UPPER + DIGITS, args.whole(0, 8, 1)),
  }),
  make({
    name: "letters",
    aliases: ["letter", "alpha"],
    label: "Random letters",
    summary: "Small letters only. Add | upper for capitals.",
    group: "Random text",
    params: [count("length")],
    sample: ["5"],
    example: "qzmwa",
    run: (args) => randomChars(LOWER, args.whole(0, 5, 1)),
  }),
  make({
    name: "pattern",
    aliases: ["code", "format"],
    label: "Code from a pattern",
    summary:
      "# becomes a figure, ? a capital letter, * either one. Everything else stays.",
    group: "Random text",
    params: [{ name: "pattern" }],
    sample: ['"??-####"'],
    example: "KD-4071",
    run: (args) =>
      args
        .text(0)
        .replace(/\\([#?*\\])|[#?*]/g, (sign, escaped?: string) =>
          escaped !== undefined
            ? escaped
            : oneOf(
                sign === "#" ? DIGITS : sign === "?" ? UPPER : UPPER + DIGITS,
              ),
        ),
  }),
  make({
    name: "password",
    aliases: ["secret"],
    label: "Password",
    summary: "Always has a small letter, a capital, a figure and a symbol.",
    group: "Random text",
    params: [count("length")],
    sample: ["16"],
    example: "t9#Vq2-hLw7!RmXa",
    run: (args) => {
      const length = args.whole(0, 16, 4);
      const sets = [LOWER, UPPER, DIGITS, SYMBOLS];
      return shuffled([
        ...sets.map(oneOf),
        ...randomChars(sets.join(""), length - sets.length),
      ]).join("");
    },
  }),
  make({
    name: "hex",
    label: "Hex string",
    summary: "Figures and a–f, as in color codes and hashes.",
    group: "Random text",
    params: [count("length")],
    sample: ["6"],
    example: "3fa9c1",
    run: (args) => randomChars(`${DIGITS}abcdef`, args.whole(0, 6, 1)),
  }),
  make({
    name: "uuid",
    aliases: ["guid", "id"],
    label: "Unique ID",
    summary: "A UUID: an ID that never comes up twice.",
    group: "Random text",
    example: "3f2a9c1e-…-7b04",
    run: () => crypto.randomUUID(),
  }),
  make({
    name: "pick",
    aliases: ["choose", "oneOf"],
    label: "Pick one",
    summary: "One of your own options, chosen at random.",
    group: "Random text",
    params: [{ name: "option" }],
    rest: true,
    sample: ['"red"', '"green"', '"blue"'],
    example: "green",
    run: (args) => args.text(randomIndex(args.count)),
  }),

  mock(
    {
      name: "name",
      aliases: ["fullName", "person"],
      label: "Full name",
      summary: "A made-up person.",
      group: "Mock people",
      example: "Ada Lovelace",
    },
    (faker) => faker.person.fullName(),
  ),
  mock(
    {
      name: "firstName",
      label: "First name",
      summary: "A first name only.",
      group: "Mock people",
      example: "Ada",
    },
    (faker) => faker.person.firstName(),
  ),
  mock(
    {
      name: "lastName",
      aliases: ["surname"],
      label: "Last name",
      summary: "A family name only.",
      group: "Mock people",
      example: "Lovelace",
    },
    (faker) => faker.person.lastName(),
  ),
  mock(
    {
      name: "username",
      aliases: ["user", "login"],
      label: "Username",
      summary: "A login name.",
      group: "Mock people",
      example: "ada_lovelace42",
    },
    (faker) => faker.internet.username(),
  ),
  mock(
    {
      name: "email",
      aliases: ["mail"],
      label: "Email",
      summary: "An email address in small letters.",
      group: "Mock people",
      example: "ada@example.com",
    },
    (faker) => faker.internet.email().toLowerCase(),
  ),
  mock(
    {
      name: "phone",
      aliases: ["phoneNumber", "mobile"],
      label: "Phone number",
      summary: "A phone number. For your own format, use pattern.",
      group: "Mock people",
      example: "(555) 010-4477",
    },
    (faker) => faker.phone.number({ style: "national" }),
  ),
  mock(
    {
      name: "job",
      aliases: ["jobTitle", "role"],
      label: "Job title",
      summary: "What someone does for a living.",
      group: "Mock people",
      example: "Product Engineer",
    },
    (faker) => faker.person.jobTitle(),
  ),

  mock(
    {
      name: "company",
      label: "Company",
      summary: "A company name.",
      group: "Mock places and things",
      example: "Acme Inc",
    },
    (faker) => faker.company.name(),
  ),
  mock(
    {
      name: "product",
      label: "Product",
      summary: "Something to sell.",
      group: "Mock places and things",
      example: "Steel Chair",
    },
    (faker) => faker.commerce.productName(),
  ),
  mock(
    {
      name: "address",
      aliases: ["street"],
      label: "Street address",
      summary: "A house number and street.",
      group: "Mock places and things",
      example: "12 Main St",
    },
    (faker) => faker.location.streetAddress(),
  ),
  mock(
    {
      name: "city",
      aliases: ["town"],
      label: "City",
      summary: "A town or city.",
      group: "Mock places and things",
      example: "Lisbon",
    },
    (faker) => faker.location.city(),
  ),
  mock(
    {
      name: "country",
      label: "Country",
      summary: "A country name.",
      group: "Mock places and things",
      example: "Japan",
    },
    (faker) => faker.location.country(),
  ),
  mock(
    {
      name: "zip",
      aliases: ["zipCode", "postcode"],
      label: "Zip code",
      summary: "A postal code.",
      group: "Mock places and things",
      example: "90210",
    },
    (faker) => faker.location.zipCode(),
  ),
  mock(
    {
      name: "color",
      aliases: ["colour"],
      label: "Color name",
      summary: "A color in words. For a code, use hex(6).",
      group: "Mock places and things",
      example: "teal",
    },
    (faker) => faker.color.human(),
  ),
  mock(
    {
      name: "url",
      aliases: ["website", "link"],
      label: "Web address",
      summary: "A web address.",
      group: "Mock places and things",
      example: "https://kind-harbor.com",
    },
    (faker) => faker.internet.url({ appendSlash: false }),
  ),
  mock(
    {
      name: "ip",
      label: "IP address",
      summary: "An IPv4 address.",
      group: "Mock places and things",
      example: "192.168.4.17",
    },
    (faker) => faker.internet.ipv4(),
  ),
  mock(
    {
      name: "emoji",
      label: "Emoji",
      summary: "One random emoji.",
      group: "Mock places and things",
      example: "🌿",
    },
    (faker) => faker.internet.emoji(),
  ),

  mock(
    {
      name: "word",
      label: "Word",
      summary: "One English word.",
      group: "Filler words",
      example: "harbor",
    },
    (faker) => faker.word.noun(),
  ),
  mock(
    {
      name: "words",
      label: "Some words",
      summary: "As many English words as you say.",
      group: "Filler words",
      params: [count("how many")],
      sample: ["3"],
      example: "quiet harbor sings",
    },
    (faker, args) => faker.word.words(args.whole(0, 3, 1, 1_000)),
  ),
  mock(
    {
      name: "sentence",
      label: "Sentence",
      summary: "One lorem ipsum sentence.",
      group: "Filler words",
      example: "Lorem ipsum dolor sit.",
    },
    (faker) => faker.lorem.sentence(),
  ),
  mock(
    {
      name: "paragraph",
      aliases: ["lorem"],
      label: "Paragraph",
      summary: "A few lorem ipsum sentences.",
      group: "Filler words",
      example: "Lorem ipsum dolor sit amet…",
    },
    (faker) => faker.lorem.paragraph(),
  ),

  make({
    name: "date",
    aliases: ["today"],
    label: "Today's date",
    summary:
      "Today, in your own format. A second number moves it by that many days.",
    group: "Dates",
    params: [optional("format"), count("days")],
    sample: ['"d MMMM yyyy"'],
    example: "25 December 2026",
    run: (args, { now }) =>
      writeDate(
        addDays(now, args.whole(1, 0, -1_000_000, 1_000_000)),
        args.text(0, "yyyy-MM-dd"),
      ),
  }),
  make({
    name: "time",
    aliases: ["now"],
    label: "Time now",
    summary: "The time of the build, in your own format.",
    group: "Dates",
    params: [optional("format")],
    sample: ['"HH:mm"'],
    example: "14:05",
    run: (args, { now }) => writeDate(now, args.text(0, "HH:mm")),
  }),
  make({
    name: "randomDate",
    aliases: ["anyDate"],
    label: "Random date",
    summary: "A day between two dates; a third setting is its format.",
    group: "Dates",
    params: [optional("from"), optional("to"), optional("format")],
    sample: ['"2026-01-01"', '"2026-12-31"'],
    example: "2026-08-14",
    run: (args, { now }) => {
      const a = args.count > 0 ? readDate(args.text(0)) : addDays(now, -365);
      const b = args.count > 1 ? readDate(args.text(1)) : now;
      const from = a < b ? a : b;
      const days = Math.abs(differenceInCalendarDays(a, b));
      return writeDate(
        addDays(from, randomBelow(days + 1)),
        args.text(2, "yyyy-MM-dd"),
      );
    },
  }),
];

/* ── Changers ────────────────────────────────────────────────────── */

const change = (piece: Omit<Changer, "kind">): Changer => ({
  ...piece,
  kind: "change",
});

export const CHANGERS: readonly Changer[] = [
  change({
    name: "upper",
    aliases: ["uppercase", "upcase", "caps", "capitals"],
    label: "All capitals",
    summary: "Every letter becomes a capital.",
    group: "Capitals",
    run: (text) => text.toUpperCase(),
  }),
  change({
    name: "lower",
    aliases: ["lowercase", "downcase", "small"],
    label: "All small letters",
    summary: "Every letter becomes small.",
    group: "Capitals",
    from: "HELLO World",
    run: (text) => text.toLowerCase(),
  }),
  change({
    name: "upperFirst",
    aliases: ["capitalize", "capital", "sentenceCase", "ucfirst"],
    label: "First letter capital",
    summary: "Only the first letter becomes a capital.",
    group: "Capitals",
    run: upperStart,
  }),
  change({
    name: "upperMiddle",
    aliases: ["upperCenter", "capitalizeMiddle", "middle"],
    label: "Middle letter capital",
    summary:
      "The middle letter of every word. A word with an even count has two.",
    group: "Capitals",
    run: (text) =>
      text.replace(WORD, (word) => {
        const letters = [...word];
        const half = (letters.length - 1) / 2;
        for (const i of [Math.floor(half), Math.ceil(half)]) {
          letters[i] = letters[i].toUpperCase();
        }
        return letters.join("");
      }),
  }),
  change({
    name: "upperLast",
    aliases: ["capitalizeLast"],
    label: "Last letter capital",
    summary: "Only the last letter becomes a capital.",
    group: "Capitals",
    run: (text) =>
      text.replace(/\p{L}(?=\P{L}*$)/u, (letter) => letter.toUpperCase()),
  }),
  change({
    name: "upperAt",
    aliases: ["capitalizeAt"],
    label: "One letter capital",
    summary: "The letter at this place. Count from the end with -1, -2…",
    group: "Capitals",
    params: [{ name: "place", number: true }],
    sample: ["3"],
    run: (text, args) => {
      const place = args.whole(0, 1, -MAX_OUTPUT, MAX_OUTPUT);
      if (place === 0) throw new Error("Places start at 1, not 0.");
      const letters = [...text];
      const i = place > 0 ? place - 1 : letters.length + place;
      if (letters[i] !== undefined) letters[i] = letters[i].toUpperCase();
      return letters.join("");
    },
  }),
  change({
    name: "title",
    aliases: ["titleCase", "capitalizeWords", "upperWords"],
    label: "Every word capital",
    summary: "The first letter of each word becomes a capital.",
    group: "Capitals",
    run: (text) => text.replace(WORD, upperStart),
  }),
  change({
    name: "lowerFirst",
    label: "First letter small",
    summary: "Only the first letter becomes small.",
    group: "Capitals",
    from: "Hello World",
    run: (text) => text.replace(/\p{L}/u, (letter) => letter.toLowerCase()),
  }),
  change({
    name: "swapCase",
    aliases: ["invertCase", "swap"],
    label: "Swap capitals",
    summary: "Capitals become small and small letters become capitals.",
    group: "Capitals",
    from: "Hello World",
    run: (text) =>
      text.replace(/\p{L}/gu, (letter) =>
        letter === letter.toUpperCase()
          ? letter.toLowerCase()
          : letter.toUpperCase(),
      ),
  }),
  change({
    name: "alternate",
    aliases: ["alternateCase", "spongeCase", "zigzag"],
    label: "Every other capital",
    summary: "Small, capital, small, capital…",
    group: "Capitals",
    run: (text) => {
      let n = 0;
      return text.replace(/\p{L}/gu, (letter) =>
        n++ % 2 ? letter.toUpperCase() : letter.toLowerCase(),
      );
    },
  }),

  change({
    name: "slug",
    aliases: ["slugify"],
    label: "Web address style",
    summary: "Small letters, dashes for spaces, accents removed.",
    group: "Code styles",
    from: "Crème Brûlée!",
    run: (text) => kebabCase(noAccents(text)),
  }),
  change({
    name: "camel",
    aliases: ["camelCase"],
    label: "camelCase",
    summary: "Words joined, each one after the first with a capital.",
    group: "Code styles",
    run: (text) => camelCase(text),
  }),
  change({
    name: "pascal",
    aliases: ["pascalCase"],
    label: "PascalCase",
    summary: "Words joined, every one with a capital.",
    group: "Code styles",
    run: (text) => pascalCase(text),
  }),
  change({
    name: "snake",
    aliases: ["snakeCase"],
    label: "snake_case",
    summary: "Small letters joined by underscores.",
    group: "Code styles",
    run: (text) => snakeCase(text),
  }),
  change({
    name: "kebab",
    aliases: ["kebabCase", "dash"],
    label: "kebab-case",
    summary: "Small letters joined by dashes.",
    group: "Code styles",
    run: (text) => kebabCase(text),
  }),
  change({
    name: "constant",
    aliases: ["constantCase", "screamingSnake"],
    label: "CONSTANT_CASE",
    summary: "Capitals joined by underscores.",
    group: "Code styles",
    run: (text) => constantCase(text),
  }),

  change({
    name: "trim",
    aliases: ["strip"],
    label: "Trim the ends",
    summary: "Removes spaces before and after.",
    group: "Clean and cut",
    from: "  hello  ",
    run: (text) => text.trim(),
  }),
  change({
    name: "squeeze",
    aliases: ["collapse", "singleSpaces"],
    label: "Single spaces",
    summary: "Runs of spaces become one, and the ends are trimmed.",
    group: "Clean and cut",
    from: "hello    world",
    run: (text) => text.replace(/\s+/g, " ").trim(),
  }),
  change({
    name: "noSpaces",
    aliases: ["removeSpaces"],
    label: "No spaces",
    summary: "Removes every space.",
    group: "Clean and cut",
    run: (text) => text.replace(/\s+/g, ""),
  }),
  change({
    name: "noAccents",
    aliases: ["deburr", "removeAccents"],
    label: "No accents",
    summary: "é becomes e, ü becomes u.",
    group: "Clean and cut",
    from: "Crème Brûlée",
    run: noAccents,
  }),
  change({
    name: "onlyDigits",
    aliases: ["onlyNumbers", "digitsOnly"],
    label: "Only figures",
    summary: "Keeps 0–9 and drops the rest.",
    group: "Clean and cut",
    from: "(555) 010-4477",
    run: (text) => text.replace(/\D+/g, ""),
  }),
  change({
    name: "onlyLetters",
    aliases: ["lettersOnly"],
    label: "Only letters",
    summary: "Keeps letters and drops the rest, spaces too.",
    group: "Clean and cut",
    from: "a1-b2 c3",
    run: (text) => text.replace(/[^\p{L}\p{M}]+/gu, ""),
  }),
  change({
    name: "first",
    aliases: ["start", "left"],
    label: "First letters",
    summary: "Keeps this many characters from the start.",
    group: "Clean and cut",
    params: [count("how many")],
    sample: ["3"],
    run: (text, args) =>
      [...text].slice(0, args.whole(0, 1, 0, MAX_OUTPUT)).join(""),
  }),
  change({
    name: "last",
    aliases: ["ending", "right"],
    label: "Last letters",
    summary: "Keeps this many characters from the end.",
    group: "Clean and cut",
    params: [count("how many")],
    sample: ["3"],
    run: (text, args) => {
      const letters = [...text];
      const keep = args.whole(0, 1, 0, MAX_OUTPUT);
      return letters.slice(Math.max(0, letters.length - keep)).join("");
    },
  }),
  change({
    name: "shorten",
    aliases: ["truncate", "cut", "ellipsis"],
    label: "Shorten",
    summary: "Cuts text longer than this and ends it with …",
    group: "Clean and cut",
    params: [{ name: "longest", number: true }, optional("ending")],
    sample: ["8"],
    run: (text, args) => {
      const letters = [...text];
      const longest = args.whole(0, 0, 0, MAX_OUTPUT);
      if (letters.length <= longest) return text;
      const ending = [...args.text(1, "…")];
      return [
        ...letters.slice(0, Math.max(0, longest - ending.length)),
        ...ending,
      ]
        .slice(0, longest)
        .join("");
    },
  }),
  change({
    name: "initials",
    label: "Initials",
    summary: "The first letter of each word, as capitals.",
    group: "Clean and cut",
    from: "Ada Lovelace",
    run: (text) =>
      (text.match(WORD) ?? [])
        .map((word) => [...word][0].toUpperCase())
        .join(""),
  }),

  change({
    name: "replace",
    label: "Replace",
    summary: "Swaps every match of the first text for the second.",
    group: "Swap and order",
    params: [{ name: "find" }, { name: "put" }],
    sample: ['"world"', '"there"'],
    run: (text, args) =>
      args.text(0) ? text.split(args.text(0)).join(args.text(1)) : text,
  }),
  change({
    name: "remove",
    aliases: ["without", "delete"],
    label: "Remove",
    summary: "Takes out every match of this text.",
    group: "Swap and order",
    params: [{ name: "find" }],
    sample: ['"l"'],
    run: (text, args) =>
      args.text(0) ? text.split(args.text(0)).join("") : text,
  }),
  change({
    name: "reverse",
    aliases: ["flip"],
    label: "Reverse",
    summary: "Reads the text backwards.",
    group: "Swap and order",
    run: (text) => [...text].reverse().join(""),
  }),
  change({
    name: "shuffle",
    aliases: ["scramble", "mix"],
    label: "Shuffle letters",
    summary: "Puts the characters in a random order.",
    group: "Swap and order",
    run: (text) => shuffled([...text]).join(""),
  }),
  change({
    name: "mask",
    aliases: ["hide", "censor"],
    label: "Hide",
    summary: "Covers all but the last few letters and figures.",
    group: "Swap and order",
    params: [count("keep"), optional("sign")],
    sample: ["4"],
    from: "4539 1488 0343",
    run: (text, args) => {
      const sign = args.text(1, "•");
      let left =
        (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) -
        args.whole(0, 4, 0, MAX_OUTPUT);
      return text.replace(/[\p{L}\p{N}]/gu, (char) =>
        left-- > 0 ? sign : char,
      );
    },
  }),

  change({
    name: "before",
    aliases: ["prefix", "prepend"],
    label: "Add before",
    summary: "Puts text in front.",
    group: "Add around",
    params: [{ name: "text" }],
    sample: ['"Dear "'],
    from: "Ada",
    run: (text, args) => args.text(0) + text,
  }),
  change({
    name: "after",
    aliases: ["suffix", "append"],
    label: "Add after",
    summary: "Puts text behind.",
    group: "Add around",
    params: [{ name: "text" }],
    sample: ['"!"'],
    run: (text, args) => text + args.text(0),
  }),
  change({
    name: "wrap",
    aliases: ["surround"],
    label: "Wrap",
    summary: "Text on both sides: one for each, or the same twice.",
    group: "Add around",
    params: [{ name: "left" }, optional("right")],
    sample: ['"("', '")"'],
    run: (text, args) => args.text(0) + text + args.text(1, args.text(0)),
  }),
  change({
    name: "quote",
    aliases: ["quotes"],
    label: "In quotes",
    summary: "Puts double quotes around it.",
    group: "Add around",
    run: (text) => `"${text}"`,
  }),
  change({
    name: "times",
    aliases: ["repeatText", "duplicate"],
    label: "Say it again",
    summary: "The same text several times, with something in between.",
    group: "Add around",
    params: [{ name: "times", number: true }, optional("between")],
    sample: ["3", '" "'],
    from: "ha",
    run: (text, args) => {
      const n = args.whole(0, 1);
      const gap = args.text(1);
      if (n * (text.length + gap.length) > MAX_OUTPUT) {
        throw new Error("That makes too much text. Use a smaller number.");
      }
      return Array.from({ length: n }, () => text).join(gap);
    },
  }),
  change({
    name: "padStart",
    aliases: ["pad", "padLeft", "zeroFill"],
    label: "Fill the front",
    summary: "Fills the front until the text is this long.",
    group: "Add around",
    params: [{ name: "length", number: true }, optional("fill")],
    sample: ["5", '"0"'],
    from: "42",
    run: (text, args) => padding(text, args) + text,
  }),
  change({
    name: "padEnd",
    aliases: ["padRight"],
    label: "Fill the end",
    summary: "Fills the end until the text is this long.",
    group: "Add around",
    params: [{ name: "length", number: true }, optional("fill")],
    sample: ["10", '"."'],
    from: "Total",
    run: (text, args) => text + padding(text, args),
  }),

  change({
    name: "commas",
    aliases: ["thousands", "numberFormat"],
    label: "Thousands commas",
    summary: "Groups a long number so it is easy to read.",
    group: "Numbers and counts",
    from: "1234567",
    run: (text) => {
      toNumber(text);
      // On the text, not the number: figures past 2⁵³ would be rounded.
      const [whole, decimals] = text.trim().replace(/,/g, "").split(".");
      const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ",");
      return decimals === undefined ? grouped : `${grouped}.${decimals}`;
    },
  }),
  change({
    name: "round",
    label: "Round",
    summary: "Rounds to this many decimals.",
    group: "Numbers and counts",
    params: [count("decimals")],
    sample: ["1"],
    from: "7.348",
    run: (text, args) => {
      const unit = 10 ** args.whole(0, 0, 0, 10);
      const n = toNumber(text);
      return tidy(Math.round(Number((n * unit).toPrecision(15))) / unit);
    },
  }),
  change({
    name: "add",
    aliases: ["plus"],
    label: "Add",
    summary: "Adds to a number. Use a minus number to take away.",
    group: "Numbers and counts",
    params: [{ name: "number", number: true }],
    sample: ["5"],
    from: "10",
    run: (text, args) => tidy(toNumber(text) + args.number(0, 0)),
  }),
  change({
    name: "multiply",
    aliases: ["multiplyBy"],
    label: "Multiply",
    summary: "Multiplies a number.",
    group: "Numbers and counts",
    params: [{ name: "number", number: true }],
    sample: ["2"],
    from: "10",
    run: (text, args) => tidy(toNumber(text) * args.number(0, 1)),
  }),
  change({
    name: "ordinal",
    aliases: ["nth"],
    label: "1st, 2nd, 3rd",
    summary: "Turns a whole number into its place in a row.",
    group: "Numbers and counts",
    from: "22",
    run: (text) => {
      const n = toNumber(text);
      const tens = Math.abs(n) % 100;
      const ending =
        tens >= 11 && tens <= 13
          ? "th"
          : ({ 1: "st", 2: "nd", 3: "rd" }[tens % 10] ?? "th");
      return `${text.trim()}${ending}`;
    },
  }),
  change({
    name: "length",
    aliases: ["size", "countLetters"],
    label: "How long",
    summary: "The number of characters in the text.",
    group: "Numbers and counts",
    run: (text) => String([...text].length),
  }),

  change({
    name: "urlEncode",
    aliases: ["encodeUrl"],
    label: "Safe for links",
    summary: "Escapes spaces and signs for use in a web address.",
    group: "Encode",
    from: "a b&c",
    run: (text) => encodeURIComponent(text),
  }),
  change({
    name: "base64",
    label: "Base64",
    summary: "Encodes the text as Base64 (UTF-8).",
    group: "Encode",
    from: "hello",
    run: (text) => {
      let bytes = "";
      for (const byte of new TextEncoder().encode(text)) {
        bytes += String.fromCharCode(byte);
      }
      return btoa(bytes);
    },
  }),
  change({
    name: "html",
    aliases: ["escapeHtml"],
    label: "Safe for HTML",
    summary: "Escapes <, >, & and quotes.",
    group: "Encode",
    from: "<b>hi</b>",
    run: (text) => text.replace(/[&<>"']/g, (char) => HTML[char]),
  }),
];

/* ── Lookup ──────────────────────────────────────────────────────── */

/** `Upper-First`, `upper_first` and `upperfirst` are all `upperFirst`. */
export function normalizeName(name: string) {
  return name.toLowerCase().replace(/[-_]/g, "");
}

const byName = new Map<string, StringPiece>();
const spellings = new Map<string, string>();
for (const piece of [...MAKERS, ...CHANGERS]) {
  for (const name of [piece.name, ...(piece.aliases ?? [])]) {
    byName.set(normalizeName(name), piece);
    spellings.set(normalizeName(name), name);
  }
}

export function findPiece(name: string) {
  return byName.get(normalizeName(name));
}

/** A known name as the list spells it: `UPPER-FIRST` → `upperFirst`. */
export function spellPiece(name: string) {
  return spellings.get(normalizeName(name)) ?? name;
}

/** Single-letter edits between two words. */
function editDistance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(
        row[j] + 1,
        next[j - 1] + 1,
        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return row[b.length];
}

/** The piece a misspelled name most likely meant, if one is close. */
export function closestPiece(name: string, kind: StringPiece["kind"]) {
  const typed = normalizeName(name);
  let best: StringPiece | undefined;
  let distance = typed.length <= 4 ? 2 : 3;
  for (const [known, piece] of byName) {
    if (piece.kind !== kind) continue;
    const d = editDistance(typed, known);
    if (d < distance) [best, distance] = [piece, d];
  }
  return best;
}

/** A piece as code with its sample settings: `number(1, 100)`. */
export function pieceCode(piece: StringPiece) {
  return piece.sample?.length
    ? `${piece.name}(${piece.sample.join(", ")})`
    : piece.name;
}

/** Text the guide shows a changer on. */
export const changerSample = (piece: Changer) => piece.from ?? "hello world";

/** A changer's result on its sample text, worked out by the piece itself. */
export function changerExample(piece: Changer) {
  const args = (piece.sample ?? []).map((arg) => arg.replace(/^"|"$/g, ""));
  return piece.run(changerSample(piece), new Args(args));
}
