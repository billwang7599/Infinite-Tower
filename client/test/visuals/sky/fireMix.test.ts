import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FIRE_LIGHT_ROOM, fireMix, fireShare, type Rgb } from "../../../src/visuals/sky/fireMix.js";
import { poolFalloff } from "../../../src/visuals/sky/lampFalloff.js";
import { capScale } from "../../../src/visuals/toon/cap.js";

const times = (a: Rgb, b: Rgb): Rgb => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const clamp1 = (a: Rgb): Rgb => [Math.min(1, a[0]), Math.min(1, a[1]), Math.min(1, a[2])];
const scale = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];
const peak = (c: Rgb) => Math.max(...c);

/** The quarry's pale grey-mauve floor, Grass Field's grass, the dusk sky's light (red near 1) and a campfire's colour. */
const floor: Rgb = [0.48, 0.45, 0.38];
const grass: Rgb = [0.22, 0.42, 0.1];
const dusk: Rgb = [0.97, 0.9, 0.86];
const moon: Rgb = [0.18, 0.2, 0.26];
const fireColour: Rgb = [1, 0.42, 0.13];
const STRENGTHS = [0.05, 0.25, 0.5, 1, 2, 3.5];

/** The light the sky gives a surface, as drawn today: the soft cap on it, then each channel clamped. */
const skyLight = (light: Rgb, base: Rgb) => clamp1(scale(light, capScale(peak(times(light, base)))));

/** How it was drawn before: the fire summed into the light, the soft cap on the sum, then each channel clamped. */
const before = (light: Rgb, fire: Rgb, base: Rgb): Rgb => times(skyLight([light[0] + fire[0], light[1] + fire[1], light[2] + fire[2]], base), base);

/** How it's drawn now: the sky's light as before (no fire in it), the fire mixed in after. */
const after = (light: Rgb, fire: Rgb, base: Rgb): Rgb => fireMix(skyLight(light, base), fire, base);

