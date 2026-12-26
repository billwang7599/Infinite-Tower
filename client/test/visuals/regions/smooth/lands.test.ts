import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { TILES, type Theme, type TileKind } from "@infinite-tower/shared";
import { SMOOTH_THEMES } from "../../../../src/visuals/overworld/smooth.js";
import { MISTWOOD_PALETTE } from "../../../../src/visuals/regions/mistwood/tiles.js";
import { hexOf, rgbOf, type Rgb } from "../../../../src/visuals/regions/palette.js";
import type { GroundSpot } from "../../../../src/visuals/regions/smooth/grounds.js";
import { SMOOTH_GROUND_SETS } from "../../../../src/visuals/regions/smooth/themes.js";
import { landColour } from "../../../../src/visuals/overworld/plants/lawn.js";
import { REED_STAND } from "../../../../src/visuals/overworld/plants/grassForm.js";

const THEMES: Theme[] = ["kingdom", "grass-field", "mistwood", "quarry"];
const spot = (theme: Theme, kind: TileKind): GroundSpot => ({ tx: 0, tz: 0, kindAt: () => kind, theme });

/** The ground's average over a wide stretch, as 0-1 channels. */
function average(theme: Theme, kind: TileKind): Rgb {
  const paint = SMOOTH_GROUND_SETS[theme][kind], at = spot(theme, kind), sum = [0, 0, 0];
  let n = 0;
  for (let u = 0; u < 40; u += 0.37) {
    for (let v = 0; v < 40; v += 0.41) {
      const c = paint(u, v, at);
      sum[0]! += c[0]; sum[1]! += c[1]; sum[2]! += c[2]; n++;
    }
  }
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}
const channel = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (c: Rgb) => 0.2126 * channel(c[0]) + 0.7152 * channel(c[1]) + 0.0722 * channel(c[2]);
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe("the smooth look's wild places", () => {
  test("every place is painted smooth", () => {
    for (const t of THEMES) assert.ok(SMOOTH_THEMES.has(t), t);
  });

  test("every place paints every ground kind", () => {
    for (const t of THEMES) for (const k of Object.keys(TILES) as TileKind[]) assert.equal(typeof SMOOTH_GROUND_SETS[t][k], "function", `${t} ${k}`);
  });

  test("the quarry's floor is warm grey stone, not yellow or khaki", () => {
    const [r, g, b] = average("quarry", "grass"), hi = Math.max(r, g, b), lo = Math.min(r, g, b);
    assert.ok((hi - lo) / hi < 0.1, `too much colour: ${hexOf([r, g, b])}`);
    assert.ok(r >= b, `cold: ${hexOf([r, g, b])}`);
    assert.ok((r + g) / 2 - b < 0.05, `yellow: ${hexOf([r, g, b])}`);
  });

  test("the quarry's floor is the palest open ground: dug stone, brighter than the field's grass", () => {
    assert.ok(luminance(average("quarry", "grass")) > luminance(average("grass-field", "grass")) * 2);
  });

  test("Mistwood isn't painted darker by hand: its floor is about as bright as the Grass Field's", () => {
    const ratio = luminance(average("mistwood", "grass")) / luminance(average("grass-field", "grass"));
    assert.ok(ratio > 0.75 && ratio < 1.15, ratio.toFixed(2));
  });

  test("Mistwood's paths stand out from its floor by brightness, so they read at night", () => {
    const c = contrast(average("mistwood", "path"), average("mistwood", "grass"));
    assert.ok(c >= 1.4, c.toFixed(2));
  });

  test("tall grass stands out from short as much as before, in Mistwood and the quarry", () => {
    // Mistwood: the reeds' tips against the lawn, which wears its ground's colour, smooth vs the pixel look.
    const pixel = contrast(rgbOf(MISTWOOD_PALETTE.tall.light), rgbOf(MISTWOOD_PALETTE.grass.tip));
    const smooth = contrast(REED_STAND.tip, landColour("mistwood", 60, 0));
    assert.ok(smooth >= pixel, `${smooth.toFixed(2)} < ${pixel.toFixed(2)}`);
    // The quarry: the stand's ground against the floor's, smooth vs the pixel look's (#8a7f63 on #aea48d).
    const before = contrast(rgbOf("#8a7f63"), rgbOf("#aea48d"));
    const after = contrast(average("quarry", "tallGrass"), average("quarry", "grass"));
    assert.ok(after >= before, `${after.toFixed(2)} < ${before.toFixed(2)}`);
  });

  test("the rails, on their dark ballast, read darker than the floor beside them", () => {
    assert.ok(luminance(average("quarry", "path")) < luminance(average("quarry", "grass")));
  });
});
