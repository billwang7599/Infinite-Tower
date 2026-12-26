import type { TileKind } from "@infinite-tower/shared";
import { landPatch } from "../../overworld/landNoise.js";
import { noiseAt, patchAt } from "../../overworld/paint/field.js";
import { smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, scaleRgb, tone, type Rgb } from "../palette.js";
import { courseStone, flagstone } from "../smooth/stones.js";
import {
  earthAt, JOINT_TONE, pebbles, SMOOTH_GROUNDS, stoneColour, type GroundSpot, type SmoothGround,
} from "../smooth/grounds.js";

/**
 * The Old Quarry in the smooth look: pale dug stone. The floor is stone dust over bedrock that shows through in big
 * flat slabs, a little gravel, the rails laid on their ballast. Warm grey, never yellow: the wild stone's ramp drawn
 * a little toward the castle stone's cooler grey, as the dusty light warms it again.
 */

/** Lighter than the wild grounds' exposure: dug stone is the palest open ground there is. */
const EXPOSURE = 0.86;
const COOL_SHARE = 0.42;

/** A tone of the quarry's stone, as laid. */
export const quarryTone = (t: number): Rgb =>
  scaleRgb(mixRgb(tone(RAMPS.wildStone, t), tone(RAMPS.castleStone, t), COOL_SHARE), EXPOSURE);

/** Broad soft patches over the dust, on the land's own patches (landNoise.ts): warmer where it lies thick and
 * sunlit, with a touch of the earth's own buff in it, cooler and deeper grey in the hollows, so the floor isn't one
 * flat pale grey. */
const DUST_PATCH = { warm: 0.7, cool: 0.8, buff: 0.06 };

const dustAt = (u: number, v: number, lift = 0): Rgb => {
  const big = patchAt(u * 0.08 + 1.9, v * 0.08 + 6.1), mid = patchAt(u * 0.4 + 3.7, v * 0.4 + 2.4);
  const stroke = noiseAt(u * 2.8 + 0.7, v * 1.3 + 5.2) - 0.5;
  const t = 0.15 + lift + big * 0.6 + mid * 0.28 + stroke * 0.08, land = landPatch(u, -v);
  const warm = scaleRgb(mixRgb(tone(RAMPS.wildStone, t + 0.3), tone(RAMPS.earth, t + 0.55), DUST_PATCH.buff), EXPOSURE);
  const cool = scaleRgb(tone(RAMPS.castleStone, t - 0.55), EXPOSURE);
  const base = mixRgb(quarryTone(t), warm, smoothstep(0.48, 0.66, land) * DUST_PATCH.warm);
  return mixRgb(base, cool, smoothstep(0.47, 0.28, land) * DUST_PATCH.cool);
};

/**
 * The floor's loose gravel: only in drifts (a slow patch decides where), rarer, and laid half into the dust, so the
 * chips read as grit underfoot, not as a stamp repeated over the whole floor. The pebbles' own sizes and spots vary.
 */
const gravel = (u: number, v: number, base: Rgb, chance: number): Rgb => {
  const drift = smoothstep(0.45, 0.85, patchAt(u * 0.19 + 4.4, v * 0.19 + 7.7));
  if (drift <= 0) return base;
  return mixRgb(base, pebbles(u, v, base, chance * drift, RAMPS.wildStone, 101), 0.45);
};

/** Bedrock through the dust: big flat slabs, paler, with a soft dark seam; only where the dust lies thin. */
const floorAt = (u: number, v: number, lift = 0): Rgb => {
  const dust = dustAt(u, v, lift);
  const bare = smoothstep(0.12, 0.26, patchAt(u * 0.13 + 8.3, v * 0.13 + 0.6));
  if (bare <= 0) return gravel(u, v, dust, 0.06);
  const hit = flagstone(u, v, 1.9, 103);
  const slab = quarryTone(0.45 + (hit.id - 0.5) * 0.3 + patchAt(u * 0.3, v * 0.3) * 0.25);
  const seam = 1 - smoothstep(0.01, 0.09, hit.inside);
  const rock = mixRgb(slab, quarryTone(-0.4), seam * 0.45);
  return gravel(u, v, mixRgb(dust, rock, bare), 0.03);
};