describe("a fire's light on scenery", () => {
  test("before, the dusk fire's red was clipped while its green added: green-yellow on the quarry floor", () => {
    const sky = before(dusk, [0, 0, 0], floor), lit = before(dusk, fireColour, floor);
    assert.ok(lit[1] / lit[0] > sky[1] / sky[0], "green gained on red");
  });

  test("at dusk on the quarry floor it warms toward the fire's own colour: never greener, blue never crushed", () => {
    const sky = after(dusk, [0, 0, 0], floor);
    for (const k of STRENGTHS) {
      const fire = scale(fireColour, k), lit = after(dusk, fire, floor), own = times(fire, floor);
      const tag = `fire ×${k}: ${lit.map((c) => c.toFixed(3))}`;
      // Each ratio lies between the sky-lit floor's and the fire's own: a mix of the two hues, no third.
      for (const [a, b] of [[1, 0], [2, 0], [2, 1]] as const) {
        const r = lit[a] / lit[b];
        assert.ok(r <= sky[a] / sky[b] + 1e-9 && r >= own[a] / own[b] - 1e-9, `${tag} channel ${a}/${b}`);
      }
      // Never darker than the floor without it, and never past the soft cap's ceiling.
      assert.ok(peak(lit) >= peak(sky) - 1e-9 && peak(lit) <= 0.9 + 1e-9, tag);
    }
  });

  test("a strong fire lights a surface only a little past its own picture, as the old clamp did: no glaring blob", () => {
    for (const base of [floor, grass])
      for (const light of [dusk, moon])
        for (const k of STRENGTHS) {
          const lit = after(light, scale(fireColour, k), base);
          lit.forEach((v, c) => assert.ok(v <= base[c]! * (1 + FIRE_LIGHT_ROOM) + 1e-9, `×${k} channel ${c}`));
        }
  });

  test("where the old clamp hid a fire's red, it adds no more light than the old clamp showed: the glow keeps its size", () => {
    const lum = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const sunset: Rgb = [1.35, 1.1, 0.8];
    for (const base of [floor, grass])
      for (const light of [dusk, sunset])
        for (const k of [0.1, 0.3, 0.6]) {
          const fire = scale(fireColour, k), sky = after(light, [0, 0, 0], base);
          const clamped = skyLight(light, base);
          const shown = lum(times(clamped.map((c, i) => Math.min(c + fire[i]!, 1) - c) as unknown as Rgb, base)), added = lum(after(light, fire, base)) - lum(sky);
          assert.ok(added <= shown * 1.02 + 1e-4, `×${k} on ${base}: added ${added.toFixed(4)} > shown ${shown.toFixed(4)}`);
        }
  });

  test("where nothing clips, a fire's light is its own, toned down: the same hue, never brighter than before", () => {
    for (const base of [floor, grass])
      for (const k of [0.05, 0.2]) {
        const fire = scale(fireColour, k), a = after(moon, fire, base), b = before(moon, fire, base), sky = after(moon, [0, 0, 0], base);
        a.forEach((v, c) => assert.ok(v <= b[c]! + 1e-9 && v >= sky[c]! - 1e-9, `×${k} channel ${c}`));
        // What it adds is the fire's own colour (× the picture), paled toward yellow only as far as the strong glow's
        // rule takes it: never redder, never past its square root.
        const add = a.map((v, c) => v - sky[c]!), own = fire;
        const ownRatio = (own[1] * base[1]) / (own[0] * base[0]), paleRatio = (Math.sqrt(own[1] / own[0]) * base[1]) / base[0];
        if (add[0]! > 1e-6) assert.ok(add[1]! / add[0]! >= ownRatio - 1e-6 && add[1]! / add[0]! <= paleRatio + 1e-6, `×${k} hue`);
      }
  });

  test("at night a strong fire's heart is a mix of moonlight and the fire's hue, not clipped to yellow", () => {
    const fire = scale(fireColour, 3.5), lit = after(moon, fire, floor), old = before(moon, fire, floor);
    const sky = after(moon, [0, 0, 0], floor), own = times(fire, floor);
    for (const [a, b] of [[1, 0], [2, 0]] as const) {
      const r = lit[a] / lit[b];
      assert.ok(r <= sky[a] / sky[b] + 1e-9 && r >= own[a] / own[b] - 1e-9, `channel ${a}/${b}`);
    }
    assert.ok(lit[1] / lit[0] < old[1] / old[0], "less yellow than the old clipped heart");
  });

  test("with no fire light, the pixel is exactly as before, at every hour", () => {
    const pale: Rgb = [0.86, 0.82, 0.72];
    for (const light of [dusk, moon, [1.3, 1.2, 1.05], [0.9, 0.7, 0.6]] as Rgb[])
      for (const base of [floor, pale, grass]) assert.deepEqual(after(light, [0, 0, 0], base), before(light, [0, 0, 0], base));
  });

  // A campfire (its light: the fire's colour × 3, falling off as lampFalloff.ts's pool) on the open ground of a dark
  // night, moonlit or in the moon's shadow, and of a bright one (Grass Field's night before it was darkened).
  const darkNight: Rgb = [0.53, 0.57, 0.68], nightShade: Rgb = [0.31, 0.33, 0.39], brightNight: Rgb = [0.88, 0.94, 1];
  const path: Rgb = [0.45, 0.33, 0.22], stone: Rgb = [0.62, 0.6, 0.56];
  const lum = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  /** How much the campfire brightens a surface at `x` of its reach, as a share of the night's own light there. */
  const gain = (light: Rgb, base: Rgb, x: number) =>
    lum(after(light, times(scale(fireColour, 3 * poolFalloff(x)), base), base)) / lum(after(light, [0, 0, 0], base)) - 1;

  test("at night a campfire lights a pool that fades from its heart, never a flat disc to the edge of its reach", () => {
    for (const light of [darkNight, nightShade])
      for (const base of [grass, path, stone]) {
        const g = [0, 0.2, 0.4, 0.6, 0.8].map((x) => gain(light, base, x));
        const tag = `${light} on ${base}: ${g.map((v) => v.toFixed(3))}`;
        // The raw light is nearly flat round the flame, so the heart may be too; past it, it keeps falling.
        for (let i = 2; i < g.length; i++) assert.ok(g[i]! <= 0.9 * g[i - 1]!, tag);
        assert.ok(g[1]! <= g[0]! && g[3]! <= 0.6 * g[0]!, tag);
      }
  });

  test("on moonlit ground a campfire's heart lifts it by about half its own light at most", () => {
    for (const light of [darkNight, brightNight])
      for (const base of [grass, path, stone]) {
        const g = gain(light, base, 0);
        assert.ok(g <= 0.6, `${light} on ${base}: +${(100 * g).toFixed(0)}%`);
      }
  });

  test("most of the way to the edge of its reach, a campfire leaves a hint at most", () => {
    for (const light of [darkNight, nightShade])
      for (const base of [grass, path, stone]) {
        const g = gain(light, base, 0.8);
        assert.ok(g <= 0.06, `${light} on ${base}: +${(100 * g).toFixed(1)}%`);
      }
  });

  test("by the flame a strong glow pales toward yellow, as bright light does: the ground warms, never dyed red", () => {
    for (const light of [darkNight, nightShade])
      for (const base of [path, stone]) {
        // The fire as passed here (× the picture) lights × the picture again: its own green over red is this.
        const sky = after(light, [0, 0, 0], base), own = times(times(fireColour, base), base);
        const heart = after(light, times(scale(fireColour, 3 * poolFalloff(0.1)), base), base);
        const add = heart.map((v, c) => v - sky[c]!);
        assert.ok(add[1]! / add[0]! >= 1.25 * (own[1] / own[0]), `${light} on ${base}: green/red ${(add[1]! / add[0]!).toFixed(3)}`);
        assert.ok(add[1]! / add[0]! < sky[1]! / sky[0]!, "still warmer than the night");
      }
  });

  test("in a dark wood or the moon's shadow the pool ends where it ends on a moonlit field, and adds no more light", () => {
    const darkWood: Rgb = [0.15, 0.17, 0.22];
    const added = (light: Rgb, base: Rgb, x: number) =>
      lum(after(light, times(scale(fireColour, 3 * poolFalloff(x)), base), base)) - lum(after(light, [0, 0, 0], base));
    for (const dark of [darkWood, nightShade])
      for (const base of [grass, path, stone])
        for (const x of [0, 0.2, 0.4, 0.6, 0.7, 0.8, 0.9]) {
          const tag = `${dark} on ${base} at ${x}`;
          if (gain(darkNight, base, x) === 0) assert.equal(gain(dark, base, x), 0, tag);
          assert.ok(added(dark, base, x) <= 1.1 * added(darkNight, base, x) + 1e-9, tag);
        }
  });

  test("the pool's rim eases out: on a dark wood's floor no edge where the glow starts", () => {
    const wood: Rgb = [0.47, 0.54, 0.6], moss: Rgb = [0.16, 0.24, 0.15], step = 0.01;
    const g = Array.from({ length: 100 }, (_, i) => gain(wood, moss, i * step));
    const last = g.reduce((at, v, i) => (v > 0 ? i : at), -1), slope = (i: number) => (g[i - 1]! - g[i + 1]!) / (2 * step);
    const steepest = Math.max(...g.slice(1, -1).map((_, i) => slope(i + 1)));
    assert.ok(slope(last - 1) < 0.3 * steepest, `at its end ${slope(last - 1).toFixed(2)}, steepest ${steepest.toFixed(2)}`);
  });

  test("the plugins that read the light afterwards (grass, crowns, wet ground) get the fire as drawn, not its raw light", () => {
    for (const light of [darkNight, nightShade, dusk])
      for (const base of [grass, stone])
        for (const x of [0, 0.4, 0.8]) {
          const fire = times(scale(fireColour, 3 * poolFalloff(x)), base), k = fireShare(skyLight(light, base), fire, base);
          const added = lum(after(light, fire, base)) - lum(after(light, [0, 0, 0], base));
          assert.ok(k >= 0 && k <= 1, `share ${k}`);
          // That share of the fire, lit on the picture, is about what was drawn (the soft caps aside).
          assert.ok(lum(times(scale(fire, k), base)) >= added - 1e-6, `${light} ${base} ${x}`);
          assert.ok(lum(times(scale(fire, k), base)) <= Math.max(added * 1.5, 1e-4), `${light} ${base} ${x}`);
        }
  });
});
