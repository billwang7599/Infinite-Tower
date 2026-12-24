/**
 * The models made in Blender (art-lab/blender/scenery.py) and served as GLB files from client/public/models/. Names
 * here match the script's MODELS; add one there, run it, then add it here.
 */
import { ARENA_MODELS } from "./arenaCatalog.js";

export const MODELS = [
  "pine-a", "pine-b", "pine-c", "oak-a", "oak-b", "birch-a", "dead-a", "rock-a", "rock-b", "rock-c",
  "ring-a", "ring-b", "ring-c", "anvil", "forge",
  // The overworld's smooth look (art-lab/blender/scenery_soft.py).
  "oak-soft-a", "oak-soft-b", "oak-soft-c", "birch-soft-a", "birch-soft-b", "pine-soft-a", "pine-soft-b", "pine-soft-c",
  "rock-soft-a", "rock-soft-b", "rock-soft-c",
  // The quarry's bare rubble in the smooth look (art-lab/blender/scenery_soft_bare.py).
  "rock-soft-bare-a", "rock-soft-bare-c",
  // The arenas' own (art-lab/blender/arena_scenery.py).
  ...ARENA_MODELS,
] as const;

export type ModelName = (typeof MODELS)[number];

/** `base`: the page's base path (Vite's BASE_URL), so a build served under a path finds its models. */
export const modelUrl = (base: string, name: ModelName): string => `${base}models/${name}.glb`;
