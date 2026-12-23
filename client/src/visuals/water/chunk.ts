import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { tileAt, type Rect, type WorldMap } from "@infinite-tower/shared";
import { PX_PER_TILE } from "../../gfx/grid.js";
import { WATER_DEPTH_TILES, type WaterMap } from "../../modes/overworld/water.js";
import { setWater } from "./water.js";

const STEPS_PER_TILE = 4;
/** A bank's wall is the land's edge pixels run down to the bed, this much darker at its foot. */
const WALL_SHADE = { top: 0.75, foot: 0.3 };
const WALL_INSET_TILES = 1.5 / PX_PER_TILE;

interface Point { x: number; y: number; z: number }

const inChunk = (c: Rect, x: number, z: number) => x >= c.x && x < c.x + c.w && z >= c.z && z < c.z + c.h;

export function* chunkWater(
  scene: Scene, world: WorldMap, map: WaterMap, chunk: Rect, material: Material, parent: TransformNode,
): Generator<void, { ground: Mesh; surface: Mesh | null }> {
  const ground = new Builder(), surface = new Builder();
  const fieldUV = (x: number, z: number): [number, number] => [(x - chunk.x) / chunk.w, (z - chunk.z) / chunk.h];
  const up = { x: 0, y: 1, z: 0 }, east = chunk.x + chunk.w;

  for (let z = chunk.z; z < chunk.z + chunk.h; z++) {
    for (let x = chunk.x; x < east;) {
      const dry = (at: number) => at < east && tileAt(world, at + 0.5, z + 0.5) !== "water";
      if (!dry(x)) { x++; continue; }
      let end = x + 1;
      while (dry(end)) end++;
      const corner = (cx: number, cz: number) => ground.vertex({ x: cx, y: 0, z: cz }, fieldUV(cx, cz), 1);
      ground.quad([corner(x, z), corner(end, z), corner(end, z + 1), corner(x, z + 1)], up);
      x = end;
    }
  }
  yield;

  const step = 1 / STEPS_PER_TILE;
  const bed = new Map<string, number>(), top = new Map<string, number>();
  const shared = (store: Map<string, number>, i: number, j: number, make: (x: number, z: number) => number) => {
    const key = `${i},${j}`;
    let k = store.get(key);
    if (k === undefined) store.set(key, k = make(i * step, j * step));
    return k;
  };
  const tiles = map.tiles.filter((t) => inChunk(chunk, t.x, t.z));
  for (const t of tiles) {
    const i0 = Math.round(t.x * STEPS_PER_TILE), j0 = Math.round(t.z * STEPS_PER_TILE);
    for (let i = i0; i < i0 + STEPS_PER_TILE; i++) {
      for (let j = j0; j < j0 + STEPS_PER_TILE; j++) {
        const cell = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
        ground.quad(cell.map(([a, b]) => shared(bed, a, b, (x, z) =>
          ground.vertex({ x, y: -map.at(x, z).depth, z }, fieldUV(x, z), 1))), up);
        surface.quad(cell.map(([a, b]) => shared(top, a, b, (x, z) =>
          surface.vertex({ x, y: -WATER_DEPTH_TILES.surface, z }, [0, 0], 1))), up);
      }
    }
    yield;
  }

  const foot = -WATER_DEPTH_TILES.bank - 0.02;
  const banks = map.banks.filter(({ from, to, toLand }) =>
    inChunk(chunk, (from.x + to.x) / 2 - toLand.x / 2, (from.z + to.z) / 2 - toLand.z / 2));
  for (const { from, to, toLand } of banks) {
    const uvAt = (p: { x: number; z: number }) =>
      fieldUV(p.x + toLand.x * WALL_INSET_TILES, p.z + toLand.z * WALL_INSET_TILES);
    ground.quad([
      ground.vertex({ x: from.x, y: 0, z: from.z }, uvAt(from), WALL_SHADE.top),
      ground.vertex({ x: to.x, y: 0, z: to.z }, uvAt(to), WALL_SHADE.top),
      ground.vertex({ x: to.x, y: foot, z: to.z }, uvAt(to), WALL_SHADE.foot),
      ground.vertex({ x: from.x, y: foot, z: from.z }, uvAt(from), WALL_SHADE.foot),
    ], { x: -toLand.x, y: 0, z: -toLand.z });
  }
  yield;

  // The bed's normals stand straight up, not worked out per chunk: two chunks' beds then meet with no seam of light
  // (or of the outline drawn where normals jump).
  const name = `${chunk.x},${chunk.z}`, groundMesh = ground.build(scene, `chunk-ground-${name}`, bed.values());
  groundMesh.parent = parent;
  if (tiles.length === 0) return { ground: groundMesh, surface: null };
  const surfaceMesh = surface.build(scene, `water-${name}`);
  surfaceMesh.parent = parent;
  setWater(surfaceMesh, (x, z) => {
    const p = map.at(x, z);
    return { ...p, column: p.depth - WATER_DEPTH_TILES.surface };
  });
  surfaceMesh.material = material;
  return { ground: groundMesh, surface: surfaceMesh };
}

class Builder {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  vertex(p: Point, [u, v]: [number, number], shade: number): number {
    this.positions.push(p.x, p.y, p.z);
    this.uvs.push(u, v);
    this.colors.push(shade, shade, shade, 1);
    return this.positions.length / 3 - 1;
  }

  quad(corners: readonly number[], facing: Point): void {
    const at = (k: number): Point => {
      const i = corners[k]! * 3;
      return { x: this.positions[i]!, y: this.positions[i + 1]!, z: this.positions[i + 2]! };
    };
    const [a, b, c] = [at(0), at(1), at(2)];
    const e1 = { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }, e2 = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
    const along = (e1.y * e2.z - e1.z * e2.y) * facing.x + (e1.z * e2.x - e1.x * e2.z) * facing.y
      + (e1.x * e2.y - e1.y * e2.x) * facing.z;
    const [k0, k1, k2, k3] = along >= 0 ? corners : [...corners].reverse();
    this.indices.push(k0!, k1!, k2!, k0!, k2!, k3!);
  }

  build(scene: Scene, name: string, facingUp: Iterable<number> = []): Mesh {
    const data = new VertexData(), normals: number[] = [];
    VertexData.ComputeNormals(this.positions, this.indices, normals);
    for (const k of facingUp) normals.splice(k * 3, 3, 0, 1, 0);
    Object.assign(data, { positions: this.positions, indices: this.indices, normals, uvs: this.uvs });
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    mesh.setVerticesData(VertexBuffer.ColorKind, this.colors, false, 4);
    return mesh;
  }
}
