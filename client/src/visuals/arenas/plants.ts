import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { seededRandom, type Rect } from "@infinite-tower/shared";
import type { ArenaScene } from "../battle/scene.js";
import type { PropSpot } from "../models/place.js";
import { setBladeFrame } from "../overworld/bladeMaterial.js";
import type { Form } from "../overworld/plants/form.js";
import { floraOf, lawnOf, PLANT_COST, standOf, STANDS, type FloraKind, type StandKind } from "../overworld/plants/kinds.js";
import type { LawnShape } from "../overworld/plants/grassForm.js";
import { BERRY_BUSH, bushForm, HEDGE_BUSH } from "../overworld/plants/leafForm.js";
import { plantAll, type Planted, type PlantSpot } from "../overworld/plants/planted.js";
import { goneBy } from "../overworld/plants/thinning.js";
import { quality, type ByTier } from "../quality.js";
import type { FloorColor } from "./floors.js";

/** The wild land's plants are painted dark, as its ground is (grassForm.ts' `wild`); an arena's ground is lighter, so they are too. */
const SUNLIT = 1.38;
const lit = new Map<string, Form>();
function sunlit(key: string, make: () => Form): Form {
  let form = lit.get(key);
  if (!form) {
    const f = make();
    // Not what wears the ground's own colour (a colour's last number: the land's share).
    lit.set(key, form = { ...f, colors: f.colors.map((v, i) => (i % 4 === 3 ? v : v * (1 + (SUNLIT - 1) * (1 - f.colors[i - (i % 4) + 3]!)))) });
  }
  return form;
}

/** The plants an arena's layout can place beside its models, sized for a fight: grown in code, as the overworld's are. */
export const ARENA_PLANTS = {
  "plant-bush": { form: () => quality.pick(SHARE).rest ? sunlit("bush", () => bushForm({ ...HEDGE_BUSH, leaves: 760, leaf: 0.075 }, 41)) : sunlit("bush-low", () => bushForm({ ...HEDGE_BUSH, leaves: 240, leaf: 0.13 }, 41)), size: 2 },
  "plant-scrub": { form: () => quality.pick(SHARE).rest ? sunlit("scrub", () => bushForm({ ...BERRY_BUSH, leaves: 520, leaf: 0.07 }, 42)) : sunlit("scrub-low", () => bushForm({ ...BERRY_BUSH, leaves: 180, leaf: 0.12 }, 42)), size: 2 },
  "plant-fern": { form: () => sunlit("fern", () => floraOf("fern")), size: 1.5 },
  "plant-reeds": { form: () => sunlit("reed", () => standOf("reed", 4)), size: 1.35 },
  "plant-mushrooms": { form: () => sunlit("mushroom1", () => floraOf("mushroom1")), size: 1.7 },
} as const satisfies Record<string, { form: () => Form; size: number }>;
export type ArenaPlant = keyof typeof ARENA_PLANTS;
export const isArenaPlant = (name: string): name is ArenaPlant => name in ARENA_PLANTS;

export interface GrowthRing {
  kind: "lawn" | StandKind | FloraKind;
  /** Metres from the middle. Inside the fight's ring only cover too short to hide a foot (SHORT_COVER_M). */
  from: number;
  to: number;
  /** A lawn's or a stand's height (m); other plants' size, × the overworld's. */
  size: number;
  /** Plants a square metre; a lawn's or a stand's, × the tier's patches a tile. */
  density: number;
  /** Only where the ground shown is green: the grassy patches of a trodden floor. */
  onGreen?: boolean;
  /** Grows in clumps this many metres across instead of evenly (0: evenly). */
  clumpM?: number;
  seed: number;
}
/** The tallest anything grows where fighters stand (m): below the ankle, so a foe's feet and tells stay in plain sight. */
export const SHORT_COVER_M = 0.07;

/** A lawn is drawn and thinned by patches this wide, so only those in view and near enough cost anything; the few other plants, whole. */
const CELL_M = 20;
/** How much of it all grows at each tier; Low keeps the lawn alone, and less of it. */
const SHARE: ByTier<{ lawn: number; rest: boolean }> = {
  low: { lawn: 0.22, rest: false }, medium: { lawn: 0.8, rest: true }, high: { lawn: 1, rest: true }, ultra: { lawn: 1, rest: true },
};
/** Fights are seen from further back than a walk: everything lasts this much further. */
const REACH = 1.5;
/** Ground this much greener than it's red is grass. */
const GREEN_BY = 1.04;
const NO_FEET: number[] = [];
const ALWAYS = 1000;

/** Plants placed singly, casting shadows: by a layout, before its models have loaded. */
export function placeArenaPlants(ctx: ArenaScene, root: TransformNode, placed: readonly { name: ArenaPlant; spot: PropSpot; shadow?: boolean }[]): void {
  const groups = new Map<string, { name: ArenaPlant; shadow: boolean; spots: PlantSpot[] }>();
  for (const { name, spot, shadow = true } of placed) {
    const key = `${name}|${shadow}`, size = ARENA_PLANTS[name].size * spot.scale;
    let group = groups.get(key);
    if (!group) groups.set(key, group = { name, shadow, spots: [] });
    group.spots.push({ x: spot.x, y: spot.y ?? 0, z: spot.z, yaw: spot.yaw, wide: size, high: size, land: [0.5, 0.5, 0.5], gone: ALWAYS });
  }
  for (const { name, shadow, spots } of groups.values()) {
    const { mesh } = plantAll(ctx.scene, root, `grass-${name}${shadow ? "" : "-far"}`, ARENA_PLANTS[name].form(), spots, around(spots));
    mesh.receiveShadows = true;
    if (shadow && quality.pick(SHARE).rest) ctx.sky.castShadows(mesh);
  }
}

