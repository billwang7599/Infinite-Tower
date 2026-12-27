import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix, Quaternion, Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  inRect, regionAt, wrapAngle, type Rect, type Theme, type Vec3, type WorldMap,
} from "@infinite-tower/shared";
import { WATER_DEPTH_TILES, type WaterMap } from "../../modes/overworld/water.js";
import { FLICKER_ORDER, FLICKER_TIME, tileLooksOf } from "../regions/index.js";
import type { Solid } from "../../modes/overworld/cameraRoom.js";
import { tileProps } from "../regions/tiles.js";
import { pixelChunkCanvas, repaintedCanvas, smoothChunkCanvas } from "./groundCanvas.js";
import { cardYawRad, type MapLight, type Sky } from "../sky/sky.js";
import { castFromFarSide } from "../sky/backFaceCasters.js";
import { castSunk } from "../sky/sunkCasters.js";
import { tilePaint } from "../water/bedTint.js";
import { chunkWater } from "../water/chunk.js";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { buildGrass } from "./grassChunk.js";
import { GROUND_LOOKS, groundIn } from "./groundMaterial.js";
import { wetCorners } from "./groundWet.js";
import { landCost } from "./landTier.js";
import { smoothGround, smoothTheme } from "./smooth.js";
import { cutoutMaterial, standingQuad } from "./cards.js";
import { archOf, cameraSolids, makesRoom } from "./cameraSolids.js";
import { easeOpen, eyeInside, type Box } from "./hole.js";
import { aimHole, holeIn, setHoleOpen } from "./holePlugin.js";
import { quality } from "../quality.js";
import { growFlora, isPlantPicture } from "./plants/flora.js";
import { PLANT_COST } from "./plants/kinds.js";
import { growGrass } from "./plants/lawn.js";
import { feetOf, plantChunk, type ChunkPlants } from "./plants/plantChunk.js";
import { scattered } from "./scatter.js";
import { sharedIn } from "./sharedGround.js";
import { chunkScenery, hidesWalker, statueBlock, type Ledge, type Prop, type Scenery } from "./scenery.js";
import { isLow, propVariant } from "./propVariant.js";
import { drawSceneryModels, type SceneryModels } from "./sceneryDrawn.js";
import type { PlacedTree } from "../trees/farTrees.js";
import { clearOfLandmarks, landmarksOf, type PlacedLandmark } from "./solids/landmarks.js";
import { chunkSolids } from "./solids/solids.js";
import { lit, type PropTemplate, type TerrainArt } from "./terrainArt.js";

/** Every ledge is a block this deep below its top: deeper than any drop, so no gap shows under a cliff. */
const BLOCK_DEPTH = 8;

const boxOf = (m: Mesh): Box => {
  m.computeWorldMatrix(true);
  const { minimumWorld: min, maximumWorld: max } = m.getBoundingInfo().boundingBox;
  return { min: { x: min.x, y: min.y, z: min.z }, max: { x: max.x, y: max.y, z: max.z } };
};
const CAMPFIRE_TILES = 1.4;
const CARD_TURN_STEP_RAD = 0.02;

/** `only`: cast by the sun or moon alone, or by that map light alone. */
export type Caster = [AbstractMesh, ("direct" | MapLight)?];

export interface ChunkDrawing {
  /** Its ground's picture, for another scene to share. */
  ground: DynamicTexture;
  meshes: AbstractMesh[];
  casters: Caster[];
  receivers: Mesh[];
  /** What the camera makes room for. */
  solids: Solid[];
  /** Drawn only while the chunk is near (grass, trees at their finest). */
  detail: Mesh[];
  /** Drawn only while it's far; near, they only cast shadows, for the finer ones that stand there. */
  coarse: Mesh[];
  /** For the forest to draw (trees/forest.ts). */
  trees: readonly PlacedTree[];
  frame(dt: number, eye: Vec3, feet: Vec3, sky: Sky): void;
  /** `frame` without the walker's hole: what grows, burns and takes the light. */
  still(dt: number, eye: Vec3, sky: Sky): void;
  face(yawRad: number): void;
  dispose(): void;
}

