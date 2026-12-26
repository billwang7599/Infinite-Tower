import type { ArenaScene } from "../../battle/scene.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrowth, SHORT_COVER_M } from "../plants.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, settle } from "../parts.js";
import { clearing, patchy, rimmed } from "../floors.js";
import { tone } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { clearingLayout } from "./layout.js";


/**
 * A woodland clearing on a summer day: trodden earth with grass creeping in, the last of a ring of old standing stones, a smith's
 * forge on one side and the great oak on the other, a wood thickening outward and fading into blue hills.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "forest-clearing");
  const ground = patchy("meadow", 1.15, 1.4, 7, 4, GROUND_TILE_M / 4);
  const floor = rimmed(radius, clearing(radius), ground, 8);
  stage(ctx, root, own, radius, { floor, ground,
    // Its standing stones, lilac at nightfall else.
    stone: { wall: tone("wildStone", 1) } });
  arenaGrowth(ctx, root, floor, [{ kind: "lawn", from: 0, to: radius + 1, size: SHORT_COVER_M, density: 1, onGreen: true, seed: 10 }]);
  arenaGrowth(ctx, root, ground, [
    { kind: "lawn", from: radius + 0.9, to: radius + 15, size: 0.36, density: 1, seed: 11 },
    { kind: "lawn", from: radius + 3, to: radius + 14, size: 0.62, density: 0.3, clumpM: 1.6, seed: 12 },
    { kind: "clover", from: radius + 0.8, to: radius + 8, size: 1.2, density: 0.25, clumpM: 1.3, seed: 13 },
    { kind: "flower0", from: radius + 1.4, to: radius + 10, size: 1.15, density: 0.16, clumpM: 1.4, seed: 14 },
    { kind: "flower1", from: radius + 1.4, to: radius + 10, size: 1.15, density: 0.14, clumpM: 1.5, seed: 15 },
    { kind: "flower3", from: radius + 1.4, to: radius + 10, size: 1.15, density: 0.12, clumpM: 1.2, seed: 16 },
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
