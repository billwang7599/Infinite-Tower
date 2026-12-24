import type { Theme, TileKind } from "@infinite-tower/shared";
import { landPatch } from "../../overworld/landNoise.js";
import { noiseAt, patchAt } from "../../overworld/paint/field.js";
import { hash2, smoothstep } from "../../overworld/paint/noise.js";
import { mixRgb, RAMPS, scaleRgb, tone, type Ramp, type Rgb } from "../palette.js";
import { marble } from "./hall.js";
import { laidAt, quarryOf } from "./plaza.js";
import { cobble, courseStone, flagstone, type StoneHit } from "./stones.js";

/**
 * The smooth look's grounds, painted as soft colour over the world: each is a colour at a point (world tiles, `v`
 * growing southward so a stone's top edge is its north one), from the palette's ramps only. Surfaces stay quiet: big
 * soft patches, then the pieces (stones, boards), then a rare accent; joints are the surface's own shade.
 */
export interface GroundSpot {
  /** The tile the point is in, and the ground kind of any tile (null off the map). */
  tx: number;
  tz: number;
  kindAt(x: number, z: number): TileKind | null;
  theme: Theme;
}

export type SmoothGround = (u: number, v: number, at: GroundSpot) => Rgb;

export const JOINT_TONE = -0.8;

/**
 * The ramps are colours before lighting; under the scene's sun, moon and grade the open ground reads a step too
 * bright and green beside the town's stone, so wild grounds (grass, earth, the bed) are laid darker and a little less
 * saturated than their ramp, laid ones (stone, boards) barely darker.
 */
export const EXPOSURE = { wild: 0.66, wildSaturation: 0.85, laid: 0.94 };

/** A wild ground's tone, as laid (see EXPOSURE). */
export function wildTone(r: Ramp, t: number): Rgb {
  const c = tone(r, t), grey = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, k = EXPOSURE.wildSaturation;
  return [(grey + (c[0] - grey) * k) * EXPOSURE.wild, (grey + (c[1] - grey) * k) * EXPOSURE.wild, (grey + (c[2] - grey) * k) * EXPOSURE.wild];
}

/** A laid ground's tone, as laid. */
export const laidTone = (r: Ramp, t: number): Rgb => scaleRgb(tone(r, t), EXPOSURE.laid);

/** A laid stone's colour: its own tone, a soft joint in the ramp's shade, a lit top edge and a shaded foot. */
export function stoneColour(hit: StoneHit, r: Ramp, base: number, spread: number, joint: number, bevel: number): Rgb {
  const own = base + (hit.id - 0.5) * spread;
  const solid = smoothstep(joint * 0.3, joint * 1.4, hit.inside);
  const rim = 1 - smoothstep(joint, joint + bevel, hit.inside);
  const t = own + rim * (hit.edgeY < 0 ? 0.28 : -0.22);
  return laidTone(r, JOINT_TONE + (t - JOINT_TONE) * solid);
}

/**
 * A meadow's broad tone: sunlit swells lean warm yellow-green, hollows cool and deeper, on the land's own patches
 * (landNoise.ts), the ones the ground shader and the blades' colour follow too, so turf and grass agree; the sunlit
 * swells are what make a noon read sunny. `meadow` false: the plain lawn (a wood's floor, which its mood colours).
 */
export const MEADOW = { warm: 0.85, cool: 0.75 };

/** A ramp's shade, mid and light through `as`, a straight-line map of colours, so a tone is one step between two of
 * them: this is the ground painted most, point by point as you walk, and a slow one holds a frame. */
const ends = (as: (t: number) => Rgb) => ({ shade: as(-1), mid: as(0), light: as(1) });
type Ends = ReturnType<typeof ends>;
const LAWN = ends((t) => wildTone(RAMPS.grass, t)), PINE = ends((t) => wildTone(RAMPS.pine, t));
const LEAF = ends((t) => scaleRgb(tone(RAMPS.leaves, t), EXPOSURE.wild));
const GOLD = ends((t) => scaleRgb(tone(RAMPS.gold, t), EXPOSURE.wild));
const channelAt = (e: Ends, t: number, c: 0 | 1 | 2) =>
  (t >= 0 ? e.mid[c] + (e.light[c] - e.mid[c]) * t : e.mid[c] - (e.shade[c] - e.mid[c]) * t);

