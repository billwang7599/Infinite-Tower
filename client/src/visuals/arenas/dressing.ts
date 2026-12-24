import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { seededRandom } from "@infinite-tower/shared";
import type { ArenaScene } from "../battle/scene.js";
import { arenaPaint } from "./models.js";
import { tone, type RampName } from "./ramps.js";

/** Small things lying about, each kind one still mesh in its ramps' colours: a single draw, no texture, nothing solid. */
export interface Litter {
  count: number;
  /** Metres from the middle; `drift` over 1 heaps them toward `to`. */
  from: number;
  to: number;
  drift?: number;
  /** Across, metres. */
  size: readonly [number, number];
  /** A ramp and the tones of it to pick between. */
  colors: readonly (readonly [RampName, number, number])[];
  seed: number;
}

interface Shape { positions: number[]; colors: number[]; indices: number[] }

function spread(litter: Litter, add: (at: { x: number; z: number; size: number; yaw: number }, rand: () => number,
  color: { r: number; g: number; b: number }, shape: Shape) => void): Shape {
  const rand = seededRandom(litter.seed), shape: Shape = { positions: [], colors: [], indices: [] };
  for (let i = 0; i < litter.count; i++) {
    const a = rand() * Math.PI * 2, r = litter.from + (litter.to - litter.from) * rand() ** (1 / (litter.drift ?? 1));
    const [ramp, light, dark] = litter.colors[Math.floor(rand() * litter.colors.length)]!;
    add({ x: Math.sin(a) * r, z: Math.cos(a) * r, size: litter.size[0] + rand() * (litter.size[1] - litter.size[0]),
      yaw: rand() * Math.PI * 2 }, rand, tone(ramp, light + rand() * (dark - light)), shape);
  }
  return shape;
}

function drawn(ctx: ArenaScene, root: TransformNode, name: string, shape: Shape): Mesh {
  const data = new VertexData(), normals: number[] = [];
  VertexData.ComputeNormals(shape.positions, shape.indices, normals);
  Object.assign(data, { ...shape, normals });
  const mesh = new Mesh(name, ctx.scene);
  data.applyToMesh(mesh);
  mesh.material = arenaPaint(ctx.scene);
  mesh.useVertexColors = true;
  mesh.receiveShadows = true;
  mesh.isPickable = false;
  mesh.parent = root;
  return mesh;
}

/** Fallen leaves flat on the ground: they may lie where the fight is, being no thicker than paint. */
export function fallenLeaves(ctx: ArenaScene, root: TransformNode, litter: Litter): Mesh {
  return drawn(ctx, root, `arena-leaves-${litter.seed}`, spread(litter, ({ x, z, size, yaw }, rand, c, s) => {
    const first = s.positions.length / 3, long = { x: Math.sin(yaw), z: Math.cos(yaw) }, y = 0.022 + rand() * 0.01;
    // A pointed oval in four corners, its tip a touch up.
    for (const [along, across, lift] of [[-0.5, 0, 0], [0.05, 0.28, 0.004], [0.5, 0, 0.012], [0.05, -0.28, 0]] as const) {
      s.positions.push(x + (long.x * along + long.z * across) * size, y + lift, z + (long.z * along - long.x * across) * size);
      s.colors.push(c.r, c.g, c.b, 1);
    }
    s.indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }));
}

const CORNERS = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]] as const;
const FACES = [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]] as const;

/** Broken stone: squat, uneven blocks with flat faces. Only past the ring, never where a fighter walks. */
export function rubble(ctx: ArenaScene, root: TransformNode, litter: Litter): Mesh {
  const mesh = drawn(ctx, root, `arena-rubble-${litter.seed}`, spread(litter, ({ x, z, size, yaw }, rand, c, s) => {
    const sin = Math.sin(yaw), cos = Math.cos(yaw), tall = 0.45 + rand() * 0.35;
    const at = CORNERS.map(([cx, cy, cz]) => {
      const k = (cy ? 0.36 : 0.5) * (0.8 + rand() * 0.35) * size, lx = cx * k, lz = cz * k * 0.8;
      return [x + lx * cos + lz * sin, cy * size * tall * (0.8 + rand() * 0.4) - 0.02, z - lx * sin + lz * cos] as const;
    });
    FACES.forEach((face, f) => {
      const first = s.positions.length / 3, k = f === 0 ? 1.06 : 0.94;
      for (const i of face) {
        s.positions.push(...at[i]!);
        s.colors.push(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k), 1);
      }
      s.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    });
  }));
  ctx.sky.castShadows(mesh);
  return mesh;
}
