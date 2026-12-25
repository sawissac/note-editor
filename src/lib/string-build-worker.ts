import {
  type BuildOutcome,
  buildTemplate,
  parseTemplate,
} from "@/lib/string-template";

/**
 * Builds string templates off the main thread, so a large build does not
 * freeze the editor. Faker loads here, the first time a template asks for
 * mock data.
 */

export type StringBuildRequest = { id: number; text: string; copies: number };
export type StringBuildResponse = { id: number; outcome: BuildOutcome };

self.onmessage = async (event: MessageEvent<StringBuildRequest>) => {
  const { id, text, copies } = event.data;
  let outcome: BuildOutcome;
  try {
    const template = parseTemplate(text);
    const error = template.errors[0];
    if (error) {
      outcome = { ok: false, error };
    } else {
      const faker = template.mock
        ? (await import("@faker-js/faker/locale/en")).faker
        : null;
      outcome = buildTemplate(template, { copies, faker, now: new Date() });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    outcome = { ok: false, error: { start: 0, end: 0, message } };
  }
  self.postMessage({ id, outcome } satisfies StringBuildResponse);
};