function meadowAt(t: number, sun: number, hollow: number, c: 0 | 1 | 2): number {
  let v = channelAt(LAWN, t, c);
  if (sun > 0) {
    const leaf = channelAt(LEAF, t + 0.2, c);
    v += (leaf + (channelAt(GOLD, t, c) - leaf) * 0.08 - v) * sun;
  }
  if (hollow > 0) {
    const low = channelAt(LAWN, t - 0.45, c);
    v += (low + (channelAt(PINE, t - 0.2, c) - low) * 0.65 - v) * hollow;
  }
  return v;
}

export const grassAt = (u: number, v: number, lift = 0, meadow = true): Rgb => {
  const big = patchAt(u * 0.09, v * 0.09), mid = patchAt(u * 0.45 + 3.1, v * 0.45 + 8.2);
  // Brush strokes: stretched noise, a little finer one way than the other.
  const stroke = noiseAt(u * 3.2 + 1.7, v * 1.4 + 4.4) - 0.5;
  const t = 0.05 + lift + big * 0.75 + mid * 0.35 + stroke * 0.12;
  let sun = 0, hollow = 0;
  if (meadow) {
    const land = landPatch(u, -v);
    sun = smoothstep(0.48, 0.7, land) * MEADOW.warm;
    hollow = smoothstep(0.46, 0.24, land) * MEADOW.cool;
  }
  return [meadowAt(t, sun, hollow, 0), meadowAt(t, sun, hollow, 1), meadowAt(t, sun, hollow, 2)];
};

const grass: SmoothGround = (u, v) => grassAt(u, v);

/** Under flowers: the meadow, a step lighter. The blooms are the clumps standing in it (smallArt.ts): petals painted
 * here as well read as a grey smudge of specks from the camera. */
const flowers: SmoothGround = (u, v) => grassAt(u, v, 0.06);

/** Under tall grass: a deep, even green (never brown), so the bright blades over it read as one stand. */
const tallGrass: SmoothGround = (u, v) =>
  mixRgb(wildTone(RAMPS.grass, -0.45 + patchAt(u * 0.3, v * 0.3) * 0.3), wildTone(RAMPS.leaves, -0.2), 0.4);

export function pebbles(u: number, v: number, base: Rgb, chance: number, stone: Ramp, seed: number): Rgb {
  const cell = 0.3, gx = Math.floor(u / cell), gy = Math.floor(v / cell);
  if (hash2(gx, gy, seed) > chance) return base;
  const cx = (gx + 0.3 + hash2(gx, gy, seed + 1) * 0.4) * cell, cy = (gy + 0.3 + hash2(gx, gy, seed + 2) * 0.4) * cell;
  const r = 0.035 + hash2(gx, gy, seed + 3) * 0.03, d = Math.hypot((u - cx) * 0.85, v - cy);
  // A soft shadow under the pebble's foot, then the pebble, lit on top.
  const shadow = (1 - smoothstep(r * 0.8, r * 1.5, Math.hypot(u - cx, v - cy - r * 0.35))) * 0.25;
  const shaded = mixRgb(base, wildTone(stone, -1), shadow);
  const lit = wildTone(stone, 0.2 - (v - cy) / r * 0.5);
  return mixRgb(shaded, lit, 1 - smoothstep(r * 0.7, r, d));
}

export const earthAt = (u: number, v: number, lift = 0): Rgb =>
  wildTone(RAMPS.earth, lift + patchAt(u * 0.18, v * 0.18) * 0.7 + (noiseAt(u * 2.6, v * 1.2) - 0.5) * 0.18);

/** In Highmere the earth is trodden and pale with stone dust: its walled training yard gets only the night's blue sky
 * light, and the wild's dark brown earth went black under it. */
const townEarthAt = (u: number, v: number): Rgb => mixRgb(earthAt(u, v, YARD.lift), laidTone(RAMPS.paleStone, -0.2), YARD.dust);
const YARD = { lift: 0.7, dust: 0.5 };

const path: SmoothGround = (u, v, at) =>
  pebbles(u, v, at.theme === "kingdom" ? townEarthAt(u, v) : earthAt(u, v, 0.1), 0.07, RAMPS.wildStone, 61);

const riverbed: SmoothGround = (u, v) => {
  const mud = mixRgb(wildTone(RAMPS.earth, -0.7 + patchAt(u * 0.3, v * 0.3) * 0.6), wildTone(RAMPS.wildStone, -0.6), 0.45);
  return pebbles(u, v, mud, 0.22, RAMPS.wildStone, 71);
};

