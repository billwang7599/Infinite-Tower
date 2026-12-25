import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline.js";
import { Scene } from "@babylonjs/core/scene.js";
import { PLAYER_LOOK, type EnemyId, type Entity, type Look, type WornGear } from "@infinite-tower/shared";
import type { SpriteView } from "../../gfx/views.js";
import type { OverworldState } from "../../modes/overworld/components.js";
import { LENS } from "../../modes/overworld/lens.js";
import { drawAlert, drawCrossedSwords } from "../characters.js";
import { byEnemy } from "../enemies/index.js";
import { bloomFollowsExposure } from "../post/bloomExposure.js";
import { antialias } from "../post/antialias.js";
import { atmosphere } from "../post/atmosphere.js";
import { OVERWORLD_AIR } from "../post/places.js";
import { sceneDepth } from "../post/depth.js";
import { tiltShift } from "../post/tiltShift.js";
import { createSky, type Sky } from "../sky/sky.js";
import { holdMarks } from "./marks.js";
import { LookCache } from "./lookCache.js";
import { Pictures, type Paints } from "./pictures.js";
import { spriteMaterial, type SpriteDraw } from "../sprites.js";
import { blobTexture } from "../textures.js";

export interface OverworldScene {
  scene: Scene;
  camera: UniversalCamera;
  sky: Sky;
  materials: {
    enemies: Record<EnemyId, Pictures<StandardMaterial>>;
    alert: StandardMaterial;
    fighting: StandardMaterial;
    pile: StandardMaterial;
    bedroll: StandardMaterial;
    blob: StandardMaterial;
    looks: LookCache<StandardMaterial>;
    /** People mid-step (steps.ts), only while someone who looks like that walks. */
    steps: LookCache<StandardMaterial>;
    names: Map<string, StandardMaterial>;
  };
  state: OverworldState;
  /** The local player's look and what they wear, as others see them: each the same object until it changes. */
  look: () => Look;
  worn: () => WornGear;
  yawRad: number;
  /** How far people lean back (leanFor). */
  leanRad: number;
  /** Players drawn aside, so ones on one spot don't draw as one (spread.ts). */
  spread: Map<Entity, number>;
}

/** Radians every upright picture leans back from vertical, toward facing the camera, seen from a little above. */
export const SPRITE_TILT_RAD = 0.3;
/** A monster's or a thing's feet are this share of its picture's height above the bottom edge; a person's: figure.ts. */
export const FOOT_SHARE = 0.1;

/**
 * How far people, their names and what they say lean back: not at all seen from the level or below (they'd lie back
 * from the camera), as every picture does from a little above, and further once the camera is so high that they'd be
 * seen as little more than the tops of their heads. `viewRad`: how far down it looks.
 */
export const leanFor = (viewRad: number): number =>
  Math.max(SPRITE_TILT_RAD * Math.min(1, Math.max(0, viewRad / LEANS_FROM_RAD)), viewRad - MOST_FORESHORTENED_RAD);
const LEANS_FROM_RAD = (25 * Math.PI) / 180;
const MOST_FORESHORTENED_RAD = (40 * Math.PI) / 180;

/**
 * Where what's `tiles` up someone's picture goes: straight over their feet as they usually lean, and along their lean,
 * so it clears their head, once they lean much further.
 */
export function overHead(tiles: number, leanRad: number): { back: number; up: number } {
  const usual = Math.min(leanRad, SPRITE_TILT_RAD), further = Math.min(1, (leanRad - usual) / SPRITE_TILT_RAD);
  return {
    back: tiles * (Math.sin(leanRad) - Math.sin(usual) * (1 - further)),
    up: tiles * (Math.cos(leanRad) / Math.cos(usual)),
  };
}

/** The share of a tile's-size a name or a bubble is drawn at, so it reads much the same however far off it is. */
export const labelScale = (distTiles: number): number => Math.min(2.2, Math.max(0.4, distTiles / LABEL_SIZED_AT_TILES));
const LABEL_SIZED_AT_TILES = 11;

export function createOverworldScene(
  engine: AbstractEngine, state: OverworldState, worn: () => WornGear = () => ({}),
  look: () => Look = () => PLAYER_LOOK,
): OverworldScene {
  const scene = new Scene(engine);
  scene.skipPointerMovePicking = true;
  const camera = new UniversalCamera("overworld-camera", new Vector3(0, 15, -13), scene);
  camera.fov = LENS.fovRad;
  // Near enough that a wall or a person it stands close by isn't cut open; as far as the land goes (farLand.ts).
  camera.minZ = 0.15;
  camera.maxZ = 700;
  camera.inputs.clear();
  const sky = createSky(scene);
  postProcess(camera);
  const sprite = (name: string, draw: SpriteDraw) => spriteMaterial(scene, name, draw);
  const materials: OverworldScene["materials"] = {
    enemies: byEnemy(({ sprite: s }, id) => spritePictures(scene, `overworld-${id}`, { ...s.views, side: s.draw })),
    alert: sprite("overworld-alert", drawAlert),
    fighting: sprite("overworld-fighting", drawCrossedSwords),
    pile: sprite("overworld-pile", drawPile),
    bedroll: sprite("overworld-bedroll", drawBedroll),
    blob: blobMaterial(scene),
    looks: new LookCache((material) => material.dispose(true, true)),
    steps: new LookCache((material) => material.dispose(true, true), 0),
    names: new Map(),
  };
  holdMarks(scene, materials);
  return { scene, camera, sky, state, look, worn, yawRad: 0, leanRad: SPRITE_TILT_RAD, spread: new Map(), materials };
}

