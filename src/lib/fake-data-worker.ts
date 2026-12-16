import {
  type FakeColumn,
  type FakeFormat,
  generateFake,
} from "@/lib/fake-data";

/**
 * Generates fake rows (CSV or JSON) off the main thread, so making 50,000
 * rows does not freeze the app. Faker loads here, never on the main
 * thread. Requests run one at a time, in order.
 */

export type FakeRequest = {
  id: number;
  columns: FakeColumn[];
  rows: number;
  format: FakeFormat;
};
export type FakeResponse =
  | { id: number; type: "progress"; done: number }
  | { id: number; type: "done"; text: string }
  | { id: number; type: "error"; message: string };

const post = (message: FakeResponse) => self.postMessage(message);

let queue = Promise.resolve();

self.onmessage = (event: MessageEvent<FakeRequest>) => {
  const { id, columns, rows, format } = event.data;
  queue = queue.then(async () => {
    try {
      let last = 0;
      const text = await generateFake(columns, rows, format, (done) => {
        // A report per ~5%: enough for a progress bar, not a flood.
        if (done - last >= 0.05 || done === 1) {
          last = done;
          post({ id, type: "progress", done });
        }
      });
      post({ id, type: "done", text });
    } catch (error) {
      post({ id, type: "error", message: String(error) });
    }
  });
};