const PAVING = { heights: [0.62, 0.7, 0.66], minLength: 0.85, spanLength: 0.8, radius: 0.09, seed: 5 } as const;

/**
 * Highmere's paving, laid as a designed floor (plaza.ts): big pale cut stones in courses, a stone here and there from
 * another quarry, a kerb of cool grey stone along its edges, rings round a fountain inside a band of the kerb's stone,
 * and a walk worn smooth and pale round it. Quiet: tone steps, never noise.
 */
const paving: SmoothGround = (u, v, at) => {
  const laid = laidAt(u, v, at), patch = patchAt(u * 0.07, v * 0.07) * 0.5;
  if (laid.part === "kerb" || laid.part === "band") return stoneColour(laid.hit, RAMPS.castleStone, -0.05 + patch * 0.4, 0.3, 0.026, 0.06);
  if (laid.part === "ring") return stoneColour(laid.hit, RAMPS.paleStone, 0.18 + patch, 0.36, 0.026, 0.06);
  const hit = courseStone(u, v, PAVING), stone = quarryOf(hit.id);
  // A worn walk: the stones polished paler, their joints filled and soft.
  const worn = { ...hit, inside: hit.inside + laid.wear * 0.02 };
  return stoneColour(worn, stone.ramp, 0.02 + stone.lift + patch + laid.wear * 0.3, 0.42 * (1 - laid.wear * 0.5), 0.028, 0.07);
};

/** The side streets: smaller rounded cobbles, a step darker than the paving so the main ways read. */
const cobbles: SmoothGround = (u, v) => {
  const hit = cobble(u, v, 0.36, 11);
  return stoneColour(hit, RAMPS.paleStone, -0.3 + patchAt(u * 0.08, v * 0.08) * 0.5, 0.45, 0.03, 0.08);
};

const flagstones: SmoothGround = (u, v) => {
  const hit = flagstone(u, v, 0.8, 21);
  return stoneColour(hit, RAMPS.wildStone, 0.1 + patchAt(u * 0.1, v * 0.1) * 0.5, 0.5, 0.03, 0.08);
};


const carpet: SmoothGround = (u, v, at) => {
  const fx = u - Math.floor(u);
  const edge = at.kindAt(at.tx - 1, at.tz) !== "carpet" ? fx : at.kindAt(at.tx + 1, at.tz) !== "carpet" ? 1 - fx : 1;
  const band = smoothstep(0.1, 0.13, edge) - smoothstep(0.2, 0.23, edge);
  const base = tone(RAMPS.clothRed, -0.1 + (noiseAt(u * 1.5, v * 6) - 0.5) * 0.15);
  const rim = edge < 0.1 ? tone(RAMPS.gold, 0) : null;
  return rim ?? mixRgb(base, tone(RAMPS.gold, 0.1), band);
};

const planks: SmoothGround = (u, v, at) => {
  // Boards lie across the way: a bridge walked east-west has its boards running north-south.
  const eastWest = at.kindAt(at.tx - 1, at.tz) !== "water" || at.kindAt(at.tx + 1, at.tz) !== "water";
  const across = eastWest ? u : v, along = eastWest ? v : u, w = 0.3, k = Math.floor(across / w), f = across / w - k;
  const seam = smoothstep(0.02, 0.1, f) * smoothstep(0.02, 0.1, 1 - f);
  const grain = (noiseAt(across * 2 + k * 3.1, along * 0.5) - 0.5) * 0.3;
  return laidTone(RAMPS.wood, JOINT_TONE * 0.9 + ((hash2(k, 0, 51) - 0.5) * 0.4 + grain + 0.1 - JOINT_TONE * 0.9) * seam);
};

/**
 * The summoning pad: one dressed slab, carved crisp. A kerb with a chamfered edge (lit on its north and west faces,
 * shaded south and east) and a cut groove inside it; the field quiet stone; an inlaid ring with a second, finer one
 * inside it and eight notches between them, in the rune's colour (gold in Highmere, sky-blue out here), each line with
 * a faint glow round it. Every edge is a sharp step of a texel or two: under the shimmer it must read as carved, not
 * soft. Out here the stone is weathered field stone, a step darker so the shimmer doesn't wash it out.
 */
const PAD = { kerb: 0.26, chamfer: 0.08, groove: 0.03, ring: 0.6, inner: 0.5, line: 0.036, notch: 0.06, glow: 0.16 };

