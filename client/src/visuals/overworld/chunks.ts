import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import {
  CHUNK_TILES, chunkKey, chunksNear, dampFactor, distToRect, tileAt, VIEW, type Rect, type Vec2, type Vec3,
  type WorldMap,
} from "@infinite-tower/shared";
import type { OverworldState } from "../../modes/overworld/components.js";
import type { Solid } from "../../modes/overworld/cameraRoom.js";
import { waterMap, type WaterMap } from "../../modes/overworld/water.js";
import { campfireLights, REGION_LOOKS } from "../regions/index.js";
import { blendLook, copyLook } from "../mood/look.js";
import type { SkyLook } from "../sky/sky.js";
import type { OverworldScene } from "./scene.js";
import { loadSceneryModels, type SceneryModels } from "./sceneryDrawn.js";
import { buildChunk, detach, type ChunkDrawing } from "./terrain.js";
import { quality, type ByTier } from "../quality.js";
import { reaches, spanOf } from "../trees/detail.js";
import { farTreesMesh } from "../trees/farTrees.js";
import { createForest, type Forest } from "../trees/forest.js";
import { treeMaterial } from "../trees/treeMaterials.js";
import { farLand } from "./farLandDrawn.js";
import { setBladeFrame } from "./bladeMaterial.js";
import { walkerFeet } from "./grassChunk.js";
import { landCost } from "./landTier.js";
import { PLANT_COST } from "./plants/kinds.js";
import { SMOOTH_ON } from "./smooth.js";
import { mirrorSky } from "../water/skyShare.js";
import { SHADOW_ONLY_LAYER } from "./layers.js";
import type { TerrainArt } from "./terrainArt.js";
import { warmSmithy, type SmithyWarm } from "./warmSmithy.js";

/** Past the ground the camera sees: water's beds lie a little lower, so they're seen a little further. */
const SEEN_MARGIN_TILES = 2;
/**
 * How far the land is drawn whole, at each tier; past it only its shape is (farLand.ts), out to the horizon. A level
 * view takes in all of it, so this is most of what a long view costs.
 */
export const SHOWN_TILES: ByTier<number> = { low: 40, medium: 48, high: 56, ultra: 64 };
/** The most any tier draws: what the server sends is reckoned from it. */
export const SHOWN_MOST_TILES = Math.max(...Object.values(SHOWN_TILES));

/** Nearer than this a chunk casts shadows and is updated every frame; further, one far chunk a frame. */
export const NEAR_TILES = 32;
/** Built ahead past what's drawn, so walking on never waits on a chunk. */
export const AHEAD_TILES = CHUNK_TILES;
/** So a chunk at an edge isn't put in and out as you step about. */
export const HIDE_MARGIN_TILES = 2;
const DROPPED_TILES = AHEAD_TILES + 2 * CHUNK_TILES;
/** A chunk straight ahead builds as if this much nearer, one behind as if this much further. */
const AHEAD_BIAS_TILES = CHUNK_TILES;
/** In play, a chunk this near that isn't built yet (after waking somewhere new) is built at once. */
export const MUST_BUILD_TILES = CHUNK_TILES;
export const BUILD_BUDGET_MS = 3;
/** Under the title the ground isn't seen yet: built a slice a frame, a bigger one, so the title's scene keeps moving. */
export const COVERED_BUDGET_MS = 14;
/** And as long for shaders, one at least: in Firefox one takes some 50 ms, so one a frame. */
const COVERED_SHADERS_MS = 1;
/** Taken off a chunk's build rank within MUST_BUILD_TILES: more than any rank, so those all build first. */
const NEAR_FIRST_RANK = 1e6;
const SKY_BLEND_RATE = 1.5;
/** How far either side of where one region gives way to the next their skies blend. */
export const SKY_BLEND_TILES = 12;
const WALK_DIR_RATE = 4;
/** Babylon's own mask for a mesh every camera draws. */
const EVERY_VIEW_LAYER = 0x0fffffff;
/** The far land (farLandDrawn.ts) is built this long a frame, when there's any to build. */
const FAR_BUDGET_MS = 2;

/** Where the camera is over the ground, how far it is out from the walker, how far down it looks and how wide. */
export interface Outlook { eyeY: number; outTiles: number; viewRad: number; fovRad: number }

/** The furthest ground in the frame, tiles from the walker: its top corners, or no end with the horizon in it. */
export function seenGround({ eyeY, outTiles, viewRad, fovRad }: Outlook): number {
  const up = Math.tan(fovRad / 2), side = up * VIEW.maxAspect, drop = Math.sin(viewRad) - Math.cos(viewRad) * up;
  if (drop < 0.02) return Infinity;
  const along = eyeY / drop, ahead = (Math.cos(viewRad) + Math.sin(viewRad) * up) * along - outTiles;
  return Math.hypot(ahead, side * along);
}

