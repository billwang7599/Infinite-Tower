import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ArenaDef, ArenaLook, Theme } from "@infinite-tower/shared";
import type { ArenaScene } from "../battle/scene.js";
import { REGION_LOOKS } from "../regions/index.js";
import type { ArenaMood } from "../mood/arenaMoods.js";
import type { MapLight, SkyLook } from "../sky/sky.js";
import { FOREST_CLEARING } from "./forest-clearing/forest-clearing.js";
import { MIRE } from "./mire/mire.js";
import { QUARRY } from "./quarry/quarry.js";
import { STONE_RUINS } from "./stone-ruins/stone-ruins.js";

/** Only dressing: the floor and the wall you bump into are the fight's physics, the same in every arena. */
export interface ArenaLookDef {
  env: ArenaMood;
  /** The floor's main colour, as its texture has it. */
  floor: Color3;
  lights?(radius: number): MapLight[];
  build(ctx: ArenaScene, radius: number): TransformNode;
}

export const ARENA_LOOKS: Record<ArenaLook, ArenaLookDef> = {
  "forest-clearing": FOREST_CLEARING,
  "stone-ruins": STONE_RUINS,
  mire: MIRE,
  quarry: QUARRY,
};

/**
 * A fight's sky: the arena's own mood, its night no brighter than the arena allows (stone and grass under a full moon
 * drew as bright as an overcast noon), nor than its region's fights (the Mistwood's stay darker).
 */
export function arenaSky(look: ArenaLook, theme: Theme): SkyLook {
  const { env, floor } = ARENA_LOOKS[look], regionMoon = REGION_LOOKS[theme].env.moon, region = regionMoon.fight ?? regionMoon;
  const moon = { ...env.moon, intensity: Math.min(region.intensity, env.nightMost.intensity),
    nightFill: Math.min(region.nightFill, env.nightMost.nightFill) };
  return { ...env, moon, floor };
}

/** Disposing the returned root takes the whole look away. */
export function showArena(ctx: ArenaScene, arena: ArenaDef, theme: Theme): TransformNode {
  const look = ARENA_LOOKS[arena.look];
  ctx.sky.look(arenaSky(arena.look, theme), look.lights?.(arena.radius) ?? []);
  return look.build(ctx, arena.radius);
}