/**
 * What grows round the arena, bending in the same wind as the overworld's grass and wearing `ground`'s colour. Its
 * shared uniforms are kept up each frame while the arena stands.
 */
export function arenaGrowth(ctx: ArenaScene, root: TransformNode, ground: FloorColor, rings: readonly GrowthRing[]): void {
  const cost = quality.pick(PLANT_COST), { scene, camera } = ctx, planted: Planted[] = [];
  const share = quality.pick(SHARE);
  for (const ring of rings) {
    if (ring.kind !== "lawn" && !share.rest) continue;
    const { form, perM2, reach, wide, high } = howItGrows(ring, cost), cells = new Map<string, { area: Rect; spots: PlantSpot[] }>();
    const size = ring.kind === "lawn" && ring.to > CELL_M && share.rest ? CELL_M : 200;
    for (const { x, z, rand } of ringSpots(ring, ring.kind === "lawn" ? perM2 * share.lawn : perM2)) {
      const c = ground(x, z);
      if (ring.onGreen && c[1] < c[0] * GREEN_BY) continue;
      const cx = Math.floor(x / size + 0.5), cz = Math.floor(z / size + 0.5), key = `${cx},${cz}`;
      let cell = cells.get(key);
      if (!cell) cells.set(key, cell = { area: { x: (cx - 0.5) * size, z: (cz - 0.5) * size, w: size, h: size }, spots: [] });
      const own = 0.65 + 0.35 * rand();
      cell.spots.push({ x, y: 0, z, yaw: rand() * Math.PI * 2, wide, high: high * own, land: [c[0], c[1], c[2]], gone: goneBy(rand(), reach) * REACH });
    }
    for (const [key, { area, spots }] of cells) {
      const p = plantAll(scene, root, `grass-arena-${ring.kind}-${ring.seed}-${key}`, form, spots, area);
      p.mesh.receiveShadows = true;
      planted.push(p);
    }
  }
  const keep = scene.onBeforeRenderObservable.add(() => {
    const eye = camera.globalPosition;
    setBladeFrame(scene, eye, cost.lawn.reach.to * REACH, NO_FEET);
    for (const p of planted) p.frame(eye);
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(keep));
}

/** Cropped turf: finer, more of it and upright, or blades drawn this short lie flat as slivers. */
const turf = (s: LawnShape): LawnShape => ({ blades: quality.pick(SHARE).rest ? s.blades * 2 : s.blades, segments: 2, width: s.width * 0.75, lean: 0.25, contrast: 0.6 });
const isStand = (kind: string): kind is StandKind => kind in STANDS;
function howItGrows({ kind, size, density }: GrowthRing, cost: (typeof PLANT_COST)["high"]) {
  if (kind === "lawn") return { form: size <= SHORT_COVER_M ? lawnOf(turf(cost.lawn.shape)) : lawnOf(cost.lawn.shape), perM2: cost.lawn.perTile * density, reach: cost.lawn.reach, wide: 1.25, high: size };
  if (isStand(kind)) return { form: sunlit(kind, () => standOf(kind, cost.stand.segments)), perM2: cost.stand.perTile * density, reach: cost.stand.reach, wide: 1.1, high: size };
  return { form: sunlit(kind, () => floraOf(kind)), perM2: cost.flora.share * density, reach: cost.flora.reach, wide: size, high: size };
}

/** Spots over a ring, evenly by area or in clumps, the same for the same seed. */
export function* ringSpots(ring: Pick<GrowthRing, "from" | "to" | "clumpM" | "seed">, perM2: number): Generator<{ x: number; z: number; rand: () => number }> {
  const { from, to, clumpM = 0 } = ring, rand = seededRandom(ring.seed);
  const count = Math.round(Math.PI * (to ** 2 - from ** 2) * perM2);
  const spot = () => {
    const r = Math.sqrt(from ** 2 + rand() * (to ** 2 - from ** 2)), a = rand() * Math.PI * 2;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r };
  };
  const clumps = clumpM ? Array.from({ length: Math.max(6, Math.round(((to ** 2 - from ** 2) * 0.5) / clumpM ** 2)) }, spot) : [];
  for (let i = 0; i < count; i++) {
    let at = spot();
    if (clumps.length) {
      const c = clumps[i % clumps.length]!, r = clumpM * Math.sqrt(rand()), a = rand() * Math.PI * 2;
      at = { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
      const out = Math.hypot(at.x, at.z);
      if (out < from || out > to) continue;
    }
    yield { ...at, rand };
  }
}

function around(spots: readonly PlantSpot[]): Rect {
  const xs = spots.map((s) => s.x), zs = spots.map((s) => s.z), x = Math.min(...xs) - 2, z = Math.min(...zs) - 2;
  return { x, z, w: Math.max(...xs) + 2 - x, h: Math.max(...zs) + 2 - z };
}
