import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { TileKind } from "@infinite-tower/shared";
import { MOODS } from "../../../../src/visuals/mood/moods.js";
import { neutralToe } from "../../../../src/visuals/mood/toe.js";
import type { Rgb } from "../../../../src/visuals/regions/palette.js";
import { SMOOTH_GROUNDS, type GroundSpot, type SmoothGround } from "../../../../src/visuals/regions/smooth/grounds.js";
import { laidAt } from "../../../../src/visuals/regions/smooth/plaza.js";
import { lightsAt } from "../../../../src/visuals/sky/lights.js";

// A stone that's a true grey in the palette isn't one on screen: Highmere's shade is lit cool, and the tone mapper's toe
// takes the most from a dark colour's weakest channel, so grey kerbs drew violet at dusk and royal blue at night
// beside warm paving that drew grey. So a darker stone has to lean about as warm as the paving it lies in.
const HOURS = { noon: 0.5, dusk: 0.77, night: 0, dawn: 0.27 };

/** The colour drawn on flat ground, lit or in the sun's or moon's shadow (tone mapped, before the grade's curves). */
function drawn(c: Rgb, hour: number, shade: boolean): Rgb {
  const look = MOODS.hearth, l = lightsAt(look, hour), fill = l.fill.intensity * -l.fill.direction.y;
  const light = l.skyLight.diffuse.scale(l.skyLight.intensity + fill);
  if (!shade) light.addInPlace(l.body.diffuse.scale(l.body.intensity * Math.max(0, l.body.toLight.y)));
  light.clampToRef(0, 1, light);
  const lit = new Color3(c[0], c[1], c[2]).multiplyInPlace(light);
  const linear = (v: number) => v ** 2.2 * look.grade.exposure;
  const [r, g, b] = neutralToe([linear(lit.r), linear(lit.g), linear(lit.b)]).map((v) => Math.max(0, v) ** (1 / 2.2));
  return [r!, g!, b!];
}
/** How blue a colour is: its blue over its red, as a share of its brightest channel (below 0, warm). */
const blueness = ([r, g, b]: Rgb) => (b - r) / Math.max(r, g, b);
const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// A plaza 30 tiles square round a 6 × 6 fountain, and a hall of marble as wide.
const plaza = (x: number, z: number): TileKind =>
  x < 0 || z < 0 || x >= 30 || z >= 30 ? "cobbles" : x >= 12 && x < 18 && z >= 12 && z < 18 ? "fountain" : "paving";
const hall = (): TileKind => "marble";
const spotAt = (x: number, z: number, kindAt: GroundSpot["kindAt"]): GroundSpot =>
  ({ tx: Math.floor(x), tz: Math.floor(z), kindAt, theme: "kingdom" });

/** The mean colour painted where `pick` holds. */
function painted(ground: SmoothGround, kindAt: GroundSpot["kindAt"], pick: (x: number, z: number) => boolean): Rgb {
  const sum = [0, 0, 0];
  let n = 0;
  for (let x = 0.03; x < 30; x += 0.11) for (let z = 0.03; z < 30; z += 0.11) {
    if (kindAt(Math.floor(x), Math.floor(z)) === "fountain" || !pick(x, z)) continue;
    const c = ground(x, -z, spotAt(x, z, kindAt));
    for (let k = 0; k < 3; k++) sum[k]! += c[k]!;
    n++;
  }
  assert.ok(n > 100, `only ${n} points`);
  return [sum[0]! / n, sum[1]! / n, sum[2]! / n];
}
const part = (...parts: string[]) => (x: number, z: number) => parts.includes(laidAt(x, -z, spotAt(x, z, plaza)).part);
const square = (odd: boolean) => (x: number, z: number) => ((Math.floor(x) + Math.floor(-z)) % 2 !== 0) === odd;

const PAIRS: [string, Rgb, Rgb][] = [
  ["the kerb and the fountain's band against the paving",
    painted(SMOOTH_GROUNDS.paving, plaza, part("kerb", "band")), painted(SMOOTH_GROUNDS.paving, plaza, part("open"))],
  ["the hall's dark squares against its pale ones",
    painted(SMOOTH_GROUNDS.marble, hall, square(true)), painted(SMOOTH_GROUNDS.marble, hall, square(false))],
];

describe("Highmere's darker stones are drawn as stone at every hour", () => {
  for (const [name, dark, pale] of PAIRS) {
    test(`${name}: a step darker, and hardly bluer`, () => {
      for (const [hour, t] of Object.entries(HOURS)) for (const shade of [false, true]) {
        const a = drawn(dark, t, shade), b = drawn(pale, t, shade), at = `${hour}${shade ? ", in shade" : ""}`;
        assert.ok(blueness(a) - blueness(b) < 0.14, `${at}: blueness ${blueness(a).toFixed(2)} against ${blueness(b).toFixed(2)}`);
        assert.ok(luma(a) < luma(b) * 0.95, `${at}: no darker, ${luma(a).toFixed(2)} against ${luma(b).toFixed(2)}`);
      }
    });
  }
});
