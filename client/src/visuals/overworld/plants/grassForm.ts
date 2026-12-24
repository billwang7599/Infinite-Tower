import { seededRandom } from "@infinite-tower/shared";
import { mixRgb, RAMPS, scaleRgb, tone, type Rgb } from "../../regions/palette.js";
import { EXPOSURE } from "../../regions/smooth/grounds.js";
import { addBlade, addDisc, emptyForm, paint, type Form, type Rgba } from "./form.js";

/** A ramp's tone as wild plants wear it: as dark as the ground they grow from. */
export const wild = (r: { light: string; mid: string; shade: string }, t: number): Rgb => scaleRgb(tone(r, t), EXPOSURE.wild);

/** Paint over the land's own colour: 0.5 leaves it as it is. */
const over = (light: number, warm = 0): Rgba => [0.5 * light * (1 + warm), 0.5 * light * (1 + warm * 0.35), 0.5 * light * (1 - warm * 0.6), 1];

export interface LawnShape {
  blades: number; segments: number; width: number;
  /** × how far its blades lean, and how far their feet and tips differ from the ground: under 1 for cropped turf. */
  lean?: number; contrast?: number;
}
export const LAWN_REACH = 0.46;

/**
 * A patch of lawn, height 1 (each is drawn at its own): thin blades spread evenly over the patch, each its own height,
 * lean and green, a few gone dry. Dark at the foot, where the others shade it.
 */
export function lawnForm({ blades, segments, width, lean = 1, contrast = 1 }: LawnShape, seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed);
  for (let b = 0; b < blades; b++) {
    // Evenly spread: each a golden turn on from the last.
    const r = LAWN_REACH * Math.sqrt((b + 0.5) / blades), a = b * 2.39996 + rand() * 0.7;
    const dry = rand() < 0.09, light = 1 + (rand() - 0.5) * 0.26 * contrast, arch = rand();
    addBlade(f, {
      x: Math.cos(a) * r, z: Math.sin(a) * r, way: rand() * Math.PI * 2, lean: (0.04 + 0.16 * arch) * lean, twist: (rand() - 0.5) * 1.4,
      height: 0.45 + 0.55 * rand(), width: width * (0.75 + rand() * 0.5), segments, droop: 0.12 + 0.3 * arch,
      root: over((1 - 0.28 * contrast) * light), tip: dry ? over((1 + 0.32 * contrast) * light, 0.3 * contrast) : over((1 + (0.2 + rand() * 0.14) * contrast) * light, (0.06 + rand() * 0.1) * contrast),
      plantHeight: 1, widestAt: 0.3,
    });
  }
  return f;
}

export interface StandLook {
  root: Rgb; tip: Rgb;
  blades: number; width: number; lean: number; droop: number;
  /** Seed heads or cattails on stalks of their own. */
  heads: number; head: "plume" | "cattail" | "ear"; headColour: Rgb; stalk: Rgb;
}

/** Tall grass, bright yellow-green over a deep foot, with pale plumes nodding over it: nothing on a lawn looks like it. */
export const MEADOW_STAND: StandLook = {
  root: wild(RAMPS.grass, -0.9), tip: mixRgb(tone(RAMPS.leaves, 0.6), tone(RAMPS.gold, 0.6), 0.3), blades: 11, width: 0.05, lean: 0.24, droop: 0.24,
  heads: 2, head: "plume", headColour: mixRgb(mixRgb(tone(RAMPS.plaster, 0.3), tone(RAMPS.gold, 0.7), 0.35), tone(RAMPS.leaves, 0.9), 0.3), stalk: tone(RAMPS.leaves, 0.1),
};
/** Mistwood's reeds: stiff and upright, blue-green at the foot, with brown cattails. */
export const REED_STAND: StandLook = {
  root: wild(RAMPS.pine, -0.8), tip: tone(RAMPS.leaves, 0.7), blades: 13, width: 0.036, lean: 0.13, droop: 0.12,
  heads: 2, head: "cattail", headColour: tone(RAMPS.wood, -0.35), stalk: tone(RAMPS.pine, 0.4),
};
/** The quarry's dry straw, bleached toward the tips, its ears heavy. */
export const STRAW_STAND: StandLook = {
  root: wild(RAMPS.earth, -0.9), tip: mixRgb(tone(RAMPS.gold, 0.1), tone(RAMPS.plaster, -0.2), 0.45), blades: 11, width: 0.034, lean: 0.22, droop: 0.2,
  heads: 3, head: "ear", headColour: mixRgb(tone(RAMPS.gold, 0.5), tone(RAMPS.plaster, 0.4), 0.5), stalk: tone(RAMPS.gold, -0.3),
};

