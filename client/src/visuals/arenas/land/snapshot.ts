/**
 * A fight's arena is the overworld itself: the land round the spot it began, built by the overworld's own chunk builder
 * into the arena's scene, turned and in metres, with the ring cleared (clearing.ts). Built a slice at a time, so it can
 * be spread over the black before a fight.
 */
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  chunkKey, chunksNear, CHUNK_TILES, distToRect, flowKey, inArena, TILE_M, type FightPlace, type Flow, type Rect,
  type Vec2, type WorldMap,
} from "@infinite-tower/shared";
import { waterMap } from "../../../modes/overworld/water.js";
import { ownOutline } from "../../battle/pixel.js";
import type { ArenaScene } from "../../battle/scene.js";
import type { PropSpot } from "../../models/place.js";
import { setBladeFrame } from "../../overworld/bladeMaterial.js";
import { farCell } from "../../overworld/farLand.js";
import { PLANT_COST, floraOf } from "../../overworld/plants/kinds.js";
import type { ChunkPlants } from "../../overworld/plants/plantChunk.js";
import { loadSceneryModels, type SceneryModels } from "../../overworld/sceneryDrawn.js";
import { buildChunk, type ChunkCut, type ChunkDrawing } from "../../overworld/terrain.js";
import { terrainArt, type TerrainArt } from "../../overworld/terrainArt.js";
import { quality } from "../../quality.js";
import { campfireLights } from "../../regions/index.js";
import type { MapLight } from "../../sky/sky.js";
import { placeArenaTrees, type ArenaTree } from "../../trees/arenaTrees.js";
import { clearSpace } from "../../trees/treePlugin.js";
import { mirrorSky } from "../../water/skyShare.js";
import { clearing } from "./clearing.js";
import { ringTurf, SHORT_COVER_M } from "./turf.js";

/** Solid things stand at least this far past the ring (m), so none hangs over the fight or into the camera. */
const PAST_RING_M = 1.5;
/** The land is whole this far from the middle, and only its shape (farLand.ts) from there to `far`, tiles. */
const WHOLE_TILES = 20, FAR_TILES = 72;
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

export function lightsNear(map: WorldMap, place: FightPlace, reachTiles: number): MapLight[] {
  return campfireLights(map).filter((l) => Math.hypot(l.at.x - place.x, l.at.z - place.z) < reachTiles)
    .map((l) => ({ ...l, at: { ...inArena(place, l.at), y: l.at.y * TILE_M }, rangeM: l.rangeM * TILE_M }));
}

export function* landArena(
  ctx: ArenaScene, own: LandArt, land: Land, place: FightPlace, radiusM: number, root: TransformNode, lights: readonly MapLight[],
): Generator<void, void> {
  const { scene, sky, camera } = ctx, clearTiles = (radiusM + PAST_RING_M) / TILE_M;
  mirrorSky(scene, sky.colorUniforms);
  // Without its models the land would be drawn with its old sprites.
  while (own.models() === undefined) yield;
  const cleared = clearing(land.map, place, clearTiles), { map } = cleared;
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
  const inRing = (p: Vec2) => Math.hypot(p.x - place.x, p.z - place.z) < clearTiles;
  const cut: ChunkCut = {
    put,
    scenery: cleared.scenery,
    landmarks: cleared.landmarks,
    props: (props) => props.filter((p) => p.kind === "chips" || !inRing(p)),
    plants: (plants) => trimmed(plants, inRing),
    ground(chunk) {
      const picture = land.ground(chunk);
      return picture && { picture, otherwise: cleared.otherwise(chunk) };
    },
  };
  const drawings: ChunkDrawing[] = [], trees: ArenaTree[] = [], whole = new Set<string>();
  root.onDisposeObservable.addOnce(() => { for (const d of drawings) d.dispose(); });
  for (const rect of chunksNear(map.bounds, place.x, place.z, WHOLE_TILES)) {
    const job = buildChunk(scene, map, water, rect, own.art, lights, own.models() ?? null, cut);
    let step = job.next();
    while (!step.done) { yield; step = job.next(); }
    const d = step.value;
    drawings.push(d);
    whole.add(chunkKey(rect.x, rect.z));
    for (const m of d.meshes) scene.addMesh(m);
    for (const m of d.meshes) if (m.material) ownOutline(m.material);
    for (const [m, only] of d.casters) sky.castShadows(m, only);
    for (const m of d.coarse) m.setEnabled(false);
    for (const t of d.trees) trees.push(treeIn(place, t.name, t.spot, true));
    yield;
  }
  const turf = yield* ringTurf(scene, map, place, clearTiles, put, new TransformNode("arena-turf", scene));
  yield* farShape(scene, map, place, whole, root, put, trees);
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
    turf?.frame(local);
    for (const d of drawings) d.still(dt, local, sky);
    const yaw = camera.rotation.y + place.turnRad;
    if (!(Math.abs(yaw - faced) < CARD_TURN_RAD)) { faced = yaw; for (const d of drawings) d.face(yaw); }
  });
  root.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(keep));
}

