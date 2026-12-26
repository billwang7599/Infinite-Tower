import type { Camera } from "@babylonjs/core/Cameras/camera.js";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import { Scene } from "@babylonjs/core/scene.js";
import type { Entity, Vec3 } from "@infinite-tower/shared";
import { cameraTuning, type CameraTuning } from "../../modes/battle/camera.js";
import type { BattleContext } from "../../modes/battle/context.js";
import type { PlayerLook } from "../characters.js";
import { preloadModels } from "../models/load.js";
import { preloadTrees } from "../trees/treeModels.js";
import { BLOOM_THRESHOLD, bloomFollowsExposure } from "../post/bloomExposure.js";
import { antialias } from "../post/antialias.js";
import { atmosphere } from "../post/atmosphere.js";
import { quality, tierRank } from "../quality.js";
import { ARENA_AIR } from "../post/places.js";
import { sceneDepth } from "../post/depth.js";
import { createSky, type Sky } from "../sky/sky.js";
import type { HeldBow } from "./bow.js";
import type { HitStop, Impact } from "./impact.js";
import { contactShadows, type ContactShadows } from "./contact.js";
import { createMaterials, type Materials } from "./materials.js";
import type { DamageNumber } from "./numbers.js";
import { TOON_ON } from "../toon/flag.js";
import { makeToon, toonFighters, type ToonMesh } from "../toon/fighters.js";
import { loadPersonMesh } from "./person/mesh.js";
import { pixelFlags, pixelPost, pixelScale, type PixelFlags } from "./pixel.js";
import { createSkillKit, type SkillKit } from "./skills.js";

export interface ArenaScene {
  scene: Scene;
  camera: UniversalCamera;
  sky: Sky;
  materials: Materials;
  skills: SkillKit;
  nodes: Map<Entity, TransformNode>;
  looks: Map<Entity, PlayerLook<StandardMaterial>>;
  bows: Map<Entity, HeldBow>;
  /** Camera shake amplitude, decaying. Hard hits add to it. */
  shake: number;
  impacts: Map<Entity, Impact>;
  hitStops: Map<Entity, HitStop>;
  numbers: DamageNumber[];
  battle: BattleContext;
  pixel: PixelFlags;
  /** The battle view the settings pick now (or the dev `?cam=` flag). */
  tuning(): CameraTuning;
  /** The cel look for what's loaded into the arena (models/), or null with `?toon=0`. */
  toon: ToonMesh | null;
  /** The soft patch under each fighter's feet (Medium and up); a bare stand-in arena has none. */
  contact?: ContactShadows;
}

const FLOOR_REACH_M = 30;

export function createBattleScene(engine: AbstractEngine, battle: BattleContext): ArenaScene {
  const scene = new Scene(engine);

  const camera = new UniversalCamera("camera", new Vector3(0, 4, -16), scene);
  const search = import.meta.env.DEV ? location.search : "", view = cameraTuning(search);
  const tuning = () => view;
  camera.inputs.clear(); // it follows the battle mode's view

  const sky = createSky(scene);
  const pixel = pixelFlags(search);
  postProcess(scene, camera, pixel, sky);
  const materials = createMaterials(scene);
  const floorY = (at: Vec3) =>
    at.y - (battle.fight?.physics.floorBelow(at.x, at.y, at.z, FLOOR_REACH_M) ?? 0);
  const nodes = new Map<Entity, TransformNode>();
  const toon = TOON_ON
    ? makeToon(scene, () => pixel.scale === null ? 1 : pixelScale(pixel, engine.getRenderHeight()))
    : null;
  if (toon) toonFighters(scene, nodes, toon);
  preloadModels(scene);
  void loadPersonMesh(search);
  preloadTrees(scene);
  return {
    scene, camera, sky, materials, skills: createSkillKit(scene, floorY, materials.slashFx),
    nodes, looks: new Map(), bows: new Map(), shake: 0, impacts: new Map(), hitStops: new Map(), numbers: [],
    battle, pixel, tuning, toon, contact: contactShadows(scene, () => tierRank(quality.tier()) >= tierRank("medium")),
  };
}

function postProcess(scene: Scene, camera: Camera, pixel: PixelFlags, sky: Sky): void {
  const pipeline = new DefaultRenderingPipeline("post", true, scene, [camera]);
  // Pixel art takes MSAA, at its low resolution: FXAA would smear the textures' pixels too.
  if (pixel.scale === null && pixel.aa) antialias(pipeline);
  else {
    pipeline.samples = pixel.aa ? 4 : 1;
    pipeline.fxaaEnabled = false;
  }
  // Only what's brighter than lit white blooms: the sun, fire, glints and skill light, never a lit wall.
  pipeline.bloomEnabled = true;
  pipeline.bloomThreshold = BLOOM_THRESHOLD;
  pipeline.bloomWeight = 0.5;
  pipeline.bloomKernel = pixel.scale !== null && pixel.fixed ? 16 : 64;
  // A quarter of the size, so the same few taps spread twice as wide: a soft glow round the sun, and cheaper.
  pipeline.bloomScale = 0.25;
  bloomFollowsExposure(scene, pipeline);
  // Tone mapping and the grade are the place's mood (mood/), set on the scene's image processing by the sky.
  pipeline.imageProcessingEnabled = true;
  pixelPost(scene, camera, pixel, sky);
  atmosphere(scene, camera, ARENA_AIR, sceneDepth(scene, camera));
}