/** A patch of a stand of tall grass, height 1. */
export function standForm(look: StandLook, segments: number, seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed), tuftR = 0.27;
  for (let b = 0; b < look.blades; b++) {
    const r = tuftR * Math.sqrt((b + 0.5) / look.blades), a = b * 2.39996 + rand() * 0.6, own = (rand() - 0.5) * 0.2;
    const tip = mixRgb(look.tip, look.root, Math.max(0, own) * 1.4), high = 0.56 + 0.36 * rand();
    addBlade(f, {
      x: Math.cos(a) * r, z: Math.sin(a) * r, way: a + (rand() - 0.5) * 1.8, lean: look.lean * (0.35 + rand()), twist: (rand() - 0.5) * 0.9,
      height: high, width: look.width * (0.8 + rand() * 0.5), segments, droop: look.droop * (0.5 + rand()),
      root: paint(look.root), tip: paint(scaleRgb(tip, 1 + Math.max(0, -own))), plantHeight: 1,
    });
  }
  for (let h = 0; h < look.heads; h++) {
    const a = rand() * Math.PI * 2, r = tuftR * 0.7 * rand(), way = rand() * Math.PI * 2, high = 0.82 + 0.18 * rand();
    addHead(f, look, Math.cos(a) * r, Math.sin(a) * r, way, high, rand);
  }
  return f;
}

function addHead(f: Form, look: StandLook, x: number, z: number, way: number, high: number, rand: () => number): void {
  const lean = look.head === "cattail" ? 0.04 : 0.14, longest = look.head === "plume" ? 0.24 : look.head === "ear" ? 0.16 : 0.22;
  const top = high - longest * 0.75;
  for (const twist of [0, Math.PI / 2]) {
    addBlade(f, { x, z, way, lean, height: high, width: 0.016, segments: 3, twist, root: paint(look.root), tip: paint(look.stalk), plantHeight: 1, widestAt: 0.7 });
  }
  const at = (t: number) => lean * t * (0.35 + 0.65 * t), hx = x + Math.cos(way) * at(top / high), hz = z + Math.sin(way) * at(top / high);
  if (look.head === "cattail") {
    // Two crossed lozenges, round from every side.
    for (const twist of [0, Math.PI / 2]) {
      addBlade(f, { x: hx, z: hz, way, lean: 0.01, twist, fromY: top - 0.04, height: longest, width: 0.042, segments: 4, widestAt: 0.5,
        root: paint(scaleRgb(look.headColour, 0.75)), tip: paint(look.headColour), plantHeight: 1 });
    }
    return;
  }
  const strands = look.head === "plume" ? 10 : 4;
  for (let s = 0; s < strands; s++) {
    const k = s / strands, out = way + (rand() - 0.5) * 2.2;
    addBlade(f, { x: hx, z: hz, way: out, lean: (look.head === "plume" ? 0.1 : 0.04) * (0.5 + rand()), fromY: top + longest * 0.4 * k, height: longest * (0.75 - 0.25 * k),
      width: look.head === "plume" ? 0.017 : 0.03, segments: 2, widestAt: 0.4, droop: 0.25, root: paint(scaleRgb(look.headColour, look.head === "plume" ? 0.68 : 0.82)), tip: paint(look.headColour), plantHeight: 1, twist: rand() * 3 });
  }
}