export function skyBlendAt(map: Pick<WorldMap, "regions">, x: number, z: number) {
  const [near, next] = [...map.regions].map((r) => ({ r, dist: distToRect(r.area, x, z) }))
    .sort((a, b) => a.dist - b.dist);
  const nextShare = next ? Math.max(0, 0.5 - (next.dist - near!.dist) / (2 * SKY_BLEND_TILES)) : 0;
  return { near: near!.r, next: next?.r ?? near!.r, nextShare };
}

export type Level = "none" | "far" | "near";

/**
 * How a frame builds: in play, any chunk within `atOnceTiles` is built at once (no ground is ever seen missing), the
 * rest for `budgetMs`; covered (the title still over the world, which waits for groundBuilt), nothing at once.
 */
export function buildPlan(covered: boolean): { atOnceTiles: number; budgetMs: number } {
  return covered
    ? { atOnceTiles: -Infinity, budgetMs: COVERED_BUDGET_MS }
    : { atOnceTiles: MUST_BUILD_TILES, budgetMs: BUILD_BUDGET_MS };
}

export function levelAt(distTiles: number, now: Level, seenTiles: number): Level {
  if (distTiles <= NEAR_TILES + (now === "near" ? HIDE_MARGIN_TILES : 0)) return "near";
  return distTiles <= seenTiles + (now === "none" ? 0 : HIDE_MARGIN_TILES) ? "far" : "none";
}

/** Lower builds first. `ahead`: a unit way you walk or look, or zero. */
export function buildRank(rect: Rect, focus: Vec2, ahead: Vec2): number {
  const dx = rect.x + rect.w / 2 - focus.x, dz = rect.z + rect.h / 2 - focus.z;
  const along = (dx * ahead.x + dz * ahead.z) / (Math.hypot(dx, dz) || 1);
  return distToRect(rect, focus.x, focus.z) - AHEAD_BIAS_TILES * along;
}

export interface WorldDrawing {
  readonly map: WorldMap;
  /** `covered`: the world isn't seen yet (see buildPlan). */
  frame(dt: number, view: Outlook & { eye: Vec3 }, focus: Vec3, covered?: boolean): void;
  warm(focus: Vec3): void;
  /** Every chunk within MUST_BUILD_TILES of where the last frame looked is built: nothing missing round you. */
  groundBuilt(): boolean;
  face(yawRad: number): void;
  /** The picture of a chunk's ground, once it's drawn. */
  groundOf(chunk: Rect): DynamicTexture | null;
  /** What the camera makes room for, in the chunks near you. */
  solids(): readonly Solid[];
  dispose(): void;
}

interface Chunk {
  rect: Rect;
  job: Generator<void, ChunkDrawing> | null;
  drawing: ChunkDrawing | null;
  /** Held, and nothing in it to draw. */
  empty: boolean;
  level: Level;
  /** Far chunks are updated in turn: the time since this one last was. */
  idleTime: number;
}

function anyTile(map: WorldMap, r: Rect): boolean {
  for (let x = r.x; x < r.x + r.w; x++) for (let z = r.z; z < r.z + r.h; z++) if (tileAt(map, x + 0.5, z + 0.5)) return true;
  return false;
}

