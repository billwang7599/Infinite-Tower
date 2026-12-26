/** The land past what a fight shows whole: its shape and its trees, all in one mesh. */
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { chunkKey, CHUNK_TILES, distToRect, inArena, TILE_M, type FightPlace, type Rect, type WorldMap } from "@infinite-tower/shared";
import { ownOutline } from "../../battle/pixel.js";
import type { PropSpot } from "../../models/place.js";
import { farCell } from "../../overworld/farLand.js";
import { bake, Geo } from "../../overworld/solids/geo.js";
import { landmarksIn } from "../../overworld/solids/landmarks.js";
import type { SolidArt } from "../../overworld/solids/solids.js";
import type { ArenaTree } from "../../trees/arenaTrees.js";

const FAR_TILES = 72;
/** A tall landmark is drawn as it is this far off; past there the air has nearly taken it. */
const LANDMARK_TILES = 50;

/** One of the map's trees, where it stands in the fight. */
export const treeIn = (place: FightPlace, name: ArenaTree["name"], spot: PropSpot, shadow: boolean): ArenaTree => ({
  name, shadow, spot: { ...inArena(place, spot), y: (spot.y ?? 0) * TILE_M, scale: spot.scale * TILE_M, yaw: spot.yaw - place.turnRad },
});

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

export function* farShape(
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

/** The tall landmarks standing past the land that's whole, all in one mesh. */
export function farLandmarks(
  scene: Scene, map: WorldMap, place: FightPlace, whole: ReadonlySet<string>, art: SolidArt, root: TransformNode, put: (n: TransformNode) => void,
): void {
  const all = new Geo(), cell = (v: number) => Math.floor(v / CHUNK_TILES) * CHUNK_TILES;
  for (const { landmark, block: { rect }, rand } of landmarksIn(map)) {
    const mid = { x: rect.x + rect.w / 2, z: rect.z + rect.h / 2 };
    if (!landmark.far || whole.has(chunkKey(cell(mid.x), cell(mid.z))) || distToRect(rect, place.x, place.z) > LANDMARK_TILES) continue;
    bake(all, landmark.shape(rand), { ...mid, y: 0, yaw: 0, scale: 1 });
  }
  if (all.idx.length === 0) return;
  const mesh = all.mesh("arena-far-landmarks", scene, art.material), holder = new TransformNode("arena-far-landmarks", scene);
  put(holder);
  mesh.parent = holder;
  mesh.isPickable = false;
  mesh.freezeWorldMatrix();
  holder.parent = root;
}
