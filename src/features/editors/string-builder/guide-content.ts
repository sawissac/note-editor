/** The written parts of the string builder's guide: rules and examples. */

/** The pieces and changes shown first; the rest are one click away. */
export const COMMON_PIECES: ReadonlySet<string> = new Set([
  "number",
  "digits",
  "counter",
  "string",
  "pattern",
  "pick",
  "name",
  "email",
  "date",
  "upper",
  "lower",
  "title",
  "upperFirst",
  "upperMiddle",
  "first",
  "replace",
  "before",
  "after",
  "padStart",
]);

export type GuideRule = {
  id: string;
  title: string;
  /** The rule, in a sentence or two. */
  text: string;
  /** Code a click puts into the text. */
  code: string;
  /** What that code can make. */
  result: string;
};

export const GUIDE_RULES: readonly GuideRule[] = [
  {
    id: "piece",
    title: "Put a piece in double braces",
    text: "Everything outside the braces stays exactly as you type it.",
    code: "Hello {{ name }}!",
    result: "Hello Ada Lovelace!",
  },
  {
    id: "settings",
    title: "Settings go in parentheses",
    text: "Separate them with commas. Text needs quotes, numbers do not.",
    code: "{{ number(1, 100) }}",
    result: "42",
  },
  {
    id: "change",
    title: "Change the text with |",
    text: "Add as many as you like. They run from left to right.",
    code: '{{ "hello world" | title | reverse }}',
    result: "dlroW olleH",
  },
  {
    id: "save",
    title: "Use the same result twice",
    text: "Give it a name with =, then write that name. Without this, every piece draws a new value.",
    code: "{{ who = firstName }}\n{{ who }} signs in as {{ who | lower }}",
    result: "Ada signs in as ada",
  },
  {
    id: "repeat",
    title: "Repeat lines",
    text: "Lines between repeat and end are written that many times. counter counts them.",
    code: "{{ repeat(3) }}\n{{ counter }}. {{ city }}\n{{ end }}",
    result: "1. Lisbon\n2. Osaka\n3. Quito",
  },
  {
    id: "join",
    title: "Repeat on one line",
    text: "A text after the number goes in between.",
    code: '{{ repeat(3, ", ") }}{{ word }}{{ end }}',
    result: "harbor, lantern, moss",
  },
  {
    id: "braces",
    title: "Write real braces",
    text: "Put them in quotes, inside a piece.",
    code: '{{ "{{" }}',
    result: "{{",
  },
];

export type GuideExample = {
  id: string;
  title: string;
  text: string;
  code: string;
};

export const GUIDE_EXAMPLES: readonly GuideExample[] = [
  {
    id: "welcome",
    title: "Welcome message",
    text: "One person, used three times.",
    code: [
      "{{ who = firstName }}",
      "Hi {{ who }},",
      "",
      'Your username is {{ who | lower }}{{ digits(3) }} and your code is {{ pattern("??-####") }}.',
      'It works until {{ date("d MMMM yyyy", 7) }}.',
      "",
    ].join("\n"),
  },
  {
    id: "users",
    title: "Test users as CSV",
    text: "A header row and ten mock people.",
    code: [
      "id,name,email,age",
      "{{ repeat(10) }}",
      "{{ counter }},{{ name | quote }},{{ email }},{{ number(18, 80) }}",
      "{{ end }}",
      "",
    ].join("\n"),
  },
  {
    id: "coupons",
    title: "Coupon codes",
    text: "Five codes with a fixed start.",
    code: [
      "{{ repeat(5) }}",
      'SAVE{{ pick(10, 20, 30) }}-{{ pattern("****-****") }}',
      "{{ end }}",
      "",
    ].join("\n"),
  },
  {
    id: "receipt",
    title: "Receipt",
    text: "Columns lined up with padEnd and padStart.",
    code: [
      'Order #{{ counter(1001) }}   {{ date("dd/MM/yyyy") }}',
      "{{ repeat(4) }}",
      '{{ product | shorten(22) | padEnd(24, ".") }}{{ price(5, 250) | padStart(8, ".") }}',
      "{{ end }}",
      "",
    ].join("\n"),
  },
  {
    id: "json",
    title: "Mock JSON",
    text: "Three records, joined with commas.",
    code: [
      "[",
      '{{ repeat(3, ",\\n") }}  { "id": "{{ uuid }}", "city": "{{ city }}", "active": {{ pick("true", "false") }} }{{ end }}',
      "]",
      "",
    ].join("\n"),
  },
  {
    id: "passwords",
    title: "Passwords",
    text: "Three strong passwords to choose from.",
    code: ["{{ repeat(3) }}", "{{ password(20) }}", "{{ end }}", ""].join("\n"),
  },
];