const pad: SmoothGround = (u, v, at) => {
  const run = (dx: number, dz: number) => {
    let n = 0;
    while (n < 8 && at.kindAt(at.tx + dx * (n + 1), at.tz + dz * (n + 1)) === "pad") n++;
    return n;
  };
  const x0 = at.tx - run(-1, 0), x1 = at.tx + run(1, 0) + 1, z0 = at.tz - run(0, -1), z1 = at.tz + run(0, 1) + 1;
  const wx = u, wz = -v, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  const dx = hx - Math.abs(wx - cx), dz = hz - Math.abs(wz - cz), edge = Math.min(dx, dz);
  const town = at.theme === "kingdom", stone = town ? RAMPS.paleStone : RAMPS.wildStone;
  const crisp = (w: number, d: number) => 1 - smoothstep(w - 0.012, w + 0.012, d);
  // The chamfer faces the way its side does: north and west catch the light, south and east are in shade.
  const facesLit = dx < dz ? wx < cx : wz > cz;
  const chamfer = crisp(PAD.chamfer, edge), kerb = crisp(PAD.kerb, edge) - chamfer;
  const groove = crisp(PAD.groove, Math.abs(edge - PAD.kerb - PAD.groove));
  let t = (town ? -0.1 : -0.35) + patchAt(u * 0.4, v * 0.4) * 0.25;
  t += kerb * 0.45 + chamfer * (facesLit ? 0.85 : -0.55) - groove * 0.9;
  t = t * smoothstep(0, 0.02, edge) + JOINT_TONE * (1 - smoothstep(0, 0.02, edge));
  // The inlay: two rings and eight notches across the band between them, cut in and filled with the rune's colour.
  const half = Math.min(hx, hz), r = Math.hypot(wx - cx, wz - cz), turn = Math.atan2(wz - cz, wx - cx);
  const ringR = half * PAD.ring, innerR = half * PAD.inner;
  const ring = Math.max(crisp(PAD.line, Math.abs(r - ringR)), crisp(PAD.line * 0.6, Math.abs(r - innerR)));
  const across = Math.abs(((turn / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) * (Math.PI / 4) * r;
  const notch = r > innerR && r < ringR ? crisp(PAD.notch * 0.5, across) : 0;
  const lines = Math.max(ring, notch);
  const near = Math.min(Math.abs(r - ringR), Math.abs(r - innerR));
  const glow = (1 - smoothstep(0, PAD.glow, near)) * 0.4;
  const rune = town ? tone(RAMPS.gold, 0.5) : tone(RAMPS.water, 1);
  return mixRgb(laidTone(stone, t), rune, Math.max(lines, glow));
};

/**
 * A street tree in town stands in a round bed of earth and grass ringed by a kerb, set into the cobbles; out in the
 * wild its tile is plain grass.
 */
const treeBed: SmoothGround = (u, v, at) => {
  if (at.theme !== "kingdom") return grassAt(u, v);
  const d = Math.hypot(u - Math.floor(u) - 0.5, v - Math.floor(v) - 0.5);
  const bed = mixRgb(earthAt(u, v, -0.5), grassAt(u, v, -0.1), smoothstep(0.1, 0.3, patchAt(u * 3, v * 3) + 0.3));
  const kerb = tone(RAMPS.castleStone, 0.2 - (v - Math.floor(v) - 0.5) * 0.8);
  const inBed = 1 - smoothstep(0.33, 0.35, d), inKerb = 1 - smoothstep(0.42, 0.44, d);
  return mixRgb(mixRgb(cobbles(u, v, at), kerb, inKerb), bed, inBed);
};

/** Every ground kind's painter; solid tiles take the ground that shows round their feet. */
export const SMOOTH_GROUNDS: Record<TileKind, SmoothGround> = {
  grass, flowers, path, bridge: planks, ruinFloor: flagstones, tallGrass, pad, marble, carpet, cobbles, paving,
  tree: treeBed, rock: grass, water: riverbed, ruinWall: flagstones, castleWall: flagstones, house: cobbles,
  foodStall: cobbles, potionStall: cobbles, forge: cobbles, changerStall: cobbles, butcherStall: cobbles,
  fence: cobbles, cutStone: flagstones, cart: path, crane: path, fountain: paving, statue: paving, lamp: cobbles,
};

/** Grounds whose edge wanders and frays into the next (grass, earth, the bed), not laid ones (stone, boards, the pad). */
export const SOFT_GROUNDS: ReadonlySet<SmoothGround> = new Set([grass, flowers, tallGrass, path, riverbed]);
