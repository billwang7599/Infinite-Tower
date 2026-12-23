import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { seededRandom } from "@infinite-tower/shared";

/**
 * One grass tuft, a tile's worth of height 1 (thin instances scale it): a handful of tapered, gently curved blades
 * leaning out from a small clump. Their normals lean up, so a lawn takes light like the ground it grows from instead
 * of flickering light and dark as blades turn. `position.y` runs 0 at the foot to 1 at the tallest tip: the shader
 * bends by it.
 */
export const TUFT = { blades: 7, segments: 3, rootWidth: 0.075, clumpRadius: 0.11, lean: 0.38 };

export function tuftGeometry(seed = 3): VertexData {
  const rand = seededRandom(seed), positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const uvs: number[] = [];
  for (let b = 0; b < TUFT.blades; b++) {
    const around = (b / TUFT.blades) * Math.PI * 2 + rand() * 0.6;
    const ox = Math.cos(around) * TUFT.clumpRadius * rand(), oz = Math.sin(around) * TUFT.clumpRadius * rand();
    const height = 0.55 + 0.45 * rand(), lean = TUFT.lean * (0.4 + rand());
    const faceYaw = around + Math.PI / 2 + (rand() - 0.5) * 0.8;
    const wx = Math.cos(faceYaw), wz = Math.sin(faceYaw), lx = Math.cos(around), lz = Math.sin(around);
    const base = positions.length / 3;
    for (let s = 0; s <= TUFT.segments; s++) {
      const t = s / TUFT.segments, y = height * t, out = lean * t * t;
      const half = s === TUFT.segments ? 0 : TUFT.rootWidth * (1 - t * 0.85) / 2;
      const cx = ox + lx * out, cz = oz + lz * out;
      for (const side of s === TUFT.segments ? [0] : [-1, 1]) {
        positions.push(cx + wx * half * side, y, cz + wz * half * side);
        // Mostly up, a little toward the lean: lit like turf.
        const nx = lx * 0.35, ny = 1, nz = lz * 0.35, n = Math.hypot(nx, ny, nz);
        normals.push(nx / n, ny / n, nz / n);
        uvs.push(side * 0.5 + 0.5, t);
      }
    }
    for (let s = 0; s < TUFT.segments; s++) {
      const a = base + s * 2;
      if (s === TUFT.segments - 1) indices.push(a, a + 1, a + 2);
      else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  data.uvs = uvs;
  return data;
}