/** A chunk drawn somewhere other than on the map: a fight's piece of the land (arenas/land/). */
export interface ChunkCut {
  /** Where its root goes. */
  put(root: TransformNode): void;
  scenery(chunk: Rect): Scenery;
  landmarks(chunk: Rect): PlacedLandmark[];
  /** The small things lying about it. */
  props(props: Prop[]): Prop[];
  plants(plants: ChunkPlants): ChunkPlants;
  /** Takes the flora to draw it with other chunks': they're few of a kind in each. */
  flora(flora: ChunkPlants["flora"]): void;
  /** Its ground's picture as the map has it, if that's painted, and the parts of it that look otherwise here. */
  ground(chunk: Rect): { picture: DynamicTexture; otherwise: readonly Rect[] } | null;
}

// Every mesh goes under the hidden root before a yield, or it would show half built.
export function* buildChunk(
  scene: Scene, map: WorldMap, water: WaterMap, chunk: Rect, art: TerrainArt, lights: readonly MapLight[],
  models: SceneryModels | null = null, cut: ChunkCut | null = null,
): Generator<void, ChunkDrawing> {
  const name = `${chunk.x},${chunk.z}`, root = new TransformNode(`chunk-${name}`, scene);
  root.setEnabled(false);
  cut?.put(root);
  const looksAt = tileLooksOf(map), casters: Caster[] = [], receivers: Mesh[] = [];
  const theme = mainTheme(map, chunk), smooth = smoothTheme(theme);
  const drawn = drawSceneryModels(
    models, map, chunk, cut?.scenery(chunk) ?? chunkScenery(map, chunk),
    clearOfLandmarks(map, cut?.props(tileProps(map, chunk, looksAt)) ?? tileProps(map, chunk, looksAt)), root,
    smooth);
  const scenery = drawn.scenery;
  for (const m of drawn.lit) {
    casters.push([m]);
    receivers.push(m);
  }
  receivers.push(...drawn.fine);
  for (const m of drawn.coarse) {
    m.receiveShadows = false;
    casters.push([m]);
  }
  yield;
  // Without the models the scenery's own props (statues, stall goods) are still to draw too.
  const all = clearOfLandmarks(map, [...drawn.scenery.props, ...drawn.sprites]);
  const plantCost = quality.pick(PLANT_COST);
  // In the smooth look every plant is grown in 3D (plants/), none a picture.
  const grown = smooth ? {
    grass: yield* growGrass(map, chunk, looksAt, plantCost),
    flora: growFlora(map, chunk, scattered(all.filter((p) => isPlantPicture(p.kind))), plantCost.flora),
  } : null;
  const plants = grown && cut ? cut.plants(grown) : grown;
  yield;
  const ground = smooth ? smoothGround() : null, perTile = ground?.pxPerTile ?? PX_PER_TILE, there = cut?.ground(chunk) ?? null;
  const same = there && there.otherwise.length === 0 ? there.picture : null, feet = () => (plants ? feetOf(plants, plantCost) : []);
  const canvas = same ?? (there && ground
    ? yield* repaintedCanvas(scene, `chunk-${name}`, there.picture, map, chunk, theme, ground, feet(), there.otherwise)
    : ground
    ? yield* smoothChunkCanvas(scene, `chunk-${name}`, map, chunk, theme, ground, feet())
    : yield* pixelChunkCanvas(scene, `chunk-${name}`, map, chunk, looksAt));
  const field = lit(scene, `chunk-field-${name}`, same && sharedIn(scene, same) || canvas);
  if (landCost().groundShader) {
    groundIn(field, GROUND_LOOKS[theme], 1 / (chunk.w * perTile), true, { rect: chunk, corners: wetCorners(map, chunk) });
  }
  const carved = yield* chunkWater(scene, map, water, chunk, art.water(theme), root,
    tilePaint(() => canvas.getContext().getImageData(0, 0, canvas.getSize().width, canvas.getSize().height).data,
      chunk.w * perTile, perTile, chunk));

  // What can hide the walker: each opens a hole round them while it does (hole.ts), and is otherwise whole.
  const standing: { ledge: Ledge; parts: Mesh[]; also?: Ledge; open: number; wide: number; boxes?: Box[] }[] = [];
  const settle = (m: Mesh) => {
    m.parent = root;
    m.receiveShadows = true;
    m.freezeWorldMatrix();
    receivers.push(m);
  };
  const blocks: Mesh[] = [], tops: Mesh[] = [];
  for (const [i, ledge] of scenery.ledges.entries()) {
    if (ledge.look === "lamp") continue;
    const ground = i === 0 ? carved.ground : null;
    const built = ground ? null : art.town.build(map, ledge, `${name}-${i}`);
    const [top, side] = art.looks[ledge.look as keyof TerrainArt["looks"]] ?? art.looks.quarry;
    const parts = built ?? buildLedge(scene, ledge, `${name}-${i}`, ground ? field : top, side, ground);
    // In a fight nothing opens a hole in a ledge, so a quarry's many steps are drawn as one.
    if (cut && !built && !ground && !ledge.awning) {
      blocks.push(parts[0]!);
      tops.push(parts[1]!);
      continue;
    }
    const awning = ledge.awning ? art.stalls.awning({ ...ledge, awning: ledge.awning }, i) : [];
    parts.push(...awning);
    for (const m of awning) casters.push([m]);
    for (const m of [...parts, ...ground && carved.surface ? [carved.surface] : []]) settle(m);
    casters.push([parts[0]!]);
    if (ground) casters.push([ground]);
    // The ground and a ledge's block cast by their faces turned from the light (a bank, a step's far wall), never by
    // the lit top, which a low moon grazes and would streak with its own shadow.
    if (built) castSunk(parts[0]!);
    else castFromFarSide(parts[0]!);
    if (ground) castFromFarSide(ground);
    if (ledge.topY > 0) standing.push({ ledge, parts, open: 0, wide: 0 });
    yield;
  }
  for (const m of [...merged(blocks), ...merged(tops)]) {
    settle(m);
    if (m.name.startsWith("ledge-top")) continue;
    casters.push([m]);
    castFromFarSide(m);
  }
  yield;
  const lamps = art.town.lamps(scenery.ledges.filter((l) => l.look === "lamp"), name);
  if (lamps) {
    settle(lamps);
    casters.push([lamps]);
  }
  // In the pixel look, where blades grow the pictured tufts would stand among them: they go.
  const pictured = smooth ? scattered(all.filter((p) => !isPlantPicture(p.kind)))
    : landCost().tuftsPerTile > 0 ? all.filter((p) => p.kind !== "tuft") : all;
  // Anything built or solid is a 3D shape: one mesh for the chunk, and each statue's figure on its own.
  const solids = chunkSolids(scene, art.solids, map, pictured, name, cut?.landmarks(chunk) ?? landmarksOf(map, chunk));
  for (const m of [...solids.mesh ? [solids.mesh] : [], ...solids.statues.map((t) => t.mesh), ...solids.landmarks.map((l) => l.mesh)]) {
    settle(m);
    casters.push([m]);
  }
  const props = yield* placeProps(art, solids.rest, lights, root, casters);
  // A statue fades with its plinth, and the figure standing above the plinth can hide the walker too.
  for (const s of standing) {
    if (s.ledge.look !== "plinth") continue;
    const statue = [...solids.statues, ...props.statues].find((t) => inRect(s.ledge.rect, t.prop.x, t.prop.z));
    if (!statue) continue;
    s.parts.push(statue.mesh);
    s.also = statue.block;
  }
  for (const { mesh, block } of solids.landmarks) standing.push({ ledge: block, parts: [mesh], open: 0, wide: 0 });
  for (const s of standing) for (const m of s.parts) holeIn(m.material);
  // Short grass never casts: dense blades in the shadow map cost too much for what they'd show.
  if (plants) cut?.flora(plants.flora);
  const planted = plants ? yield* plantChunk(scene, root, chunk, cut ? { ...plants, flora: new Map() } : plants, plantCost) : [];
  const grass = plants ? [] : yield* buildGrass(scene, map, chunk, looksAt, landCost(), root);
  receivers.push(...grass, ...planted.map((p) => p.mesh));
  yield;
  const campfires = buildCampfires(scene, art.fire, map, chunk, root);
  const upright = campfires.meshes;
  const meshes = root.getChildMeshes();
  detach(scene, meshes);
  root.setEnabled(true);
  const still = (dt: number, eye: Vec3, sky: Sky) => {
    for (const p of planted) p.frame(eye);
    campfires.flicker(dt);
    props.light(sky);
  };
  return {
    ground: canvas,
    still,
    meshes,
    casters,
    receivers,
    solids: cameraSolids(scenery.ledges),
    detail: [...grass, ...drawn.fine],
    coarse: drawn.coarse,
    trees: drawn.trees,
    frame(dt, eye, feet, sky) {
      still(dt, eye, sky);
      aimHole(eye, feet);
      for (const s of standing) {
        s.boxes ??= s.parts.map(boxOf);
        // Inside it, or with the walker under a gate's arch, all of it goes: nothing of it could look solid.
        const under = s.ledge.look === "gate" && inRect(archOf(s.ledge), feet.x, feet.z);
        const holds = under || s.boxes.some((b) => eyeInside(b, eye));
        const hides = !makesRoom(s.ledge)
          && (hidesWalker(s.ledge, eye, feet) || (s.also && hidesWalker(s.also, eye, feet)));
        const want = holds || hides ? 1 : 0;
        if (want === 0 && s.open === 0) continue;
        s.open = easeOpen(s.open, want, dt);
        s.wide = s.open === 0 ? 0 : easeOpen(s.wide, holds ? 1 : 0, dt);
        for (const m of s.parts) setHoleOpen(m, s.open, s.wide);
      }
    },
    face(yawRad) {
      props.face(yawRad);
      for (const m of upright) {
        m.rotation.y = yawRad;
        m.freezeWorldMatrix();
      }
    },
    dispose() {
      root.dispose(false, false);
      field.dispose(true, true);
    },
  };
}