const treeIn = (place: FightPlace, name: ArenaTree["name"], spot: PropSpot, shadow: boolean): ArenaTree => ({
  name, shadow, spot: { ...inArena(place, spot), y: (spot.y ?? 0) * TILE_M, scale: spot.scale * TILE_M, yaw: spot.yaw - place.turnRad },
});

/** Where fighters stand only what's shorter than an ankle grows; its grass is turf.ts's. */
function trimmed({ grass, flora }: ChunkPlants, inRing: (p: Vec2) => boolean): ChunkPlants {
  const most = SHORT_COVER_M / TILE_M;
  const out = <S extends Vec2>(spots: S[]) => spots.filter((s) => !inRing(s));
  for (const [kind, spots] of flora) {
    const { height } = floraOf(kind), kept = spots.filter((s) => !inRing(s) || height * s.high < 3 * most);
    if (kept.length) flora.set(kind, kept);
    else flora.delete(kind);
  }
  const close = grass.close.map(({ cell, spots }) => ({ cell, spots: out(spots) }));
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

const farLooks = new WeakMap<Scene, StandardMaterial>();
function farLook(scene: Scene): StandardMaterial {
  let m = farLooks.get(scene);
  if (!m) {
    farLooks.set(scene, m = new StandardMaterial("arena-far-land", scene));
    m.specularColor = Color3.Black();
    ownOutline(m);
  }
  return m;
}

function* farShape(
  scene: Scene, map: WorldMap, place: FightPlace, whole: ReadonlySet<string>, root: TransformNode,
  put: (n: TransformNode) => void, trees: ArenaTree[],
): Generator<void, void> {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
  const from = (v: number) => Math.floor((v - FAR_TILES) / CHUNK_TILES) * CHUNK_TILES;
  for (let x = from(place.x); x < place.x + FAR_TILES; x += CHUNK_TILES) {
    for (let z = from(place.z); z < place.z + FAR_TILES; z += CHUNK_TILES) {
      const rect: Rect = { x, z, w: CHUNK_TILES, h: CHUNK_TILES };
      if (whole.has(chunkKey(x, z)) || distToRect(rect, place.x, place.z) > FAR_TILES) continue;
      const { shape, own, wild } = farCell(map, rect, true, 1), first = positions.length / 3;
      for (const v of shape.positions) positions.push(v);
      for (const v of shape.normals) normals.push(v);
      for (const v of shape.colors) colors.push(v);
      for (const i of shape.indices) indices.push(i + first);
      for (const t of [...own, ...wild]) trees.push(treeIn(place, t.name, t.spot, false));
      yield;
    }
  }
  const mesh = new Mesh("arena-far-land", scene), data = new VertexData(), holder = new TransformNode("arena-far", scene);
  put(holder);
  Object.assign(data, { positions, normals, colors, indices });
  data.applyToMesh(mesh);
  mesh.material = farLook(scene);
  mesh.parent = holder;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  holder.parent = root;
}
