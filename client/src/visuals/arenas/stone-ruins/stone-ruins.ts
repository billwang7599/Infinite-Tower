import type { ArenaScene } from "../../battle/scene.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrowth } from "../plants.js";
import { fallenLeaves, rubble } from "../dressing.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, settle } from "../parts.js";
import { patchy, plaza, rimmed } from "../floors.js";
import { tone } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { ruinsLayout } from "./layout.js";


/**
 * Old stone ruins under a dusty sky: a round plaza of dressed stone ringed by broken walls and columns, a great arch
 * ahead with a fallen tower beyond it, cypress groves round about and far ones fading into the haze.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "stone-ruins");
  const ground = patchy("grass", 1.35, 1.65, 5, 4, GROUND_TILE_M / 4);
  stage(ctx, root, own, radius, { floor: rimmed(radius, plaza(radius), ground, 6), ground,
    stone: { wall: tone("paleStone", 1), paved: "floor" } });
  arenaGrowth(ctx, root, ground, [
    { kind: "lawn", from: radius + 1, to: radius + 14, size: 0.26, density: 0.55, clumpM: 2.2, seed: 21 },
    { kind: "dryTuft", from: radius + 0.6, to: radius + 9, size: 1.5, density: 0.5, clumpM: 1.6, seed: 22 },
    { kind: "weed", from: radius + 0.4, to: radius + 6, size: 1.5, density: 0.3, clumpM: 1.1, seed: 23 },
    { kind: "flower2", from: radius + 1.4, to: radius + 9, size: 1.15, density: 0.12, clumpM: 1.2, seed: 24 },
  ]);
  farHills(ctx, root, { ramp: "pine", tone: 1.2, fromM: radius + 68, toM: radius + 92, heightM: 15, seed: 3 });
  // A nearer, lower fold of land before the far one, so the groves stand against depth, not one flat band.
  farHills(ctx, root, { ramp: "pine", tone: 0.9, fromM: radius + 40, toM: radius + 58, heightM: 4.5, seed: 17 });
  fallenLeaves(ctx, root, { count: 210, from: radius - 6, to: radius + 4, drift: 2, size: [0.12, 0.22],
    colors: [["autumn", 0.4, 1.4], ["autumn", 1.2, 2], ["leaves", 0.6, 1.2]], seed: 27 });
  rubble(ctx, root, { count: 70, from: radius + 0.7, to: radius + 6, size: [0.14, 0.5],
    colors: [["paleStone", 0.8, 1.6], ["wildStone", 0.5, 1.4]], seed: 28 });
  void placeArenaModels(ctx, root, ruinsLayout(radius));
  return settle(ctx, root);
}

export const STONE_RUINS: ArenaLookDef = {
  env: ARENA_MOODS.ruins,
  floor: tone("wildStone", 0.85),
  build,
};
