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
import { drownedTint, type RGB } from "./bedTint.js";
import { bankWetness, sink } from "./shore.js";

const STEPS_PER_TILE = 4;
/** Ground sunk to the bank's depth is this much darker: wet earth. */
const WET_SHADE = 0.3;
/** Near a soft bank, the shore distance the shader sees (foam, calm) grows this fast with the water's depth. */
const SHORE_PER_COLUMN = 2.5;
/** How far out past the tiles' edge the waterline lies, about: the tiles' own shore distance starts that far in. */
const WATERLINE_OUT_TILES = 0.25;
/** A wall by a bridge is the deck's edge pixels run down to the bed, this much darker at its foot. */
const WALL_SHADE = { top: 0.75, foot: 0.3 };
const WALL_INSET_TILES = 1.5 / PX_PER_TILE;
/** A ground tile's painted border, about, on a side where its neighbour looks different. */
const BORDER_TILES = 2 / PX_PER_TILE;

interface Point { x: number; y: number; z: number }

const inChunk = (c: Rect, x: number, z: number) => x >= c.x && x < c.x + c.w && z >= c.z && z < c.z + c.h;

export function* chunkWater(
  scene: Scene, world: WorldMap, map: WaterMap, chunk: Rect, material: Material, parent: TransformNode,
  paintOf?: (tileX: number, tileZ: number) => RGB,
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
  // A bridge's deck is painted on the ground: it stays flat, and walled where water or sunk land meets it.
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
    if (d === undefined) sunk.set(key, d = sink(bankWetness(isWet, x, z)) * map.at(x, z).depth);
    return d;
  };
  const shared = (store: Map<string, number>, i: number, j: number, make: (x: number, z: number) => number) => {
    const key = `${i},${j}`;
    let k = store.get(key);
    if (k === undefined) store.set(key, k = make(i * step, j * step));
    return k;
  };
  const surfaceY = -WATER_DEPTH_TILES.surface;
  // Sunk land takes on the bed's colour (the paint of the water beside it) by depth, so the bed's square edge doesn't
  // show through the water. Its points are its tile's own, since the paint on either side of a tile's edge differs.
  const bedOf = (tx: number, tz: number): RGB | null => {
    if (!paintOf || isWet(tx, tz)) return null;
    const sum = [0, 0, 0];
    let n = 0;
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if (!isWet(tx + di, tz + dj) || !inChunk(chunk, tx + di, tz + dj)) continue;
        paintOf(tx + di, tz + dj).forEach((c, k) => { sum[k]! += c; });
        n++;
      }
    }
    return n ? [sum[0]! / n, sum[1]! / n, sum[2]! / n] : null;
  };
  // Each point keeps its own paint: the banks are shaped so the bed's (a water tile's) is always under the water, and
  // any remapping toward the land would have to wrap round a corner, which a triangle can't, leaving dark fins.
  let wetCells = 0;
  for (let tz = chunk.z; tz < chunk.z + chunk.h; tz++) {
    for (let tx = chunk.x; tx < east; tx++) {
      if (!soft(tx, tz)) continue;
      const bedPaint = bedOf(tx, tz), own = bedPaint ? paintOf!(tx, tz) : null;
      // A bed tile beside land draws its painted border on that side: its paint is taken from a little way in, so the
      // border's thin dark line doesn't show through the water either.
      const shoreSide = isWet(tx, tz) && paintOf ? landSides(isWet, tx, tz) : null;
      const store = bedPaint || shoreSide ? new Map<string, number>() : bed;
      const uvAt = (x: number, z: number) => fieldUV(
        shoreSide ? Math.min(Math.max(x, tx + shoreSide.w), tx + 1 - shoreSide.e) : x,
        shoreSide ? Math.min(Math.max(z, tz + shoreSide.s), tz + 1 - shoreSide.n) : z,
      );
      const i0 = tx * STEPS_PER_TILE, j0 = tz * STEPS_PER_TILE;
      for (let i = i0; i < i0 + STEPS_PER_TILE; i++) {
        for (let j = j0; j < j0 + STEPS_PER_TILE; j++) {
          const cell = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const;
          ground.quad(cell.map(([a, b]) => shared(store, a, b, (x, z) => {
            const d = depthAt(x, z), wet = 1 - WET_SHADE * Math.min(1, d / WATER_DEPTH_TILES.bank);
            const tint = bedPaint ? drownedTint(own!, bedPaint, d) : [1, 1, 1];
            return ground.vertex({ x, y: -d, z }, uvAt(x, z), tint.map((t) => t * wet) as unknown as RGB);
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

  // Walls where water meets a bridge's flat deck.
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
  // Land beside a deck sinks to the water while the deck stays flat: the step between is walled down to that land.
  for (let tz = chunk.z; tz < chunk.z + chunk.h; tz++) {
    for (let tx = chunk.x; tx < east; tx++) {
      if (kindOf(tx, tz) !== "bridge") continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (kindOf(tx + dx, tz + dz) === "bridge" || isWet(tx + dx, tz + dz)) continue;
        const at = (k: number) => ({ x: dx ? tx + (dx + 1) / 2 : tx + k * step, z: dz ? tz + (dz + 1) / 2 : tz + k * step });
        const point = (k: number, y: number) => {
          const p = at(k), down = Math.min(1, -y / WATER_DEPTH_TILES.bank);
          return ground.vertex({ ...p, y }, fieldUV(p.x - dx * WALL_INSET_TILES, p.z - dz * WALL_INSET_TILES),
            WALL_SHADE.top + (WALL_SHADE.foot - WALL_SHADE.top) * down);
        };
        for (let k = 0; k < STEPS_PER_TILE; k++) {
          const a = depthAt(at(k).x, at(k).z), b = depthAt(at(k + 1).x, at(k + 1).z);
          if (a > 0 || b > 0) ground.quad([point(k, 0), point(k + 1, 0), point(k + 1, -b), point(k, -a)], { x: dx, y: 0, z: dz });
        }
      }
    }
  }
  yield;

  const name = `${chunk.x},${chunk.z}`, groundMesh = ground.build(scene, `chunk-ground-${name}`);
  groundMesh.parent = parent;
  if (wetCells === 0) return { ground: groundMesh, surface: null };
  const surfaceMesh = surface.build(scene, `water-${name}`);
  surfaceMesh.parent = parent;
  // The column is what lies over the sunk ground, so the water thins to nothing at its soft edge. It's signed (under 0
  // where the ground stands above the water) and the surface shares the ground's triangles, so it runs linearly to
  // the true waterline in every triangle; the shader clamps it per pixel.
  setWater(surfaceMesh, (x, z) => {
    const p = map.at(x, z), column = depthAt(x, z) + surfaceY;
    return { ...p, shore: Math.min(p.shore + WATERLINE_OUT_TILES, column * SHORE_PER_COLUMN), column };
  });
  surfaceMesh.material = material;
  return { ground: groundMesh, surface: surfaceMesh };
}

/** How far in from each side of a water tile its paint is taken: the border's width where land is beside it. */
function landSides(isWet: (i: number, j: number) => boolean, tx: number, tz: number) {
  const inset = (dx: number, dz: number) => (isWet(tx + dx, tz + dz) ? 0 : BORDER_TILES);
  const sides = { w: inset(-1, 0), e: inset(1, 0), s: inset(0, -1), n: inset(0, 1) };
  return sides.w || sides.e || sides.s || sides.n ? sides : null;
}

class Builder {
  private readonly positions: number[] = [];
  private readonly uvs: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];

  vertex(p: Point, [u, v]: [number, number], shade: number | RGB): number {
    this.positions.push(p.x, p.y, p.z);
    this.uvs.push(u, v);
    const [r, g, b] = typeof shade === "number" ? [shade, shade, shade] : shade;
    this.colors.push(r, g, b, 1);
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
    flatGround(normals);
    Object.assign(data, { positions: this.positions, indices: this.indices, normals, uvs: this.uvs });
    const mesh = new Mesh(name, scene);
    data.applyToMesh(mesh);
    mesh.setVerticesData(VertexBuffer.ColorKind, this.colors, false, 4);
    return mesh;
  }
}

/**
 * The sunk ground is lit as flat land, as the ground shader lights all ground (it sets every normal straight up): on a
 * tier without that shader a bank's own slope caught more of a low moon, and a far bank facing it showed a pale band.
 * Walls (a bridge's) keep their own.
 */
function flatGround(normals: number[]): void {
  for (let v = 0; v < normals.length / 3; v++) {
    if (normals[v * 3 + 1]! < 0.5) continue;
    normals[v * 3] = 0;
    normals[v * 3 + 1] = 1;
    normals[v * 3 + 2] = 0;
  }
}