function mainTheme(map: WorldMap, chunk: Rect): Theme {
  const most = map.regions.reduce((best, r) => (overlapArea(r.area, chunk) > overlapArea(best.area, chunk) ? r : best));
  if (overlapArea(most.area, chunk) > 0) return most.theme;
  return regionAt(map, chunk.x + chunk.w / 2, chunk.z + chunk.h / 2).theme;
}

const overlapArea = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x))
  * Math.max(0, Math.min(a.z + a.h, b.z + b.h) - Math.max(a.z, b.z));

/** One pass: scene.removeMesh splices once per mesh. */
export function detach(scene: Scene, meshes: readonly AbstractMesh[]): void {
  const gone = new Set(meshes);
  let kept = 0;
  for (const m of scene.meshes) if (!gone.has(m)) scene.meshes[kept++] = m;
  scene.meshes.length = kept;
}

function buildLedge(
  scene: Scene, { rect, topY }: Ledge, name: string, top: StandardMaterial, side: StandardMaterial,
  carved: Mesh | null,
): Mesh[] {
  const cx = rect.x + rect.w / 2, cz = rect.z + rect.h / 2, wide = (n: number) => new Vector4(0, 0, n / 2, BLOCK_DEPTH / 2);
  const block = MeshBuilder.CreateBox(`ledge-${name}`, {
    width: rect.w, depth: rect.h, height: BLOCK_DEPTH, wrap: true,
    faceUV: [wide(rect.w), wide(rect.w), wide(rect.h), wide(rect.h), wide(0), wide(0)],
  }, scene);
  // Carved for water, its walls start under the deepest bed, so where a chunk's edge crosses water none shows.
  block.position.set(cx, topY - (carved ? WATER_DEPTH_TILES.deep + 0.05 : 0) - BLOCK_DEPTH / 2 - 0.01, cz);
  block.material = side;
  if (carved) {
    // Open-topped, so the water's bed shows through the carved ground's holes.
    const normals = block.getVerticesData(VertexBuffer.NormalKind)!, indices = block.getIndices()!;
    block.setIndices(indices.filter((_, k) => normals[indices[k - (k % 3)]! * 3 + 1]! < 0.5));
  }
  const ground = carved ?? MeshBuilder.CreateGround(`ledge-top-${name}`, { width: rect.w, height: rect.h }, scene);
  if (!carved) {
    ground.position.set(cx, topY, cz);
    scaleUVs(ground, rect.w / 2, rect.h / 2);
  }
  ground.material = top;
  return [block, ground];
}

