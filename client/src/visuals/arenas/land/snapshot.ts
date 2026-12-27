/**
 * A fight's arena is the overworld itself: the land round the spot it began, built by the overworld's own chunk builder
 * into the arena's scene, turned and in metres, with the ring cleared (clearing.ts). Built a slice at a time, so it can
 * be spread over the black before a fight.
 */
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  chunkKey, chunksNear, CHUNK_TILES, clearTiles, distToRect, flowKey, inArena, regionAt, TILE_M, type FightPlace, type Flow, type Rect,
  type Vec2, type WorldMap,
} from "@infinite-tower/shared";
import { waterMap } from "../../../modes/overworld/water.js";
import { ownOutline } from "../../battle/pixel.js";
import type { ArenaScene } from "../../battle/scene.js";
import { setBladeFrame } from "../../overworld/bladeMaterial.js";
import { PLANT_COST, floraOf } from "../../overworld/plants/kinds.js";
import type { ChunkPlants } from "../../overworld/plants/plantChunk.js";
import { plantAll, type Planted } from "../../overworld/plants/planted.js";
import { loadSceneryModels, type SceneryModels } from "../../overworld/sceneryDrawn.js";
import { buildChunk, type ChunkCut, type ChunkDrawing } from "../../overworld/terrain.js";
import { terrainArt, type TerrainArt } from "../../overworld/terrainArt.js";
import { quality } from "../../quality.js";
import { campfireLights } from "../../regions/index.js";
import type { MapLight } from "../../sky/sky.js";
import { placeArenaTrees, type ArenaTree } from "../../trees/arenaTrees.js";
import { clearSpace } from "../../trees/treePlugin.js";
import { mirrorSky } from "../../water/skyShare.js";
import { clearing, fireStays } from "./clearing.js";
import { farLandmarks, farShape, treeIn } from "./far.js";
import { ringTurf, SHORT_COVER_M } from "./turf.js";

/** The land is whole this far from the middle, and only its shape (far.ts) past there, tiles. */
const WHOLE_TILES = 20;
/** In a town further ahead: from afar its houses and its keep are bare boxes, and they fill the view as a fight begins. */
const TOWN_AHEAD_TILES = 44;
/** Grass is thickest this near the middle, and trees throw shadows: further than either is seen from in the ring. */
const CLOSE_GRASS_TILES = 12, SHADE_TILES = 16;
/** What stands further past the ring than this (m) throws no shadow that's seen in it. */
const SHADES_IN_M = 14;
/** Asked for as the game starts, long before a fight. */
const MODELS_WAIT_MS = 60_000;
const CARD_TURN_RAD = 0.03;

/** The world as the client holds it. */
export interface Land {
  map: WorldMap;
  flow: ReadonlyMap<string, Flow>;
  /** What the overworld has painted already (WorldDrawing.groundOf). */
  ground(chunk: Rect): DynamicTexture | null;
}

export interface LandArt { art: TerrainArt; models(): SceneryModels | null | undefined }

/** Made once with the arena's scene: its materials and models are kept between fights. */
export function landArt(scene: Scene): LandArt {
  let models: SceneryModels | null | undefined;
  void loadSceneryModels(scene, MODELS_WAIT_MS).then((m) => { models = m; }, () => { models = null; });
  return { art: terrainArt(scene), models: () => models };
}

/**
 * The fires near a fight, but not one in the ring, which isn't drawn. None throws shadows: from out there they're too
 * faint to see, and would draw each fighter six times over.
 */
export function lightsNear(map: WorldMap, place: FightPlace, reachTiles: number, radiusM: number): MapLight[] {
  const off = (l: MapLight) => Math.hypot(l.at.x - place.x, l.at.z - place.z);
  return campfireLights(map).filter((l) => off(l) < reachTiles && fireStays(place, l.at, clearTiles(radiusM))).map((l) => ({
    ...l, at: { ...inArena(place, l.at), y: l.at.y * TILE_M }, rangeM: l.rangeM * TILE_M, unshadowed: true,
  }));
}

