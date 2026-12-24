/**
 * The models made in Blender (art-lab/blender/scenery.py) and served as GLB files from client/public/models/. Names
 * here match the script's MODELS; add one there, run it, then add it here.
 */
import { ARENA_MODELS } from "./arenaCatalog.js";

/**
 * The overworld's smooth look (art-lab/blender/scenery_soft.py): painted in vertex colours, drawn with no pixels and
 * no outline. The trees are look A's round shapes, the rocks the smooth look's own.
 */
export const PAINTED_MODELS = [
  "round-oak-a", "round-oak-b", "round-birch-a", "round-autumn-a", "round-pine-a", "round-pine-b",
  "rock-soft-a", "rock-soft-b", "rock-soft-c",
  // The quarry's bare rubble (art-lab/blender/scenery_soft_bare.py).
  "rock-soft-bare-a", "rock-soft-bare-c",
  // The bare dead tree (art-lab/blender/scenery_soft_dead.py).
  "dead-soft-a",
] as const;

export const MODELS = [
  "pine-a", "pine-b", "pine-c", "oak-a", "oak-b", "birch-a", "dead-a", "rock-a", "rock-b", "rock-c",
  "ring-a", "ring-b", "ring-c", "anvil", "forge",
  ...PAINTED_MODELS,
  // The arenas' own (art-lab/blender/arena_scenery.py).
  ...ARENA_MODELS,
] as const;

export type ModelName = (typeof MODELS)[number];

/** Painted models are named for it: look A's round shapes (`round-…`) and the smooth look's own (`…-soft-…`). */
export const isPainted = (name: string): boolean => name.startsWith("round-") || name.includes("-soft-");

/** `base`: the page's base path (Vite's BASE_URL), so a build served under a path finds its models. */
export const modelUrl = (base: string, name: ModelName): string => `${base}models/${name}.glb`;
