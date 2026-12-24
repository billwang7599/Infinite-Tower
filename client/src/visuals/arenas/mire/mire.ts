import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { colorMaterial } from "../../materials.js";
import type { MapLight } from "../../sky/sky.js";
import { setWater, waterMaterial, type WaterLook } from "../../water/water.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrass } from "../land.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, ringSpots, scatter, settle } from "../parts.js";
import { bog, patchy, rimmed } from "../floors.js";
import { tone, toneHex } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import { bogMushroom } from "./mushroom.js";
import { CLUMPS_RAD, mireLayout, mirePools } from "./layout.js";

const CLUMP_CAPS = 7;
const POOL_DEPTH = 0.5;
// A bog, not a lake: dark, still, a mirror sheen, a slow green scum; its colours from the water and moss ramps.
const POOLS: WaterLook = {
  body: tone("water", 2).scale(0.22),
  murkPerTile: 9,
  reflectivity: 0.22,
  glint: tone("paleStone", 0),
  rippleSlope: 0.035,
  waveHeightTiles: 0,
  foam: tone("moss", 1.6),
  foamTiles: 0.05,
  scum: { color: tone("moss", 2).scale(0.6), share: 0.32 },
};
const SEDGE = {
  root: toneHex("moss", 2), tip: toneHex("moss", 0.6), patch: toneHex("peat", 0.8), heightTiles: 0.7, density: 1,
  tall: true,
};

function lights(radius: number): MapLight[] {
  return CLUMPS_RAD.map((a) => ({
    at: { x: Math.sin(a) * (radius + 0.8), y: 1, z: Math.cos(a) * (radius + 0.8) },
    color: new Color3(0.35, 1, 0.8), intensity: 4, rangeM: 9, flicker: 0.12,
  }));
}

/** The bog's dark pools, with a few lily pads on each. */
function pools(ctx: ArenaScene, root: TransformNode, own: <M extends Material>(m: M) => M, radius: number): void {
  const rand = seededRandom(32), water = own(waterMaterial(ctx.scene, "mire-water", POOLS));
  water.zOffset = -2;
  const pool = MeshBuilder.CreateDisc("mire-pool", { radius: 1, tessellation: 24 }, ctx.scene);
  pool.rotation.x = Math.PI / 2;
  pool.bakeCurrentTransformIntoVertices();
  setWater(pool, (x, z) => {
    const shore = 1 - Math.hypot(x, z);
    return { flowX: 0, flowZ: 0, shore, column: POOL_DEPTH * shore };
  });
  pool.material = water;
  pool.receiveShadows = true;
  const spots = mirePools(radius);
  scatter(ctx, root, [[pool, 0.02]], spots, false);
  const pad = MeshBuilder.CreateDisc("mire-pad", { radius: 0.24, tessellation: 9, arc: 0.85 }, ctx.scene);
  pad.rotation.x = Math.PI / 2;
  pad.bakeCurrentTransformIntoVertices();
  pad.material = own(colorMaterial(ctx.scene, "mire-pad", tone("moss", 1.1)));
  scatter(ctx, root, [[pad, 0.05]], spots.flatMap(({ x, z, scale }) => [0, 1, 2].map(() => {
    const a = rand() * Math.PI * 2, r = rand() * scale * 0.6;
    return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, scale: 0.7 + rand() * 0.8, yaw: rand() * Math.PI * 2 };
  })), false);
}

/**
 * A grey-green bog: soft peat with moss creeping over it, rotten stumps and reeds at its edge, glowing mushrooms in
 * clumps, dark pools, the drowned giant leaning over it all and dead snags fading into the murk.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "mire");
  const rand = seededRandom(31);
  const ground = patchy("moss", 1.4, 1.75, 9, 3, GROUND_TILE_M / 3);
  stage(ctx, root, own, radius, { floor: rimmed(radius, bog(radius), ground, 10), ground, surface: { wet: 0.5 } });
  arenaGrass(ctx, root, [{ look: SEDGE, from: radius + 1.5, to: radius + 12, density: 0.45, clumpM: 1.2, seed: 31 }]);
  farHills(ctx, root, { ramp: "moss", tone: 1.5, fromM: radius + 60, toM: radius + 84, heightM: 10, seed: 9 });
  pools(ctx, root, own, radius);
  const cap = bogMushroom(ctx.scene, own);
  const clumps = lights(radius).flatMap(({ at }) => Array.from({ length: CLUMP_CAPS }, () => {
    const a = rand() * Math.PI * 2, r = rand() * 0.7;
    return { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, scale: 0.6 + rand() * 1.1, yaw: rand() * Math.PI };
  }));
  scatter(ctx, root, [[cap, 0]], [...ringSpots(rand, 40, radius + 0.6, radius + 3, 0.5, 1.4), ...clumps], false);
  void placeArenaModels(ctx, root, mireLayout(radius));
  return settle(ctx, root);
}

export const MIRE: ArenaLookDef = {
  env: ARENA_MOODS.mire,
  floor: tone("peat", 1.1),
  lights,
  build,
};