const grass: SmoothGround = (u, v) => floorAt(u, v);

/** The rubble tiles: the floor strewn with more chips. */
const chips: SmoothGround = (u, v) => pebbles(u, v, dustAt(u, v, -0.05), 0.3, RAMPS.wildStone, 107);

/** Under the scrub: dry dark earth among the stone, so the pale stalks over it read as one stand. */
const tallGrass: SmoothGround = (u, v) =>
  mixRgb(earthAt(u, v, -0.75), quarryTone(-0.9 + patchAt(u * 0.3, v * 0.3) * 0.3), 0.5);

const isRail = (k: TileKind | null) => k === "path" || k === "cart";

/** The rails: a ballast bed, sleepers across it, two iron rails, all soft-edged, over the floor. */
const rails: SmoothGround = (u, v, at: GroundSpot) => {
  const base = dustAt(u, v);
  const across = isRail(at.kindAt(at.tx - 1, at.tz)) || isRail(at.kindAt(at.tx + 1, at.tz));
  const along = isRail(at.kindAt(at.tx, at.tz - 1)) || isRail(at.kindAt(at.tx, at.tz + 1)) || !across;
  let c = base;
  for (const [on, side, run] of [[along, u, v], [across, v, u]] as const) {
    if (!on) continue;
    const f = side - Math.floor(side) - 0.5;
    const bed = 1 - smoothstep(0.28, 0.34, Math.abs(f));
    c = mixRgb(c, pebbles(u, v, quarryTone(-0.35 + patchAt(u * 0.5, v * 0.5) * 0.3), 0.35, RAMPS.wildStone, 109), bed);
    const s = run * 4 - Math.floor(run * 4);
    const sleeper = (smoothstep(0.08, 0.13, s) - smoothstep(0.36, 0.41, s)) * (1 - smoothstep(0.36, 0.4, Math.abs(f)));
    c = mixRgb(c, tone(RAMPS.wood, -0.55 + (s < 0.2 ? 0.3 : 0)), sleeper);
    const rail = 1 - smoothstep(0.018, 0.034, Math.min(Math.abs(f + 0.22), Math.abs(f - 0.22)));
    const shine = 1 - smoothstep(0.004, 0.012, Math.min(Math.abs(f + 0.215), Math.abs(f - 0.225)));
    c = mixRgb(mixRgb(c, tone(RAMPS.iron, -0.2), rail), tone(RAMPS.iron, 0.9), shine * 0.6);
  }
  return c;
};

/** The pools' bed: pale stone and gravel under clear water. */
const pool: SmoothGround = (u, v) =>
  pebbles(u, v, quarryTone(-0.35 + patchAt(u * 0.3, v * 0.3) * 0.5), 0.25, RAMPS.wildStone, 111);

const CUT = { heights: [0.9, 1.1, 1], minLength: 1.2, spanLength: 1.1, radius: 0.08, seed: 13 } as const;

/** Round the cut faces and the huts: big squared blocks laid flat, joints in their own shade. */
const cut: SmoothGround = (u, v) => {
  const hit = courseStone(u, v, CUT);
  const c = stoneColour(hit, RAMPS.wildStone, 0.05 + patchAt(u * 0.1, v * 0.1) * 0.4, 0.35, 0.03, 0.08);
  return mixRgb(c, quarryTone(JOINT_TONE * 0.2), COOL_SHARE * 0.6);
};

export const QUARRY_GROUNDS: Record<TileKind, SmoothGround> = {
  ...SMOOTH_GROUNDS, grass, flowers: chips, tallGrass, path: rails, cart: rails, crane: grass, tree: grass, rock: grass,
  water: pool, cutStone: cut, ruinFloor: cut, ruinWall: cut,
};

/** The quarry's grounds whose edge wanders into the next (not the rails: they're laid). */
export const QUARRY_SOFT: readonly SmoothGround[] = [grass, chips, tallGrass, pool];
