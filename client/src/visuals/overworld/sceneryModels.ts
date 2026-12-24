import { seededRandom, type Rect } from "@infinite-tower/shared";
import type { ModelName } from "../models/catalog.js";
import type { PropSpot } from "../models/place.js";
import type { Vec3 } from "@infinite-tower/shared";
import { hidesWalker, type Ledge, type Prop, type PropKind } from "./scenery.js";

/**
 * The overworld props drawn as Blender models (models/) once those have loaded: which models stand in for each, and
 * how big. `tilesPerM`: a model is made in metres, the overworld in tiles; `nominal`: the sprite scale a region's
 * tiles usually give it, so a region that draws its trees smaller gets smaller models too.
 */
export const MODEL_PROPS: Partial<Record<PropKind, { models: readonly ModelName[]; tilesPerM: number; nominal: number }>> = {
  tree: { models: ["oak-a", "oak-b", "birch-a"], tilesPerM: 0.42, nominal: 0.6 },
  pine: { models: ["pine-a", "pine-b", "pine-c"], tilesPerM: 0.3, nominal: 0.6 },
  deadTree: { models: ["dead-a"], tilesPerM: 0.42, nominal: 0.6 },
  rock: { models: ["rock-a", "rock-b", "rock-c"], tilesPerM: 0.5, nominal: 0.75 },
  rubble: { models: ["rock-c", "rock-a"], tilesPerM: 0.5, nominal: 0.85 },
};

/**
 * The same props in the smooth look: painted models with no outline (art-lab/blender/scenery_soft.py), the trees in
 * look A's round shapes, at the same sizes as the old look's.
 */
export const SMOOTH_MODEL_PROPS: typeof MODEL_PROPS = {
  // One autumn crown in eight, as the palette's accent.
  tree: {
    models: ["round-oak-a", "round-oak-b", "round-birch-a", "round-oak-a", "round-oak-b", "round-birch-a", "round-oak-a", "round-autumn-a"],
    tilesPerM: 0.42, nominal: 0.6,
  },
  pine: { models: ["round-pine-a", "round-pine-b"], tilesPerM: 0.3, nominal: 0.6 },
  // The quarry's and Mistwood's bare trees: dead-a's shape, smooth shaded and painted (art-lab/blender/scenery_soft_dead.py).
  deadTree: { models: ["dead-soft-a"], tilesPerM: 0.42, nominal: 0.6 },
  rock: { models: ["rock-soft-a", "rock-soft-b", "rock-soft-c"], tilesPerM: 0.5, nominal: 0.75 },
  // The quarry's rubble is bare dug stone, no moss.
  rubble: { models: ["rock-soft-bare-c", "rock-soft-bare-a"], tilesPerM: 0.5, nominal: 0.85 },
};

/** The props tall enough to hide the walker: their models open the walker's hole round them (hole.ts), as buildings do. */
const HIDING_PROPS: readonly PropKind[] = ["tree", "pine", "deadTree"];

export const hidingModels = (table: typeof MODEL_PROPS): ReadonlySet<ModelName> =>
  new Set(HIDING_PROPS.flatMap((kind) => table[kind]?.models ?? []));

/** A model's size in metres: how far its widest part reaches from its middle, and its height. */
export interface ModelSize { halfWidthM: number; heightM: number }

/** The box a model fills at its spot (turned any way, so square round its middle), as a ledge to test with hidesWalker. */
export function modelBlock(spot: PropSpot, size: ModelSize): Ledge {
  const half = size.halfWidthM * spot.scale, y = spot.y ?? 0;
  return { rect: { x: spot.x - half, z: spot.z - half, w: half * 2, h: half * 2 }, topY: y + size.heightM * spot.scale };
}

/** Whether any of `blocks` stands between the camera and the walker. Only those nearer the walker than the camera
 * are tested: a wood's worth of trees round the view costs nothing. */
export function anyHidesWalker(blocks: readonly Ledge[], eye: Vec3, feet: Vec3): boolean {
  const reach = Math.hypot(eye.x - feet.x, eye.z - feet.z);
  return blocks.some((b) => {
    const mx = b.rect.x + b.rect.w / 2, mz = b.rect.z + b.rect.h / 2;
    return Math.hypot(mx - feet.x, mz - feet.z) - b.rect.w <= reach && hidesWalker(b, eye, feet);
  });
}

/** Props split into the sprites still drawn as pictures and the models' spots. */
export interface ModelProps { sprites: Prop[]; models: Map<ModelName, PropSpot[]> }

/**
 * Each prop with a model that has loaded, standing on a solid tile, becomes that model; the rest stay sprites. Only on
 * a solid tile: the shared map's solid tiles are what blocks walking, on the server and in the client's own guess, so
 * a model that looks like it blocks the way always does. Its variant and turn come from its tile, so a chunk built
 * again draws the same.
 */
export function modelProps(
  props: readonly Prop[], loaded: (name: ModelName) => boolean, solidAt: (x: number, z: number) => boolean,
  table: typeof MODEL_PROPS = MODEL_PROPS,
): ModelProps {
  const sprites: Prop[] = [], models = new Map<ModelName, PropSpot[]>();
  for (const p of props) {
    const spec = table[p.kind];
    const choices = spec?.models.filter(loaded) ?? [];
    if (!spec || choices.length === 0 || !solidAt(p.x, p.z)) {
      sprites.push(p);
      continue;
    }
    const rand = seededRandom(5 + Math.floor(p.x) * 7919 + Math.floor(p.z) * 104729);
    const name = choices[Math.floor(rand() * choices.length)]!;
    const spot = { x: p.x, y: p.y, z: p.z, scale: (spec.tilesPerM * p.scale) / spec.nominal, yaw: rand() * Math.PI * 2 };
    models.set(name, [...models.get(name) ?? [], spot]);
  }
  return { sprites, models };
}

/** Tiles a metre for the smithy: bigger than the trees' scale, so the forge fills its stall. */
const SMITHY_TILES_PER_M = 0.85;
/**
 * Along its length the loaded forge runs from its hearth's end, this far to its origin's left, to its bellows, this far
 * to its right, in metres (Blender builds the bellows on the left; glTF's mirror into Babylon puts them right).
 */
const FORGE_FROM_M = -0.8, FORGE_TO_M = 1.4;

/**
 * A forge and an anvil on a run of forge tiles (Highmere's smithy), as scenery: the forge along the run's length
 * from one end, facing west (or south, on a run east to west), the anvil on the tile left at the other end.
 */
export function smithySpots(rect: Rect): { name: ModelName; spot: PropSpot }[] {
  const alongZ = rect.h >= rect.w, length = alongZ ? rect.h : rect.w, s = SMITHY_TILES_PER_M;
  const forgeLength = (FORGE_TO_M - FORGE_FROM_M) * s, mid = (FORGE_FROM_M + FORGE_TO_M) / 2;
  // Turned to face west, the forge runs from its bellows at the south end to its hearth; facing south, hearth west.
  const forgeAt = alongZ ? forgeLength / 2 + mid * s : forgeLength / 2 - mid * s;
  const anvilAt = forgeLength + (length - forgeLength) / 2;
  const at = (d: number, side: number) => alongZ
    ? { x: rect.x + rect.w / 2 + side, z: rect.z + d }
    : { x: rect.x + d, z: rect.z + rect.h / 2 + side };
  return [
    { name: "forge", spot: { ...at(forgeAt, 0), scale: s, yaw: alongZ ? Math.PI / 2 : 0 } },
    { name: "anvil", spot: { ...at(anvilAt, 0), scale: s, yaw: alongZ ? 2.2 : 0.6 } },
  ];
}
