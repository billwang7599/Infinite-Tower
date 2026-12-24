import type { ArenaScene } from "../../battle/scene.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrass } from "../land.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, settle } from "../parts.js";
import { clearing, patchy, rimmed } from "../floors.js";
import { tone, toneHex } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { clearingLayout } from "./layout.js";

const SHORT = {
  root: toneHex("meadow", 1.5), tip: toneHex("meadow", 0.5), patch: toneHex("meadow", 1.2), heightTiles: 0.34, density: 1,
  tall: false,
};
const TALL = {
  root: toneHex("meadow", 1.7), tip: toneHex("meadow", 0.4), patch: toneHex("autumn", 0.6), heightTiles: 0.9, density: 1,
  tall: true,
};

/**
 * A woodland clearing on a summer day: trodden earth with grass creeping in, the last of a ring of old standing stones, a smith's
 * forge on one side and the great oak on the other, a wood thickening outward and fading into blue hills.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "forest-clearing");
  const ground = patchy("meadow", 1.15, 1.4, 7, 4, GROUND_TILE_M / 4);
  stage(ctx, root, own, radius, { floor: rimmed(radius, clearing(radius), ground, 8), ground,
    // Its standing stones, lilac at nightfall else.
    stone: { wall: tone("wildStone", 1) } });
  arenaGrass(ctx, root, [
    { look: SHORT, from: radius + 0.9, to: radius + 14, density: 0.8, seed: 11 },
    { look: TALL, from: radius + 3.5, to: radius + 14, density: 0.4, clumpM: 1.6, seed: 12 },
  ]);
  farHills(ctx, root, { ramp: "pine", tone: 1.0, fromM: radius + 68, toM: radius + 92, heightM: 12, seed: 8 });
  void placeArenaModels(ctx, root, clearingLayout(radius));
  return settle(ctx, root);
}

export const FOREST_CLEARING: ArenaLookDef = {
  env: ARENA_MOODS.clearing,
  floor: tone("earth", 1.3),
  build,
};