/** Those of one material as one mesh, named after its first. */
function merged(meshes: readonly Mesh[]): Mesh[] {
  const alike = new Map<unknown, Mesh[]>();
  for (const m of meshes) alike.set(m.material, [...alike.get(m.material) ?? [], m]);
  return [...alike.values()].map((of) => {
    const { name } = of[0]!, whole = Mesh.MergeMeshes(of, true, true)!;
    whole.name = name;
    return whole;
  });
}

function scaleUVs(mesh: Mesh, u: number, v: number): void {
  const uvs = mesh.getVerticesData(VertexBuffer.UVKind)!;
  for (let k = 0; k < uvs.length; k += 2) { uvs[k] = uvs[k]! * u; uvs[k + 1] = uvs[k + 1]! * v; }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}

interface PlacedProps {
  face(yawRad: number): void;
  light(sky: Sky): void;
  /** Each statue's own picture, apart from the batch, so it can fade with its plinth. */
  statues: { prop: Prop; mesh: Mesh; block: Ledge }[];
}

interface Batch { mesh: Mesh; props: Prop[]; matrices: Float32Array; yawRad: (p: Prop) => number }

// One mesh of thin instances per picture (and per shadow card's light): a mesh each would cost every frame.
function* placeProps(
  art: TerrainArt, props: Prop[], lights: readonly MapLight[], root: TransformNode, casters: Caster[],
): Generator<void, PlacedProps> {
  const byTemplate = new Map<PropTemplate, Prop[]>(), alone: [PropTemplate, Prop[]][] = [];
  for (const [i, p] of props.entries()) {
    const tpl = art.prop(p.kind, i % 2 === 1, propVariant(p));
    if (p.kind === "statue") alone.push([tpl, [p]]);
    else byTemplate.set(tpl, [...byTemplate.get(tpl) ?? [], p]);
  }
  const statues: PlacedProps["statues"] = [];
  const batch = (source: Mesh, name: string, of: Prop[], yawRad: (p: Prop) => number): Batch => {
    const mesh = source.clone(name, root);
    // Thin instances' buffers live on the geometry, which a clone shares.
    mesh.makeGeometryUnique();
    mesh.rotation.x = 0;
    mesh.isVisible = true;
    mesh.layerMask = source.layerMask;
    const b = { mesh, props: of, matrices: new Float32Array(16 * of.length), yawRad };
    mesh.thinInstanceSetBuffer("matrix", b.matrices, 16, false);
    return b;
  };
  let cameraYaw = 0, sunYaw = NaN;
  const tiltOf = new Map<Mesh, number>(), upright: Batch[] = [], suns: Batch[] = [];
  const tinted: { batch: Batch; colors: Float32Array; at: Vec3[]; low: boolean }[] = [];
  const place = (b: Batch) => {
    const tilt = tiltOf.get(b.mesh) ?? 0;
    b.props.forEach((p, k) => {
      Quaternion.RotationYawPitchRollToRef(b.yawRad(p), tilt, 0, TURN);
      Matrix.ComposeToRef(SCALE.setAll(p.scale), TURN, AT.set(p.x, p.y, p.z), PLACED).copyToArray(b.matrices, 16 * k);
    });
    b.mesh.thinInstanceBufferUpdated("matrix");
    b.mesh.thinInstanceRefreshBoundingInfo();
  };
  for (const [n, [tpl, of]] of [...byTemplate, ...alone].entries()) {
    const name = `props-${tpl.quad.name}${of[0]!.kind === "statue" ? `-${n}` : ""}`, quad = batch(tpl.quad, name, of, () => cameraYaw);
    tiltOf.set(quad.mesh, tpl.quad.rotation.x);
    const colors = new Float32Array(4 * of.length).fill(1);
    quad.mesh.thinInstanceSetBuffer("color", colors, 4, false);
    tinted.push({ batch: quad, colors, at: of.map((p) => ({ x: p.x, y: p.y + (tpl.height * p.scale) / 2, z: p.z })), low: isLow(of[0]!.kind) });
    upright.push(quad);
    place(quad);
    quad.mesh.freezeWorldMatrix();
    if (of[0]!.kind === "statue") {
      // Its own cutout over the shared picture (a clone would copy the cloud shadow plugin, which can't be cloned).
      const own = cutoutMaterial(
        root.getScene(), `${name}-material`, (tpl.quad.material as StandardMaterial).diffuseTexture as DynamicTexture);
      quad.mesh.material = own;
      quad.mesh.onDisposeObservable.addOnce(() => own.dispose());
      const widthTiles = tpl.quad.getBoundingInfo().boundingBox.extendSize.x * 2;
      statues.push({ prop: of[0]!, mesh: quad.mesh, block: statueBlock(of[0]!, widthTiles, tpl.height) });
    }
    if (tpl.card) {
      const sun = batch(tpl.card, `${name}-card`, of, () => sunYaw);
      sun.mesh.freezeWorldMatrix();
      suns.push(sun);
      casters.push([sun.mesh, "direct"]);
      lights.forEach((light, k) => {
        const lit = of.filter((p) => Math.hypot(light.at.x - p.x, light.at.z - p.z) < light.rangeM);
        if (lit.length === 0) return;
        const lamp = batch(tpl.card!, `${name}-card-light-${k}`, lit,
          (p) => cardYawRad({ x: light.at.x - p.x, y: 0, z: light.at.z - p.z }));
        place(lamp);
        lamp.mesh.freezeWorldMatrix();
        casters.push([lamp.mesh, light]);
      });
    }
    yield;
  }
  const tint = new Color3();
  return {
    statues,
    face(yawRad) {
      cameraYaw = yawRad;
      for (const b of upright) place(b);
    },
    light(sky) {
      for (const { batch: b, colors, at, low } of tinted) {
        at.forEach((spot, k) => {
          sky.tintAt(spot, tint, low);
          colors.set([tint.r, tint.g, tint.b], 4 * k);
        });
        b.mesh.thinInstanceBufferUpdated("color");
      }
      const yaw = sky.cardYaw();
      if (Math.abs(wrapAngle(yaw - sunYaw)) < CARD_TURN_STEP_RAD) return;
      sunYaw = yaw;
      for (const b of suns) place(b);
    },
  };
}