export function* landArena(
  ctx: ArenaScene, own: LandArt, land: Land, place: FightPlace, radiusM: number, root: TransformNode, lights: readonly MapLight[],
): Generator<void, void> {
  const { scene, sky, camera } = ctx, clear = clearTiles(radiusM);
  mirrorSky(scene, sky.colorUniforms);
  // Without its models the land would be drawn with its old sprites.
  while (own.models() === undefined) yield;
  const cleared = clearing(land.map, place, clear), { map } = cleared;
  yield;
  const flow = nearFlow(land.flow, place), water = waterMap(map, flow);
  const put = (node: TransformNode) => {
    const at = inArena(place, { x: 0, z: 0 });
    node.parent = root;
    node.scaling.setAll(TILE_M);
    node.rotation.y = -place.turnRad;
    node.position.set(at.x, 0, at.z);
    node.computeWorldMatrix(true);
  };
  const inRing = (p: Vec2) => Math.hypot(p.x - place.x, p.z - place.z) < clear;
  const flora: ChunkPlants["flora"] = new Map();
  const cut: ChunkCut = {
    put,
    scenery: cleared.scenery,
    landmarks: cleared.landmarks,
    props: (props) => props.filter((p) => p.kind === "chips" || !inRing(p)),
    plants: (plants) => trimmed(plants, inRing, (r) => distToRect(r, place.x, place.z) < CLOSE_GRASS_TILES),
    flora(of) {
      for (const [kind, spots] of of) flora.set(kind, [...flora.get(kind) ?? [], ...spots]);
    },
    ground(chunk) {
      const picture = land.ground(chunk);
      return picture && { picture, otherwise: cleared.otherwise(chunk) };
    },
  };
  const drawings: ChunkDrawing[] = [], trees: ArenaTree[] = [], whole = new Set<string>();
  root.onDisposeObservable.addOnce(() => { for (const d of drawings) d.dispose(); });
  for (const rect of wholeChunks(map, place)) {
    const job = buildChunk(scene, map, water, rect, own.art, lights, own.models() ?? null, cut);
    let step = job.next();
    while (!step.done) { yield; step = job.next(); }
    const d = step.value;
    drawings.push(d);
    whole.add(chunkKey(rect.x, rect.z));
    for (const m of d.meshes) scene.addMesh(m);
    for (const m of d.meshes) if (m.material) ownOutline(m.material);
    for (const [m, only] of d.casters) if (nearRing(m, radiusM + SHADES_IN_M)) sky.castShadows(m, only);
    for (const m of d.coarse) m.setEnabled(false);
    for (const t of d.trees) trees.push(treeIn(place, t.name, t.spot, Math.hypot(t.spot.x - place.x, t.spot.z - place.z) < SHADE_TILES));
    yield;
  }
  const low = new TransformNode("arena-plants", scene), planted: Planted[] = [];
  put(low);
  for (const [kind, spots] of flora) {
    planted.push(plantAll(scene, low, `grass-${kind}-arena`, floraOf(kind), spots, around(place)));
    planted.at(-1)!.mesh.receiveShadows = true;
    yield;
  }
  const turf = yield* ringTurf(scene, map, place, clear, low);
  if (turf) planted.push(turf);
  yield* farShape(scene, map, place, whole, root, put, trees);
  farLandmarks(scene, map, place, whole, own.art.solids, root, put);
  yield;
  placeArenaTrees(ctx, root, trees);

  const { cos, sin } = { cos: Math.cos(place.turnRad) / TILE_M, sin: Math.sin(place.turnRad) / TILE_M };
  const frame = { cos, sin, x: place.x, z: place.z };
  let faced = NaN, last = performance.now();
  const keep = scene.onBeforeRenderObservable.add(() => {
    const eye = camera.globalPosition, now = performance.now(), dt = (now - last) / 1000;
    last = now;
    clearSpace.tiles = 0;
    setBladeFrame(scene, eye, quality.pick(PLANT_COST).lawn.reach.to, [], frame);
    const ax = eye.x * cos + eye.z * sin + place.x, az = eye.z * cos - eye.x * sin + place.z, local = { x: ax, y: eye.y / TILE_M, z: az };
    for (const p of planted) p.frame(local);
    for (const d of drawings) d.still(dt, local, sky);
    const yaw = camera.rotation.y + place.turnRad;
    if (!(Math.abs(yaw - faced) < CARD_TURN_RAD)) { faced = yaw; for (const d of drawings) d.face(yaw); }
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(keep));
}

/** The chunks drawn whole: those all round, and in a town out to where one looks. */
export function wholeChunks(map: WorldMap, place: FightPlace): Rect[] {
  if (regionAt(map, place.x, place.z).theme !== "kingdom") return chunksNear(map.bounds, place.x, place.z, WHOLE_TILES);
  return chunksNear(map.bounds, place.x, place.z, TOWN_AHEAD_TILES).filter((r) => {
    if (distToRect(r, place.x, place.z) <= WHOLE_TILES) return true;
    const { x, z } = inArena(place, { x: r.x + r.w / 2, z: r.z + r.h / 2 });
    return z > 0 && Math.abs(x) < z + CHUNK_TILES * TILE_M;
  });
}

function nearRing(mesh: AbstractMesh, withinM: number): boolean {
  const { centerWorld: c, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
  return Math.hypot(c.x, c.z) - radiusWorld < withinM;
}

const around = ({ x, z }: Vec2): Rect => ({ x: x - WHOLE_TILES, z: z - WHOLE_TILES, w: 2 * WHOLE_TILES, h: 2 * WHOLE_TILES });

/** Where fighters stand only what's shorter than an ankle grows; its grass is turf.ts's. */
function trimmed({ grass, flora }: ChunkPlants, inRing: (p: Vec2) => boolean, near: (r: Rect) => boolean): ChunkPlants {
  const most = SHORT_COVER_M / TILE_M;
  const out = <S extends Vec2>(spots: S[]) => spots.filter((s) => !inRing(s));
  for (const [kind, spots] of flora) {
    const { height } = floraOf(kind), kept = spots.filter((s) => !inRing(s) || height * s.high < 3 * most);
    if (kept.length) flora.set(kind, kept);
    else flora.delete(kind);
  }
  const close = grass.close.filter(({ cell }) => near(cell)).map(({ cell, spots }) => ({ cell, spots: out(spots) }));
  return { grass: { ...grass, lawn: out(grass.lawn), close }, flora };
}

function nearFlow(flow: ReadonlyMap<string, Flow>, at: Vec2): Map<string, Flow> {
  const near = new Map<string, Flow>(), r = WHOLE_TILES + 2 * CHUNK_TILES;
  for (let x = Math.floor(at.x - r); x < at.x + r; x++) {
    for (let z = Math.floor(at.z - r); z < at.z + r; z++) {
      const key = flowKey(x, z), f = flow.get(key);
      if (f) near.set(key, f);
    }
  }
  return near;
}
