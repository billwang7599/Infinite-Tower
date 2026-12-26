/**
 * A model with far fewer triangles, for seeing from afar and for casting its shadow: the vertices that fall in one cell
 * of a grid laid over it become one, at their middle, and the triangles that shrink to nothing go. It keeps the
 * model's shape, lobes and paint.
 */
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";

/** Cells along a part's width, height and depth. */
const CELLS = [6, 8, 6] as const;

export interface Skin { positions: ArrayLike<number>; normals: ArrayLike<number>; colors: ArrayLike<number> | null; indices: ArrayLike<number> }

export function coarseSkin({ positions, normals, colors, indices }: Skin, cells: readonly number[] = CELLS) {
  const count = positions.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3]!, positions[i]!);
    hi[i % 3] = Math.max(hi[i % 3]!, positions[i]!);
  }
  const joined = new Map<number, number>(), into = new Uint32Array(count), stride = colors ? colors.length / count : 0;
  const sums: { n: number; p: number[]; nv: number[]; c: number[] }[] = [];
  for (let i = 0; i < count; i++) {
    let key = 0;
    for (let k = 0; k < 3; k++) {
      const size = hi[k]! - lo[k]! || 1, cell = Math.min(cells[k]! - 1, Math.floor(((positions[3 * i + k]! - lo[k]!) / size) * cells[k]!));
      key = key * 64 + cell;
    }
    let to = joined.get(key);
    if (to === undefined) {
      joined.set(key, to = sums.length);
      sums.push({ n: 0, p: [0, 0, 0], nv: [0, 0, 0], c: Array(stride).fill(0) as number[] });
    }
    const s = sums[to]!;
    s.n++;
    for (let k = 0; k < 3; k++) { s.p[k]! += positions[3 * i + k]!; s.nv[k]! += normals[3 * i + k]!; }
    for (let k = 0; k < stride; k++) s.c[k]! += colors![stride * i + k]!;
    into[i] = to;
  }
  const faces: number[] = [], seen = new Set<string>();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [into[indices[i]!]!, into[indices[i + 1]!]!, into[indices[i + 2]!]!];
    if (a === b || b === c || a === c) continue;
    const least = Math.min(a, b, c), key = (a === least ? [a, b, c] : b === least ? [b, c, a] : [c, a, b]).join();
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push(a, b, c);
  }
  return {
    positions: sums.flatMap((s) => s.p.map((v) => v / s.n)),
    normals: sums.flatMap((s) => { const len = Math.hypot(...s.nv) || 1; return s.nv.map((v) => v / len); }),
    colors: colors ? sums.flatMap((s) => s.c.map((v) => v / s.n)) : null,
    indices: faces,
  };
}

/** A model's part made coarse, kept out of the scene as the part itself is; null if it's too plain to gain by it. */
export function coarsePart(part: Mesh): Mesh | null {
  const read = (kind: string) => part.getVerticesData(kind), positions = read(VertexBuffer.PositionKind), normals = read(VertexBuffer.NormalKind);
  const indices = part.getIndices(), colors = read(VertexBuffer.ColorKind);
  if (!positions || !normals || !indices) return null;
  const skin = coarseSkin({ positions, normals, colors, indices });
  if (skin.indices.length === 0 || skin.indices.length > indices.length * 0.6) return null;
  const mesh = part.clone(`${part.name}-coarse`);
  mesh.makeGeometryUnique();
  const data = new VertexData();
  Object.assign(data, { positions: skin.positions, normals: skin.normals, indices: skin.indices, ...skin.colors ? { colors: skin.colors } : {} });
  // Whatever else the part's shader reads (its uv) is only for textures these painted models don't have.
  for (const kind of part.getVerticesDataKinds()) mesh.removeVerticesData(kind);
  data.applyToMesh(mesh);
  mesh.getScene().removeMesh(mesh);
  return mesh;
}
