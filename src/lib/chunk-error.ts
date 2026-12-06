/**
 * Messages browsers give when a lazily loaded part of the app (a code
 * chunk or its CSS) fails to download: Chromium / Electron, Safari,
 * Firefox, and Vite's CSS preload.
 */
const CHUNK_ERROR =
  /dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

/**
 * Whether `error` is a failed chunk download rather than a bug. It happens
 * when the network drops, or when the app was updated while this window
 * stayed open (the old chunk files are gone from the server). Retrying in
 * place can't fix it: the browser keeps the failed import, so only a reload
 * (which also fetches the new version) brings the part back.
 */
export function isChunkLoadError(error: unknown) {
  return error instanceof Error && CHUNK_ERROR.test(error.message);
}
