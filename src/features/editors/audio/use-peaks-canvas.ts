import * as React from "react";

/**
 * Draws a sound's loudness outline (`stripPeaks`) as mirrored bars on a
 * canvas that fills its wrapper — the whole sound, or the slice from `from`
 * to `to` (fractions of its length, 0–1). Redraws when the wrapper is
 * resized, the slice changes or the theme flips (`isDark`); bars use the
 * `--app-accent` token. Shared by the clip blocks on the track and the
 * trim strip in the clip panel.
 *
 * @returns Refs for the wrapper (measured) and the canvas (drawn on).
 */
export function usePeaksCanvas(
  peaks: Float32Array,
  from: number,
  to: number,
  isDark: boolean,
) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = React.useState(0);

  React.useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.round(entry.contentRect.width)),
    );
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  React.useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !width) return;
    const height = canvas.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle =
      getComputedStyle(canvas).getPropertyValue("--app-accent").trim() ||
      "#6366f1";
    const first = Math.max(0, from) * peaks.length;
    const span =
      Math.max(0, Math.min(1, to) - Math.max(0, from)) * peaks.length;
    const mid = height / 2;
    const BAR = 2;
    for (let x = 0; x < width; x += BAR + 1) {
      const a = Math.floor(first + (x / width) * span);
      const b = Math.max(a + 1, Math.floor(first + ((x + BAR) / width) * span));
      let max = 0;
      for (let i = a; i < b && i < peaks.length; i++) {
        if (peaks[i] > max) max = peaks[i];
      }
      const h = Math.max(1, max * (height - 2));
      ctx.fillRect(x, mid - h / 2, BAR, h);
    }
  }, [peaks, from, to, width, isDark]);

  return { wrapRef, canvasRef };
}