type Draws = Partial<Record<SpriteView, SpriteDraw>>;

/** A sprite's pictures, one for each view drawn; `left`: any that turned left isn't the other's mirror image. */
export function spritePictures(
  scene: Scene, name: string, draws: { side: SpriteDraw } & Draws, left: Draws = {},
): Pictures<StandardMaterial> {
  const paints = (of: Draws, way = ""): Paints<StandardMaterial> => Object.fromEntries(Object.entries(of).map(
    ([view, draw]) => [view, () => spriteMaterial(scene, `${name}-${view}${way}`, draw)]));
  return new Pictures({ ...paints(draws), side: paints({ side: draws.side }).side! }, paints(left, "-left"));
}

export function cutoutMaterial(scene: Scene, name: string, tex: DynamicTexture): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseTexture = tex;
  m.useAlphaFromDiffuseTexture = true;
  m.transparencyMode = Material.MATERIAL_ALPHATEST;
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  m.disableLighting = true;
  m.emissiveColor = Color3.White();
  return m;
}

export function standingQuad(scene: Scene, name: string, width: number, height: number, footShare = 0): Mesh {
  const m = MeshBuilder.CreatePlane(name, { width, height }, scene);
  m.bakeTransformIntoVertices(Matrix.Translation(0, height * (0.5 - footShare), 0));
  m.rotation.x = SPRITE_TILT_RAD;
  return m;
}

export const drawPile: SpriteDraw = (px) => {
  const outline = "#1b1b2a", sack = "#a07f4f", light = "#c29c62", shade = "#6e5434", cord = "#4a2f1c";
  const bone = "#efe6cf", glint = "#ffe9a0";
  px(5, 13, 14, 8, outline);
  px(6, 11, 12, 11, outline);
  px(9, 8, 6, 4, outline);
  px(14, 4, 3, 7, outline);
  px(15, 5, 1, 6, bone);
  px(14, 5, 1, 1, bone);
  px(7, 12, 10, 9, sack);
  px(6, 14, 12, 6, sack);
  px(8, 13, 3, 5, light);
  px(14, 15, 3, 5, shade);
  px(7, 20, 10, 1, shade);
  px(10, 9, 4, 3, sack);
  px(9, 11, 6, 1, cord);
  px(6, 3, 1, 3, glint);
  px(5, 4, 3, 1, glint);
  px(19, 8, 1, 1, glint);
};

const drawBedroll: SpriteDraw = (px) => {
  const outline = "#1b1b2a", wool = "#5f6b3a", light = "#7a8750", shade = "#434c28", end = "#8a9660";
  const stripe = "#c8642a", cord = "#4a2f1c", paper = "#efe6cf", ink = "#6b6258";
  px(4, 13, 15, 10, outline);
  px(3, 14, 17, 8, outline);
  px(18, 14, 4, 8, outline);
  px(19, 13, 2, 10, outline);
  px(4, 14, 15, 8, wool);
  px(4, 14, 15, 2, light);
  px(4, 20, 15, 2, shade);
  px(9, 14, 2, 8, stripe);
  px(19, 14, 2, 8, end);
  px(18, 15, 4, 6, end);
  px(19, 16, 2, 4, shade);
  px(20, 17, 1, 2, end);
  px(6, 13, 1, 10, cord);
  px(15, 13, 1, 10, cord);
  px(12, 8, 5, 7, outline);
  px(13, 9, 3, 5, paper);
  px(13, 10, 3, 1, ink);
  px(13, 12, 2, 1, ink);
};

function blobMaterial(scene: Scene): StandardMaterial {
  const m = new StandardMaterial("overworld-blob", scene);
  m.diffuseTexture = blobTexture(scene);
  m.useAlphaFromDiffuseTexture = true;
  m.diffuseColor = Color3.Black();
  m.disableLighting = true;
  m.zOffset = -2;
  return m;
}

function postProcess(camera: UniversalCamera): void {
  const scene = camera.getScene();
  const post = new DefaultRenderingPipeline("overworld-post", true, scene, [camera]);
  antialias(post);
  // Only what's brighter than lit white blooms: the sun, fire and glints, never a lit wall.
  post.bloomEnabled = true;
  post.bloomThreshold = 2;
  post.bloomWeight = 0.5;
  post.bloomKernel = 64;
  post.bloomScale = 0.25;
  bloomFollowsExposure(scene, post);
  // Tone mapping and the grade are the place's mood (mood/), set on the scene's image processing by the sky.
  post.imageProcessingEnabled = true;
  tiltShift(camera);
  atmosphere(scene, camera, OVERWORLD_AIR, sceneDepth(scene, camera));
}
