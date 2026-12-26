/**
 * The models made in Blender (art-lab/blender/scenery.py) and served as GLB files from client/public/models/. The
 * trees are apart (trees/treeCatalog.ts). Names here match the script's MODELS; add one there, run it, then add it here.
 */
import { ARENA_MODELS } from "./arenaCatalog.js";

/**
 * The overworld's smooth look (art-lab/blender/scenery_soft.py): painted in vertex colours, drawn with no pixels and
 * no outline.
 */
export const PAINTED_MODELS = [
  "rock-soft-a", "rock-soft-b", "rock-soft-c",
  // The quarry's bare rubble (art-lab/blender/scenery_soft_bare.py).
  "rock-soft-bare-a", "rock-soft-bare-c",
] as const;

export const MODELS = [
  "rock-a", "rock-b", "rock-c",
  "ring-a", "ring-b", "ring-c", "anvil", "forge",
  ...PAINTED_MODELS,
  // The arenas' own (art-lab/blender/arena_scenery.py).
  ...ARENA_MODELS,
] as const;

export type ModelName = (typeof MODELS)[number];

/** Painted models are named for it (`…-soft-…`). */
export const isPainted = (name: string): boolean => name.includes("-soft-");

/** `base`: the page's base path (Vite's BASE_URL), so a build served under a path finds its models. */
export const modelUrl = (base: string, name: ModelName): string => `${base}models/${name}.glb`;
