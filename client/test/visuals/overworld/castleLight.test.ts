import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Vec3 } from "@infinite-tower/shared";
import { CASTLE_DIRECT, CASTLE_FILL } from "../../../src/visuals/overworld/buildings.js";
import { MOODS } from "../../../src/visuals/mood/moods.js";
import { RAMPS, rgbOf } from "../../../src/visuals/regions/palette.js";
import { lightsAt, type SkyLights } from "../../../src/visuals/sky/lights.js";
import { castleSunColor } from "../../../src/visuals/overworld/castleSun.js";

// The Castle Ward's walls are lit as Babylon's StandardMaterial lights them: the scene's ambient × the material's own,
// the sky's hemisphere, the sun and its fill, summed and clamped at 1 before the paint. With the town's ambient (1.2) a
// wall turned from the sun summed past 1 at noon, so it drew as bright as one in the sun: no shading, the stone pale.
type Rgb = [number, number, number];
const rgb = (c: Color3): Rgb => [c.r, c.g, c.b];
const unit = (v: Vec3) => { const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** Light on a face with normal `n`, before the clamp, channel by channel (shadows not counted). */
function faceLight(l: SkyLights, n: Vec3, ambientShare: number, directShare = CASTLE_DIRECT, sunOf = (c: Color3) => c): Rgb {
  const sky = rgb(l.skyLight.diffuse), ground = rgb(l.skyLight.ground), amb = rgb(l.ambient);
  const up = 0.5 * (1 + n.y), toSun = unit(l.body.toLight), toFill = unit({ x: -l.fill.direction.x, y: -l.fill.direction.y, z: -l.fill.direction.z });
  const sun = Math.max(0, dot(n, toSun)) * l.body.intensity, fill = Math.max(0, dot(n, toFill)) * l.fill.intensity;
  const body = rgb(l.body.sun ? sunOf(l.body.diffuse) : l.body.diffuse);
  return [0, 1, 2].map((k) => amb[k]! * ambientShare + directShare * (l.skyLight.intensity * (ground[k]! + (sky[k]! - ground[k]!) * up)
    + body[k]! * sun + sky[k]! * fill)) as Rgb;
}
const seen = (c: Rgb) => 0.2126 * Math.min(1, c[0]) + 0.7152 * Math.min(1, c[1]) + 0.0722 * Math.min(1, c[2]);

describe("the castle's walls in the day", () => {
  test("a wall turned from the sun stays under the light's clamp, so it reads darker than one in the sun", () => {
    for (let t = 0.4; t <= 0.601; t += 0.05) {
      const l = lightsAt(MOODS.hearth, t), s = l.body.toLight, flat = Math.hypot(s.x, s.z);
      const away = { x: -s.x / flat, y: 0, z: -s.z / flat }, toward = { x: s.x / flat, y: 0, z: s.z / flat };
      const shade = seen(faceLight(l, away, CASTLE_FILL)), lit = seen(faceLight(l, toward, CASTLE_FILL));
      assert.ok(shade <= 0.9 * lit, `at ${t.toFixed(2)}: shade ${shade.toFixed(2)} against ${lit.toFixed(2)} in the sun`);
    }
  });

  test("are painted a warm stone: in every tone red over green over blue", () => {
    for (const tone of ["light", "mid", "shade"] as const) {
      const [r, g, b] = rgbOf(RAMPS.castleWall[tone]);
      assert.ok(r > g && g > b, `${tone} ${RAMPS.castleWall[tone]}`);
    }
  });
});

// At night the moon, the sky light and the ambient summed past the clamp on a wall facing the moon, so it drew in its
// paint's own day colour, as bright as at noon, and where the moon's shadow fell only the night's blue sky was left:
// blue-violet patches on a day-lit wall.
describe("the castle's walls at night", () => {
  // At midnight: earlier and later (0.9 to 0.95, 0.05 to 0.1) the evening's lift of the sky light (lights.ts) still takes
  // a wall facing the moon to the clamp.
  test("a wall facing the moon stays under the clamp, lit by the moon's own colour", () => {
    for (const t of [0.98, 0, 0.02]) {
      const l = lightsAt(MOODS.hearth, t), s = l.body.toLight, flat = Math.hypot(s.x, s.z);
      const toward = { x: s.x / flat, y: 0, z: s.z / flat };
      const lit = seen(faceLight(l, toward, CASTLE_FILL));
      assert.ok(lit <= 0.95, `at ${t}: the moonlit wall ${lit.toFixed(2)}`);
    }
  });

  test("is darker in the moon than at noon in the sun", () => {
    const noon = lightsAt(MOODS.hearth, 0.5), night = lightsAt(MOODS.hearth, 0);
    const face = (l: SkyLights) => { const s = l.body.toLight, f = Math.hypot(s.x, s.z); return { x: s.x / f, y: 0, z: s.z / f }; };
    assert.ok(seen(faceLight(night, face(night), CASTLE_FILL)) < 0.95 * seen(faceLight(noon, face(noon), CASTLE_FILL)));
  });
});

// At dawn and dusk the low sun is a deep orange. A wall facing it squarely sums past the clamp and draws in its own paint,
// but one it lights at a slant (or through the thin light its shadow keeps) stays under the clamp and takes its colour:
// rust-orange brick, cut hard against the sand-coloured stone beside it, like another material.
describe("the castle's walls at dawn and dusk", () => {
  const paint = rgbOf(RAMPS.castleWall.mid);
  const redShare = (light: Rgb) => { const d = light.map((v, k) => Math.min(1, v) * paint[k]!); return d[0]! / d[2]!; };
  const slants = [0.05, 0.1, 0.2, 0.3, 0.45, 0.6];

  test("a wall the low sun lights at a slant is the same stone, not rust", () => {
    for (const t of [0.25, 0.27, 0.3, 0.7, 0.73, 0.77]) {
      const l = lightsAt(MOODS.hearth, t), s = unit(l.body.toLight), flat = Math.hypot(s.x, s.z);
      assert.ok(l.body.sun, `${t} is lit by the sun`);
      const side = { x: -s.z / flat, y: 0, z: s.x / flat }, away = { x: -s.x / flat, y: 0, z: -s.z / flat };
      for (const slant of slants) {
        // A wall turned `slant` (the cosine) toward the sun, its other side away from the fill.
        const a = Math.asin(slant), n = { x: side.x * Math.cos(a) + (-away.x) * slant, y: 0, z: side.z * Math.cos(a) + (-away.z) * slant };
        const share = redShare(faceLight(l, n, CASTLE_FILL, CASTLE_DIRECT, castleSunColor)), own = paint[0]! / paint[2]!;
        assert.ok(share <= 1.1 * own, `at ${t}, ${slant}: red over blue ${share.toFixed(2)} against the paint's ${own.toFixed(2)}`);
      }
    }
  });

  test("the noon sun lights the walls as it did", () => {
    for (const t of [0.46, 0.5, 0.54]) {
      const sun = lightsAt(MOODS.hearth, t).body.diffuse, calm = castleSunColor(sun);
      assert.deepEqual(rgb(calm).map((v) => v.toFixed(4)), rgb(sun).map((v) => v.toFixed(4)), `at ${t}`);
    }
  });
});
