import type { ArenaScene } from "../../battle/scene.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrass } from "../land.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, settle } from "../parts.js";
import { patchy, plaza, rimmed } from "../floors.js";
import { tone, toneHex } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { ruinsLayout } from "./layout.js";

const DRY_GRASS = {
  root: toneHex("grass", 1.45), tip: toneHex("grass", 0.6), patch: toneHex("earth", 0.9), heightTiles: 0.3, density: 1,
  tall: false,
};

/**
 * Old stone ruins under a dusty sky: a round plaza of dressed stone ringed by broken walls and columns, a great arch
 * ahead with a fallen tower beyond it, cypress groves round about and far ones fading into the haze.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "stone-ruins");
  const ground = patchy("grass", 1.35, 1.65, 5, 4, GROUND_TILE_M / 4);
  stage(ctx, root, own, radius, { floor: rimmed(radius, plaza(radius), ground, 6), ground });
  arenaGrass(ctx, root, [{ look: DRY_GRASS, from: radius + 1, to: radius + 14, density: 0.55, clumpM: 1.4, seed: 21 }]);
  farHills(ctx, root, { ramp: "grass", tone: 1.3, fromM: radius + 68, toM: radius + 92, heightM: 9, seed: 3 });
  void placeArenaModels(ctx, root, ruinsLayout(radius));
  return settle(ctx, root);
}

export const STONE_RUINS: ArenaLookDef = {
  env: ARENA_MOODS.ruins,
  floor: tone("wildStone", 0.85),
  build,
};
