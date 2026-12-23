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
import { sink, wetness } from "./shore.js";

const STEPS_PER_TILE = 4;
/** Ground sunk to the bank's depth is this much darker: wet earth. */
const WET_SHADE = 0.3;
/** Near a soft bank, the shore distance the shader sees (foam, calm) grows this fast with the water's depth. */
const SHORE_PER_COLUMN = 4;
/** Ground this little under the surface still shows the land's look, not the bed's (the water there is clear). */
const SHALLOW_PAINT = 0.18;
/** A wall by a bridge is the deck's edge pixels run down to the bed, this much darker at its foot. */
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
  const kinds = new Map<string, string | null>();
  const kindOf = (i: number, j: number) => {
    const key = `${i},${j}`;
    if (!kinds.has(key)) kinds.set(key, tileAt(world, i + 0.5, j + 0.5));
    return kinds.get(key);
  };
  const isWet = (i: number, j: number) => kindOf(i, j) === "water";
  // A bridge's deck is painted on the ground: it stays flat, and walled where water meets it.
  const soft = (i: number, j: number) => {
    if (isWet(i, j)) return true;
    if (kindOf(i, j) === "bridge") return false;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) if (isWet(i + di, j + dj)) return true;
    return false;
  };

  for (let z = chunk.z; z < chunk.z + chunk.h; z++) {
    for (let x = chunk.x; x < east;) {
      const flat = (at: number) => at < east && !soft(at, z);
      if (!flat(x)) { x++; continue; }
      let end = x + 1;
      while (flat(end)) end++;
      const corner = (cx: number, cz: number) => ground.vertex({ x: cx, y: 0, z: cz }, fieldUV(cx, cz), 1);
      ground.quad([corner(x, z), corner(end, z), corner(end, z + 1), corner(x, z + 1)], up);
      x = end;
    }
  }
  yield;

  const step = 1 / STEPS_PER_TILE;
  const bed = new Map<string, number>(), top = new Map<string, number>(), sunk = new Map<string, number>();
  const depthAt = (x: number, z: number) => {
    const key = `${x},${z}`;
    let d = sunk.get(key);
    if (d === undefined) sunk.set(key, d = sink(wetness(isWet, x, z)) * map.at(x, z).depth);
    return d;
  };
  const shared = (store: Map<string, number>, i: number, j: number, make: (x: number, z: number) => number) => {
    const key = `${i},${j}`;
    let k = store.get(key);
    if (k === undefined) store.set(key, k = make(i * step, j * step));
    return k;
  };
  const surfaceY = -WATER_DEPTH_TILES.surface;
  // Ground left above the water on a water tile, or only just under it (its corners, where the bank rounds off),
  // takes the look of the land beside it, so the bed's pixels never show at the waterline.
  const paintAt = (x: number, z: number): [number, number] => {
    if (-depthAt(x, z) < surfaceY - SHALLOW_PAINT) return fieldUV(x, z);
    let best: [number, number] | null = null, bestGap = Infinity;
    for (let i = Math.floor(x) - 1; i <= Math.floor(x); i++) {
      for (let j = Math.floor(z) - 1; j <= Math.floor(z); j++) {
        // Tiles touching the point: if one is dry, the point already shows land.
        if (x >= i && x <= i + 1 && z >= j && z <= j + 1 && !isWet(i, j)) return fieldUV(x, z);
      }
    }
    for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++) {
      for (let j = Math.floor(z) - 1; j <= Math.floor(z) + 1; j++) {
        if (isWet(i, j)) continue;
        const px = Math.min(i + 1 - WALL_INSET_TILES, Math.max(i + WALL_INSET_TILES, x));
        const pz = Math.min(j + 1 - WALL_INSET_TILES, Math.max(j + WALL_INSET_TILES, z));
        const gap = Math.hypot(px - x, pz - z);
        if (gap < bestGap) { bestGap = gap; best = [px, pz]; }
      }
    }
    return best ? fieldUV(best[0], best[1]) : fieldUV(x, z);
  };
  let wetCells = 0;
  for (let tz = chunk.z; tz < chunk.z + chunk.h; tz++) {
    for (let tx = chunk.x; tx < east; tx++) {
      if (!soft(tx, tz)) continue;
      const i0 = tx * STEPS_PER_TILE, j0 = tz * STEPS_PER_TILE;
      for (let i = i0; i < i0 + STEPS_PER_TILE; i++) {
        for (let j = j0; j < j0 + STEPS_PER_TILE; j++) {
          const cell = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
          ground.quad(cell.map(([a, b]) => shared(bed, a, b, (x, z) => {
            const d = depthAt(x, z);
            return ground.vertex({ x, y: -d, z }, paintAt(x, z), 1 - WET_SHADE * Math.min(1, d / WATER_DEPTH_TILES.bank));
          })), up);
          // Water only where the ground dips under it somewhere in the cell; elsewhere the land hides it anyway.
          if (!cell.some(([a, b]) => -depthAt(a * step, b * step) < surfaceY + 0.01)) continue;
          wetCells++;
          surface.quad(cell.map(([a, b]) => shared(top, a, b, (x, z) =>
            surface.vertex({ x, y: surfaceY, z }, [0, 0], 1))), up);
        }
      }
    }
    yield;
  }

  // Walls only where water meets a bridge's flat deck.
  const foot = -WATER_DEPTH_TILES.bank - 0.02;
  const banks = map.banks.filter(({ from, to, toLand }) => {
    const mx = (from.x + to.x) / 2 - toLand.x / 2, mz = (from.z + to.z) / 2 - toLand.z / 2;
    return inChunk(chunk, mx, mz) && kindOf(Math.floor(mx + toLand.x), Math.floor(mz + toLand.z)) === "bridge";
  });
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

  const name = `${chunk.x},${chunk.z}`, groundMesh = ground.build(scene, `chunk-ground-${name}`);
  groundMesh.parent = parent;
  if (wetCells === 0) return { ground: groundMesh, surface: null };
  const surfaceMesh = surface.build(scene, `water-${name}`);
  surfaceMesh.parent = parent;
  // The column is what lies over the sunk ground, so the water thins to nothing at its soft edge.
  setWater(surfaceMesh, (x, z) => {
    const p = map.at(x, z), column = Math.max(0, depthAt(x, z) + surfaceY);
    return { ...p, shore: Math.min(p.shore, column * SHORE_PER_COLUMN), column };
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

  build(scene: Scene, name: string): Mesh {
    const data = new VertexData(), normals: number[] = [];
    VertexData.ComputeNormals(this.positions, this.indices, normals);
    Object.assign(data, { positions: this.positions, indices: this.indices, normals, uvs: this.uvs });
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    mesh.setVerticesData(VertexBuffer.ColorKind, this.colors, false, 4);
    return mesh;
  }
}
