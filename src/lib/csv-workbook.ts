import { initWasm } from "@extend-ai/react-xlsx";
import Papa from "papaparse";

/**
 * A plain number as written in CSV: optional sign, no leading zeros, an
 * optional fraction or exponent. `0948…` (a phone number), `1,000` or `1.`
 * stay text, so nothing the user typed is reshaped.
 */
const PLAIN_NUMBER = /^[-+]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/;

/** More significant digits than a spreadsheet number keeps exactly. */
const MAX_DIGITS = 15;

/** 0 → A, 25 → Z, 26 → AA. */
function columnName(index: number) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

/** The cell value for one CSV field: a number when it plainly is one. */
function cellValue(field: string): string | number {
  const trimmed = field.trim();
  if (
    PLAIN_NUMBER.test(trimmed) &&
    trimmed.replace(/[^0-9]/g, "").replace(/^0+/, "").length <= MAX_DIGITS
  ) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
  }
  return field;
}

/**
 * Turns CSV text into the bytes of a one-sheet `.xlsx` workbook, using the
 * same spreadsheet engine (WASM) the Excel viewer runs on — so a `.csv`
 * can be shown in that viewer. Import this module lazily: it pulls in the
 * engine.
 *
 * The CSV is parsed here and written cell by cell, not handed to the
 * engine's own CSV reader: that one guesses types the way Excel does, so
 * `1` became TRUE and `0948467242` lost its leading zero. Here a field is a
 * number only when it is written as a plain number; everything else —
 * booleans, dates, `=…` — stays exactly the text in the file.
 */
export async function csvToXlsxBytes(csv: string): Promise<Uint8Array> {
  const sheets = await initWasm();
  const { data } = Papa.parse<string[]>(csv, { skipEmptyLines: "greedy" });
  const workbook = sheets.Workbook.fromCsvString("");
  try {
    const sheet = workbook.getSheet(0);
    data.forEach((row, r) => {
      row.forEach((field, c) => {
        if (field === "") return;
        sheet.setCell(`${columnName(c)}${r + 1}`, cellValue(field));
      });
    });
    return workbook.saveXlsxBytes();
  } finally {
    workbook.free();
  }
}
