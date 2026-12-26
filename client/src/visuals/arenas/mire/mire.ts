import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { colorMaterial } from "../../materials.js";
import type { MapLight } from "../../sky/sky.js";
import { mirrorSky } from "../../water/skyShare.js";
import { setWater, waterMaterial, type WaterLook } from "../../water/water.js";
import type { ArenaLookDef } from "../index.js";
import { arenaGrowth, SHORT_COVER_M } from "../plants.js";
import { placeArenaModels } from "../models.js";
import { lookRoot, ringSpots, scatter, settle } from "../parts.js";
import { bog, patchy, rimmed } from "../floors.js";
import { tone } from "../ramps.js";
import { farHills, GROUND_TILE_M, stage } from "../stage.js";
import { ARENA_MOODS } from "../../mood/arenaMoods.js";
import { bogMushroom } from "./mushroom.js";
import { CLUMPS_RAD, mireLayout, mirePools, mirePuddles } from "./layout.js";

const CLUMP_CAPS = 7;
const POOL_DEPTH = 0.5;
// A bog, not a lake: dark, still, a mirror sheen, a slow green scum; its colours from the water and moss ramps.
const POOLS: WaterLook = {
  body: tone("water", 2).scale(0.22),
  murkPerTile: 9,
  reflectivity: 0.3,
  bed: tone("water", 2).scale(0.45),
  glint: tone("paleStone", 0),
  rippleSlope: 0.035,
  waveHeightTiles: 0,
  foam: tone("moss", 1.6),
  foamTiles: 0.05,
  scum: { color: tone("moss", 2).scale(0.6), share: 0.32 },
};
/** Rain lying on the peat: a mirror of the sky, no scum. */
const PUDDLES: WaterLook = {
  ...POOLS, body: new Color3(0.13, 0.15, 0.13), murkPerTile: 6, reflectivity: 0.2, bed: new Color3(0.24, 0.29, 0.26), rippleSlope: 0.02, foamTiles: 0, scum: undefined,
};

function lights(radius: number): MapLight[] {
  return CLUMPS_RAD.map((a) => ({
    at: { x: Math.sin(a) * (radius + 0.8), y: 1, z: Math.cos(a) * (radius + 0.8) },
    color: new Color3(0.35, 1, 0.8), intensity: 4, rangeM: 9, flicker: 0.12,
  }));
}

/** How far a pool's bank lies this way round, against a circle's 1: a lobed, uneven shape. */
export const poolEdge = (rad: number) => 0.86 + 0.13 * Math.sin(2 * rad + 0.6) + 0.09 * Math.sin(3 * rad + 2.1) + 0.04 * Math.sin(5 * rad);

function pool(ctx: ArenaScene, name: string, water: Material): Mesh {
  const mesh = MeshBuilder.CreateDisc(name, { radius: 1, tessellation: 40, updatable: true }, ctx.scene);
  mesh.rotation.x = Math.PI / 2;
  mesh.bakeCurrentTransformIntoVertices();
  const at = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  for (let i = 0; i < at.length; i += 3) {
    const k = poolEdge(Math.atan2(at[i]!, at[i + 2]!));
    at[i]! *= k;
    at[i + 2]! *= k;
  }
  mesh.setVerticesData(VertexBuffer.PositionKind, at);
  setWater(mesh, (x, z) => {
    const shore = Math.max(0, 1 - Math.hypot(x, z) / poolEdge(Math.atan2(x, z)));
    return { flowX: 0, flowZ: 0, shore, column: POOL_DEPTH * shore };
  });
  mesh.material = water;
  mesh.receiveShadows = true;
  return mesh;
}

/** The bog's dark pools, with a few lily pads on each, and the clear shallow puddles on the fight's floor. */
function pools(ctx: ArenaScene, root: TransformNode, own: <M extends Material>(m: M) => M, radius: number): void {
  const rand = seededRandom(32), water = own(waterMaterial(ctx.scene, "mire-water", POOLS));
  const shallow = own(waterMaterial(ctx.scene, "mire-puddle", PUDDLES));
  water.zOffset = shallow.zOffset = -2;
  const spots = mirePools(radius);
  scatter(ctx, root, [[pool(ctx, "mire-pool", water), 0.02]], spots, false);
  scatter(ctx, root, [[pool(ctx, "mire-puddle", shallow), 0.02]], mirePuddles(radius), false);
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
 * clumps, dark pools, puddles full of sky, the drowned giant leaning over it all and dead snags fading into the murk.
 */
function build(ctx: ArenaScene, radius: number) {
  const { root, own } = lookRoot(ctx.scene, "mire");
  const rand = seededRandom(31);
  const ground = patchy("moss", 1.4, 1.75, 9, 3, GROUND_TILE_M / 3);
  const floor = rimmed(radius, bog(radius, mirePuddles(radius)), ground, 10);
  stage(ctx, root, own, radius, { floor, ground, surface: { wet: 0.5 } });
  arenaGrowth(ctx, root, floor, [{ kind: "lawn", from: 0, to: radius + 1, size: SHORT_COVER_M, density: 0.8, onGreen: true, seed: 30 }]);
  arenaGrowth(ctx, root, ground, [
    { kind: "lawn", from: radius + 0.8, to: radius + 13, size: 0.3, density: 0.6, clumpM: 2.4, seed: 31 },
    { kind: "reed", from: radius + 2, to: radius + 14, size: 1.1, density: 0.16, clumpM: 1.3, seed: 33 },
    { kind: "fern", from: radius + 1.2, to: radius + 11, size: 1.3, density: 0.14, clumpM: 1.6, seed: 34 },
  ]);
  farHills(ctx, root, { ramp: "moss", tone: 1.5, fromM: radius + 60, toM: radius + 84, heightM: 10, seed: 9 });
  mirrorSky(ctx.scene, ctx.sky.colorUniforms);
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