const SCALE = new Vector3(), AT = new Vector3(), TURN = new Quaternion(), PLACED = new Matrix();

function buildCampfires(
  scene: Scene, art: TerrainArt["fire"], map: WorldMap, chunk: Rect, root: TransformNode,
): { meshes: Mesh[]; flicker: (dt: number) => void } {
  const inChunk = map.campfires.filter((c) =>
    c.x >= chunk.x && c.x < chunk.x + chunk.w && c.z >= chunk.z && c.z < chunk.z + chunk.h);
  if (inChunk.length === 0) return { meshes: [], flicker: () => {} };
  const quad = (name: string, at: { x: number; z: number }) => {
    const m = standingQuad(scene, name, CAMPFIRE_TILES, CAMPFIRE_TILES, 0.1);
    m.position.set(at.x, 0, at.z);
    m.parent = root;
    return m;
  };
  const bases = inChunk.map((c, i) => {
    const m = quad(`campfire-${chunk.x},${chunk.z}-${i}`, c);
    m.material = art.base;
    return m;
  });
  const flames = inChunk.map((c, i) => {
    const m = quad(`campfire-flame-${chunk.x},${chunk.z}-${i}`, c);
    m.material = art.flame[0]!;
    return m;
  });
  let time = 0;
  const flicker = (dt: number) => {
    time += dt;
    const tick = Math.floor(time / FLICKER_TIME);
    flames.forEach((m, i) => { m.material = art.flame[FLICKER_ORDER[(tick + i * 5) % FLICKER_ORDER.length]!]!; });
  };
  return { meshes: [...bases, ...flames], flicker };
}
