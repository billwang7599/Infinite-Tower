import type { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ArenaDef, ArenaLook, Theme } from "@infinite-tower/shared";
import type { ArenaScene } from "../battle/scene.js";
import { REGION_LOOKS } from "../regions/index.js";
import type { MapLight, SkyLook } from "../sky/sky.js";
import { FOREST_CLEARING } from "./forest-clearing/forest-clearing.js";
import { MIRE } from "./mire/mire.js";
import { QUARRY } from "./quarry/quarry.js";
import { STONE_RUINS } from "./stone-ruins/stone-ruins.js";

/** Only dressing: the floor and the wall you bump into are the fight's physics, the same in every arena. */
export interface ArenaLookDef {
  env: SkyLook;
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

/** The region's moon sets how bright the fight's night is (the Mistwood's stays dark), the moon times the arena's lift,
 * or the region's fight moon where its own night is darker than its fights may be (the Grass Field's);
 * the arena's own mood the colours, or the ruins' pale stone took the wilds' blue moon and read royal blue. Only the
 * moon is lifted: a material clamps its light at 1 before its texture, and a lifted sky light drew the shade as bright
 * as the moonlight, so no shadow showed. */
export function arenaSky(look: ArenaLook, theme: Theme): SkyLook {
  const env = ARENA_LOOKS[look].env, regionMoon = REGION_LOOKS[theme].env.moon, region = regionMoon.fight ?? regionMoon;
  const lift = env.moon.nightLift ?? 1;
  const moon = { ...env.moon, intensity: region.intensity * lift, nightFill: region.nightFill };
  return { ...env, moon, floor: ARENA_LOOKS[look].floor };
}

/** Disposing the returned root takes the whole look away. */
export function showArena(ctx: ArenaScene, arena: ArenaDef, theme: Theme): TransformNode {
  const look = ARENA_LOOKS[arena.look];
  ctx.sky.look(arenaSky(arena.look, theme), look.lights?.(arena.radius) ?? []);
  return look.build(ctx, arena.radius);
}