export function worldDrawing(view: OverworldScene, state: OverworldState, art: TerrainArt): WorldDrawing {
  const { scene, sky } = view;
  mirrorSky(scene, sky.colorUniforms);
  const map = state.map!, lights = campfireLights(map);
  const chunks: Chunk[] = chunksNear(map.bounds, 0, 0, Infinity)
    .map((rect) => ({ rect, job: null, drawing: null, empty: false, level: "none", idleTime: 0 }));
  let yawRad = NaN, skyLook: SkyLook | null = null, water: { revision: number; map: WaterMap } | null = null;
  let farTurn = 0, lastFocus: Vec2 | null = null;
  // Chunks wait for the scenery models (a moment, once), so a tree never turns from a sprite into a model.
  let models: SceneryModels | null | undefined, forest: Forest | null = null, gone = false;
  let smithy: SmithyWarm | null = null, smithyBuilt = false;
  void loadSceneryModels(scene).then((m) => {
    models = m;
    if (!gone) forest = createForest(scene, m.trees, sky, lights);
  }, () => { models = null; });
  const walkDir = { x: 0, z: 0 }, ahead = { x: 0, z: 0 }, feet: number[] = [];
  // A new tier grows the grass again: every chunk is rebuilt with the new counts.
  let solids: Solid[] | null = null;
  const offTier = quality.onChange(() => { for (const c of chunks) drop(c); });
  const farTrees = treeMaterial(scene, "far", "far", () => spanOf("far", reaches())), wild = new Set<string>();
  const far = farLand(scene, state, farTrees);
  /** Never drawn: it readies the far trees' shader behind the title. */
  const sample = farTreesMesh(scene, "far-trees-warm", farTrees, [{ name: "tree-oak-a", spot: { x: 0, z: 0, scale: 1, yaw: 0 } }])!;
  detach(scene, [sample]);
  /** The woods past the world's edge are in no chunk: near you, the forest holds them by their far square. */
  const holdWild = (eye: Vec3) => {
    if (!forest) return;
    const near = far.wildNear(eye, reaches().far + HIDE_MARGIN_TILES);
    for (const key of wild) if (!near.has(key)) { forest.release(key); wild.delete(key); }
    for (const [key, trees] of near) if (!wild.has(key)) { forest.hold(key, trees); wild.add(key); }
  };

  const waterNow = () => {
    const { revision, flow } = state.held;
    if (water?.revision !== revision) water = { revision, map: waterMap(map, flow) };
    return water.map;
  };
  // Its scenery and water look at the tiles round it, so its neighbours have to be here too.
  const ready = ({ rect }: Chunk) => models !== undefined && [-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => {
    const x = rect.x + dx * CHUNK_TILES, z = rect.z + dz * CHUNK_TILES;
    const { bounds: b } = map, inside = x >= b.x && x < b.x + b.w && z >= b.z && z < b.z + b.h;
    return !inside || state.held.keys.has(chunkKey(x, z));
  }));
  const done = (c: Chunk) => c.drawing !== null || c.empty;
  const step = (c: Chunk) => {
    if (!c.job) {
      if (!anyTile(map, c.rect)) { c.empty = true; return; }
      c.job = buildChunk(scene, map, waterNow(), c.rect, art, lights, models);
    }
    const next = c.job.next();
    if (!next.done) return;
    c.job = null;
    c.drawing = next.value;
  };
  const build = (c: Chunk) => { while (!done(c)) step(c); };
  const setLevel = (c: Chunk, level: Level) => {
    const d = c.drawing;
    if (d && c.level === "none") {
      for (const m of d.meshes) scene.addMesh(m);
      if (!Number.isNaN(yawRad)) d.face(yawRad);
    }
    if (d && level === "none") detach(scene, d.meshes);
    if (d && level === "near" && c.level !== "near") for (const [m, only] of d.casters) sky.castShadows(m, only);
    if (d && c.level === "near" && level !== "near") sky.dropShadows(d.casters.map(([m]) => m));
    if (d && level !== "none" && (level === "near") !== (c.level === "near")) {
      for (const m of d.receivers) m.receiveShadows = level === "near";
    }
    if (d && level !== "none" && c.level === "none") forest?.hold(chunkKey(c.rect.x, c.rect.z), d.trees);
    if (level === "none" && c.level !== "none") forest?.release(chunkKey(c.rect.x, c.rect.z));
    if (d) for (const m of d.detail) m.setEnabled(level === "near");
    if (d) for (const m of d.coarse) m.layerMask = level === "near" ? SHADOW_ONLY_LAYER : EVERY_VIEW_LAYER;
    c.level = level;
    solids = null;
    c.idleTime = 0;
  };
  const drop = (c: Chunk) => {
    if (c.job) build(c);
    setLevel(c, "none");
    c.drawing?.dispose();
    c.drawing = null;
    c.empty = false;
  };
  const buildAhead = (focus: Vec3, budgetMs = BUILD_BUDGET_MS) => {
    const untilMs = performance.now() + budgetMs, rank = new Map<Chunk, number>();
    for (const c of chunks) {
      const dist = distToRect(c.rect, focus.x, focus.z);
      // The ground right round you first: under the title it's what the title waits for.
      if (!done(c) && dist <= quality.pick(SHOWN_TILES) + AHEAD_TILES && ready(c)) {
        rank.set(c, buildRank(c.rect, focus, ahead) - (dist <= MUST_BUILD_TILES ? NEAR_FIRST_RANK : 0));
      }
    }
    for (const c of [...rank.keys()].sort((a, b) => rank.get(a)! - rank.get(b)!)) {
      while (!done(c) && performance.now() < untilMs) step(c);
    }
  };
  const aim = (dt: number, focus: Vec3) => {
    if (lastFocus && dt > 0) {
      const k = dampFactor(WALK_DIR_RATE, dt);
      walkDir.x += ((focus.x - lastFocus.x) / dt - walkDir.x) * k;
      walkDir.z += ((focus.z - lastFocus.z) / dt - walkDir.z) * k;
    }
    lastFocus = { x: focus.x, z: focus.z };
    const walking = Math.hypot(walkDir.x, walkDir.z) > 0.5;
    const x = walking ? walkDir.x : Math.sin(yawRad), z = walking ? walkDir.z : Math.cos(yawRad);
    const n = Math.hypot(x, z) || 1;
    ahead.x = x / n;
    ahead.z = z / n;
  };

  return {
    map,
    frame(dt, outlook, focus, covered = false) {
      const { eye, viewRad, fovRad } = outlook, shownTiles = quality.pick(SHOWN_TILES);
      const plan = buildPlan(covered);
      const { near, next, nextShare } = skyBlendAt(map, focus.x, focus.z);
      const target = blendLook(copyLook(REGION_LOOKS[near.theme].env), REGION_LOOKS[next.theme].env, nextShare);
      if (!skyLook) sky.look(skyLook = copyLook(target), lights);
      else sky.tint(blendLook(skyLook, target, dampFactor(SKY_BLEND_RATE, dt)));
      aim(dt, focus);
      const seenTiles = Math.min(shownTiles, seenGround(outlook) + SEEN_MARGIN_TILES);
      // Looking nearly straight down, the ground just behind the camera is in the frame too.
      const lookX = Math.sin(yawRad), lookZ = Math.cos(yawRad), slack = viewRad + fovRad / 2 > 1.4 ? shownTiles : 0;
      const behindCamera = ({ x, z, w, h }: Rect) =>
        [x, x + w].every((cx) => [z, z + h].every((cz) => (cx - eye.x) * lookX + (cz - eye.z) * lookZ < -slack));
      const distant: Chunk[] = [], whole = new Set<string>();
      for (const c of chunks) {
        const dist = distToRect(c.rect, focus.x, focus.z);
        if (dist > shownTiles + DROPPED_TILES) {
          if (c.drawing || c.job) drop(c);
          continue;
        }
        let level = levelAt(dist, c.level, seenTiles);
        if (level === "far" && behindCamera(c.rect)) level = "none";
        if (level !== "none" && !done(c) && dist <= plan.atOnceTiles && ready(c)) build(c);
        if (level !== c.level && (level === "none" || done(c))) setLevel(c, level);
        if (c.level === "far" && c.drawing) distant.push(c);
        // One out of view counts too: turning round changes nothing in the far land.
        if (c.drawing && (c.level !== "none" || dist <= shownTiles)) whole.add(chunkKey(c.rect.x, c.rect.z));
      }
      buildAhead(focus, plan.budgetMs);
      far.frame(eye, (key) => whole.has(key), covered ? COVERED_BUDGET_MS / 2 : FAR_BUDGET_MS);
      // Once a chunk near you casts: the lights and whether they cast yet pick the shader.
      if (covered && !smithyBuilt && models !== undefined && chunks.some((c) => c.level === "near" && c.drawing?.casters.length)) {
        smithyBuilt = (smithy ??= warmSmithy(scene, models, [...forest?.parts() ?? [], sample])).step(COVERED_SHADERS_MS);
      }
      setBladeFrame(scene, eye, SMOOTH_ON ? quality.pick(PLANT_COST).lawn.reach.to : landCost().bladeFadeTiles, walkerFeet(state, focus, landCost().pushers, feet));
      for (const c of chunks) if (c.level === "near" && c.drawing) c.drawing.frame(dt, eye, focus, sky);
      holdWild(eye);
      forest?.frame(dt, eye, focus, far.trees());
      for (const c of distant) c.idleTime += dt;
      const turn = distant[farTurn++ % Math.max(distant.length, 1)];
      if (turn) {
        turn.drawing!.frame(turn.idleTime, eye, focus, sky);
        turn.idleTime = 0;
      }
    },
    warm: (focus) => buildAhead(focus),
    groundBuilt: () => models !== undefined && smithyBuilt && lastFocus !== null
      && chunks.every((c) => done(c) || distToRect(c.rect, lastFocus!.x, lastFocus!.z) > MUST_BUILD_TILES),
    face(yaw) {
      yawRad = yaw;
      for (const c of chunks) if (c.level !== "none") c.drawing?.face(yaw);
    },
    groundOf: ({ x, z }) => chunks.find((c) => c.rect.x === x && c.rect.z === z)?.drawing?.ground ?? null,
    solids: () => solids ??= chunks.flatMap((c) => (c.level === "near" ? c.drawing?.solids ?? [] : [])),
    dispose() {
      offTier();
      smithy?.dispose();
      for (const c of chunks) drop(c);
      sky.clearShadows();
      far.dispose();
      sample.dispose();
      farTrees.dispose();
      gone = true;
      forest?.dispose();
    },
  };
}
