/**
 * The size nearest `wantedPx` at which a `cells` wide drawing's every pixel is a whole number of the screen's, at least
 * one. `zoom` is the CSS zoom it stands in.
 */
export function wholePixels(cells: number, wantedPx: number, pixelRatio: number, zoom = 1): number {
  const shown = pixelRatio * zoom;
  return (Math.max(1, Math.round((wantedPx * shown) / cells)) * cells) / shown;
}