/** A few taller stems over the lawn with a loose brown-green seed head: short of a walker's knee, and never pale. */
export function seedGrassForm(seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996, r = 0.3 * Math.sqrt((i + 0.5) / 6), way = rand() * Math.PI * 2, high = 0.2 + rand() * 0.11, lean = 0.05 + rand() * 0.05;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, seedy = mixRgb(wild(RAMPS.earth, 0.4), wild(RAMPS.leaves, 0.6), 0.45);
    addBlade(f, { x, z, way, lean, height: high, width: 0.009, segments: 2, root: over(0.6), tip: over(1.3, 0.15), plantHeight: 0.32, widestAt: 0.5 });
    for (let k = 0; k < 4; k++) {
      const t = 0.72 + k * 0.08, out = lean * t * (0.35 + 0.65 * t);
      addBlade(f, { x: x + Math.cos(way) * out, z: z + Math.sin(way) * out, way: way + (k % 2 ? 1.2 : -1.2), lean: 0.018, fromY: high * t, height: 0.035, width: 0.014,
        segments: 2, widestAt: 0.5, root: paint(scaleRgb(seedy, 0.85)), tip: paint(seedy), plantHeight: 0.32 });
    }
  }
  return f;
}

/** A mat of clover: three-leaved, some with a small pale flower head, under the lawn's tips. */
export function cloverForm(seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed);
  for (let i = 0; i < 14; i++) {
    const r = 0.36 * Math.sqrt((i + 0.5) / 14), a = i * 2.39996 + rand() * 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = 0.07 + rand() * 0.06, turn = rand() * 2, leaf = wild(RAMPS.leaves, 0.15 + rand() * 0.6), size = 0.045 + rand() * 0.015;
    for (let k = 0; k < 3; k++) {
      const w = turn + (k / 3) * Math.PI * 2, cx = x + Math.cos(w) * size * 0.62, cz = z + Math.sin(w) * size * 0.62;
      addDisc(f, [cx, y, cz], [Math.cos(w) * 0.25, 1, Math.sin(w) * 0.25], size * 0.6, 5, paint(scaleRgb(leaf, 1.22)), paint(leaf), 0.6, 0.012);
    }
    if (rand() < 0.22) {
      const white = scaleRgb(mixRgb(tone(RAMPS.plaster, 0.9), tone(RAMPS.leaves, 0.9), 0.15), 0.78);
      addBlade(f, { x, z, way: 0, lean: 0, height: y + 0.05, width: 0.009, segments: 2, root: paint(leaf), tip: paint(leaf), plantHeight: 0.2 });
      addDisc(f, [x, y + 0.05, z], [0, 1, 0], 0.026, 6, paint(white), paint(scaleRgb(white, 0.72)), 0.9, 0.02, 0.02);
    }
  }
  return f;
}

/** A dry tuft in the quarry's stone: a few wiry grey-gold blades, ankle high, nothing like its waist-high straw. */
export function dryTuftForm(seed: number): Form {
  const f = emptyForm(), rand = seededRandom(seed);
  for (let i = 0; i < 16; i++) {
    const way = i * 2.39996, r = 0.05 * Math.sqrt(i / 16), c = mixRgb(wild(RAMPS.autumn, -0.2 + rand() * 0.6), wild(RAMPS.grass, 0.4), 0.35 + rand() * 0.3);
    addBlade(f, { x: Math.cos(way) * r, z: Math.sin(way) * r, way, lean: 0.03 + rand() * 0.09, height: 0.08 + rand() * 0.09, width: 0.014, segments: 2, droop: 0.25,
      root: paint(scaleRgb(c, 0.55)), tip: paint(scaleRgb(c, 1.15)), plantHeight: 0.17 });
  }
  return f;
}
