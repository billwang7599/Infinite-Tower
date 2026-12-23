import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { colorMaterial } from "../../materials.js";
import type { ArenaLookDef } from "../index.js";
import {
  floor, hazedRings, litRound, lookRoot, patches, ringSpots, scatter, settle, speckled, tuft, type FarSprite,
} from "../parts.js";
import { arenaGrass, arenaGround } from "../land.js";
import { MOODS } from "../../mood/moods.js";
import { scenery } from "./scenery.js";

const SKY = MOODS.meadow.sky;
const DIRT = "#5e4b38";
const FOREST_SHORT = { root: "#2e4227", tip: "#7f8f52", patch: "#4a6138", heightTiles: 0.34, density: 1, tall: false };
const FOREST_TALL = { root: "#1f2d1a", tip: "#86935a", patch: "#a5a46a", heightTiles: 0.95, density: 1, tall: true };

const FAR_PINE: FarSprite = {
  widthPx: 26, heightPx: 64, heightM: 9.1,
  draw(pen) {
    for (const [top, bottom, half] of [[22, 64, 13], [0, 36, 8.5]] as const) {
      for (let y = top; y < bottom; y++) {
        litRound(pen, 13, y, Math.max(1, Math.round(half * (y - top + 1) / (bottom - top))), y === bottom - 1);
      }
    }
  },
};

function build(ctx: ArenaScene, radius: number) {
  const { scene } = ctx;
  const { root, own } = lookRoot(scene, "forest-clearing");
  const rand = seededRandom(7);

  const moss = own(speckled(scene, "forest-moss", {
    base: "#34492c", specks: ["#3e5733", "#2b3d25", "#4a6138", "#24331f"], count: 900, maxRadiusPx: 5, seed: 1,
  }, 18));
  const dirt = own(speckled(scene, "forest-dirt", {
    base: DIRT, specks: ["#6b5741", "#4f3e2e", "#76624a", "#433426"], count: 900, maxRadiusPx: 4, seed: 2,
  }, 6));
  floor(ctx, root, moss, dirt, radius);
  arenaGround([moss, dirt]);
  arenaGrass(ctx, root, [
    { look: FOREST_SHORT, from: radius + 0.9, to: radius + 13, density: 1, seed: 11 },
    { look: FOREST_TALL, from: radius + 3.5, to: radius + 14, density: 0.5, clumpM: 1.6, seed: 12 },
  ]);

  const cone = (name: string, height: number, top: number, bottom: number, tessellation = 7) =>
    MeshBuilder.CreateCylinder(name, { height, diameterTop: top, diameterBottom: bottom, tessellation }, scene);
  const bark = own(colorMaterial(scene, "forest-bark", new Color3(0.24, 0.17, 0.12)));
  hazedRings(ctx, root, own, "forest-far-pine", FAR_PINE, { color: new Color3(0.1, 0.19, 0.15), sky: SKY },
    { rand, count: 72, near: radius + 30, far: radius + 50 });
  scenery(ctx, root, radius);

  const grass = tuft(scene, "forest-tuft", 0.45);
  grass.material = own(colorMaterial(scene, "forest-tuft", new Color3(0.3, 0.38, 0.18)));
  scatter(ctx, root, [[grass, 0]], ringSpots(rand, 70, radius + 0.6, radius + 6, 0.7, 1.3), false);
  patches(ctx, root, own, "forest-leaf-litter",
    { base: "#58432f", specks: ["#6a4f35", "#4a3826", "#73563a", "#3e3020"] },
    ringSpots(rand, 16, 2, radius - 1, 0.5, 1.4));
  patches(ctx, root, own, "forest-moss-patch",
    { base: "#2e4227", specks: ["#384f2e", "#26371f", "#41593a", "#1f2d1a"] },
    ringSpots(rand, 24, radius + 1.2, radius + 10, 0.8, 2.2));
  const capMat = own(colorMaterial(scene, "forest-cap", new Color3(0.72, 0.45, 0.32)));
  const cap = MeshBuilder.CreateSphere("forest-cap", { diameter: 0.18, segments: 4, slice: 0.5 }, scene);
  cap.material = capMat;
  const stem = cone("forest-stem", 0.12, 0.05, 0.06, 5);
  stem.material = own(colorMaterial(scene, "forest-stem", new Color3(0.82, 0.78, 0.66)));
  scatter(ctx, root, [[stem, 0.06], [cap, 0.11]], ringSpots(rand, 26, radius + 1.2, radius + 4, 0.8, 1.5), false);

  const fern = MeshBuilder.CreateSphere("forest-fern", { diameter: 1, segments: 4 }, scene);
  fern.scaling.y = 0.5;
  fern.bakeCurrentTransformIntoVertices();
  fern.material = own(colorMaterial(scene, "forest-fern", new Color3(0.18, 0.3, 0.14)));
  scatter(ctx, root, [[fern, 0.15]], ringSpots(rand, 40, radius + 1.6, radius + 5, 0.6, 1.4));

  const log = MeshBuilder.CreateCylinder("forest-log", { height: 3, diameter: 0.5, tessellation: 8 }, scene);
  log.rotation.z = Math.PI / 2;
  log.bakeCurrentTransformIntoVertices();
  log.material = bark;
  scatter(ctx, root, [[log, 0.25]], ringSpots(rand, 6, radius + 2, radius + 8, 0.8, 1.3));

  return settle(ctx, root);
}

export const FOREST_CLEARING: ArenaLookDef = {
  env: MOODS.meadow,
  floor: Color3.FromHexString(DIRT),
  build,
};
