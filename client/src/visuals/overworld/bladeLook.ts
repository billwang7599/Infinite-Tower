import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { seededRandom } from "@infinite-tower/shared";

/**
 * One grass tuft, a tile's worth of height 1 (thin instances scale it): a handful of tapered, gently curved blades
 * leaning out from a small clump. Their normals lean up, so a lawn takes light like the ground it grows from instead
 * of flickering light and dark as blades turn. `position.y` runs 0 at the foot to 1 at the tallest tip: the shader
 * bends by it.
 */
export const TUFT: TuftShape = {
  blades: 7, segments: 3, rootWidth: 0.075, clumpRadius: 0.11, lean: 0.38, taper: 0.85, pointed: true,
};

/**
 * The overworld's tuft, in the ground's pixels: fewer blades, each one ground pixel wide (a sixteenth of a tile) all the
 * way up with a square tip, standing nearly straight, so a lawn reads as pixel grass over pixel ground, not fur.
 */
export const PIXEL_TUFT: TuftShape = {
  blades: 4, segments: 2, rootWidth: 1 / 16, clumpRadius: 0.16, lean: 0.14, taper: 0, pointed: false,
};

/**
 * The smooth look's tuft: a few broad, short, softly pointed blades that hardly lean, so a lawn reads as a soft
 * painted surface with a little life in it rather than fur or scribble.
 */
export const SOFT_TUFT: TuftShape = {
  blades: 5, segments: 2, rootWidth: 0.1, clumpRadius: 0.12, lean: 0.16, taper: 0.9, pointed: true,
};

export interface TuftShape {
  blades: number;
  segments: number;
  rootWidth: number;
  clumpRadius: number;
  lean: number;
  /** How much narrower the blade is at its tip than its foot. */
  taper: number;
  /** A point at the tip, or a square end. */
  pointed: boolean;
}

export function tuftGeometry(seed = 3, shape: TuftShape = TUFT): VertexData {
  const rand = seededRandom(seed), positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const uvs: number[] = [];
  const { blades, segments, rootWidth, clumpRadius, taper, pointed } = shape;
  for (let b = 0; b < blades; b++) {
    const around = (b / blades) * Math.PI * 2 + rand() * 0.6;
    const ox = Math.cos(around) * clumpRadius * rand(), oz = Math.sin(around) * clumpRadius * rand();
    const height = 0.55 + 0.45 * rand(), lean = shape.lean * (0.4 + rand());
    const faceYaw = around + Math.PI / 2 + (rand() - 0.5) * 0.8;
    const wx = Math.cos(faceYaw), wz = Math.sin(faceYaw), lx = Math.cos(around), lz = Math.sin(around);
    const base = positions.length / 3;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments, y = height * t, out = lean * t * t, tip = pointed && s === segments;
      const half = tip ? 0 : rootWidth * (1 - t * taper) / 2;
      const cx = ox + lx * out, cz = oz + lz * out;
      for (const side of tip ? [0] : [-1, 1]) {
        positions.push(cx + wx * half * side, y, cz + wz * half * side);
        // Mostly up, a little toward the lean: lit like turf.
        const nx = lx * 0.35, ny = 1, nz = lz * 0.35, n = Math.hypot(nx, ny, nz);
        normals.push(nx / n, ny / n, nz / n);
        uvs.push(side * 0.5 + 0.5, t);
      }
    }
    for (let s = 0; s < segments; s++) {
      const a = base + s * 2;
      if (pointed && s === segments - 1) indices.push(a, a + 1, a + 2);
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
