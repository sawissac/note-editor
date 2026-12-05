/**
 * Uniform integer in [0, max) from the platform CSPRNG, for `.random` files
 * and the palette's `:random`. `max` must be 1…2³².
 */
export function randomIndex(max: number) {
  // Rejection sampling keeps the draw unbiased for any `max`.
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}
