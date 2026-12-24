import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ArenaScene } from "../battle/scene.js";
import { ownOutline } from "../battle/pixel.js";
import { GROUND_LOOKS, type GroundLook } from "../overworld/groundMaterial.js";
import { arenaGround } from "./land.js";
import { arenaPaint } from "./models.js";
import { noise, paintTexture, smoothstep, softNoise, type Rgb } from "./paint.js";
import type { FloorColor } from "./floors.js";
import { tone, type RampName } from "./ramps.js";
import { keepStone, meanColor } from "./stoneLight.js";

const GROUND_M = 228;
/** One tile of the ground's picture, metres; its patches wrap at this. */
export const GROUND_TILE_M = 12;
const FLOOR_PX = 1280, GROUND_PX = 256;
/** The floor reaches this far past the ring, where it has melted into the ground. */
export const FLOOR_PAST_RING_M = 3;
/** The floor's surface (the style sheet's calm floor): its joints only just raised and sunk, its patches gentle, its roll
    next to none, since a low moon draws a roll as long smears. */
const CALM: GroundLook = { ...GROUND_LOOKS.arena, pictureBump: 0.55, rollBump: 0.04, patch: 0.04 };

export interface StageLook {
  floor: FloorColor;
  /** Must wrap every GROUND_TILE_M (build it with `patchy(..., GROUND_TILE_M / sizeM)`). */
  ground: FloorColor;
  surface?: Partial<GroundLook>;
  /** Its models' stone, painted `wall`, and its floor if that's stone (`paved`, or `all`: its ground too) keep a stone's
   * colour at every hour (stoneLight.ts). */
  stone?: { wall: Color3; wallAtNight?: Color3; paved?: "floor" | "all" };
}

/** The ground's picture at a world spot: its texture's tile starts at the plane's corner. */
const groundAt = (ground: FloorColor) => (x: number, z: number) => {
  const w = (v: number) => ((((v + GROUND_M / 2) % GROUND_TILE_M) + GROUND_TILE_M) % GROUND_TILE_M) - GROUND_TILE_M / 2;
  return ground(w(x), w(z));
};

/** The ground out to the far hills, and the floor, painted, its rim melting into the ground. */
export function stage(
  ctx: ArenaScene, root: TransformNode, own: <M extends Material>(m: M) => M, radius: number, look: StageLook,
): StandardMaterial {
  const { scene } = ctx;
  const plain = (name: string, tex: StandardMaterial["diffuseTexture"]) => {
    const m = own(new StandardMaterial(name, scene));
    m.diffuseTexture = tex;
    m.specularColor = Color3.Black();
    ownOutline(m);
    return m;
  };
  const ground = plain("arena-ground",
    paintTexture(scene, "arena-ground", GROUND_PX, GROUND_TILE_M, look.ground, GROUND_M / GROUND_TILE_M));
  const extent = 2 * (radius + FLOOR_PAST_RING_M), world = groundAt(look.ground);
  const floorTex = paintTexture(scene, "arena-floor", FLOOR_PX, extent, (x, z) => {
    const r = Math.hypot(x, z);
    return r > radius + FLOOR_PAST_RING_M - 0.3 ? world(x, z) : look.floor(x, z);
  });
  const floor = plain("arena-floor", floorTex);
  floor.zOffset = -1;
  const plane = MeshBuilder.CreateGround("arena-ground", { width: GROUND_M, height: GROUND_M }, scene);
  plane.material = ground;
  const disc = MeshBuilder.CreateGround("arena-floor", { width: extent, height: extent }, scene);
  disc.position.y = 0.01;
  disc.material = floor;
  for (const m of [plane, disc]) {
    m.receiveShadows = true;
    m.isPickable = false;
    m.parent = root;
  }
  arenaGround([ground, floor], { ...CALM, ...look.surface });
  if (look.stone) {
    keepStone(root, { floors: { all: [floor, ground], floor: [floor], none: [] }[look.stone.paved ?? "none"], floor: meanColor(look.floor, radius),
      walls: arenaPaint(scene), wall: look.stone.wall, wallAtNight: look.stone.wallAtNight });
  }
  return ground;
}

/** More of the ground at a height (a quarry's top): seen only from above, so it can lie over the arena unseen. */
export function raisedGround(ctx: ArenaScene, root: TransformNode, material: Material, y: number): Mesh {
  const plane = MeshBuilder.CreateGround("arena-ground-raised", { width: GROUND_M, height: GROUND_M }, ctx.scene);
  plane.material = material;
  plane.position.y = y;
  plane.receiveShadows = true;
  plane.isPickable = false;
  plane.parent = root;
  return plane;
}

export interface HillsLook {
  ramp: RampName; tone: number; fromM: number; toM: number; heightM: number; seed: number;
  /** The land they rise from (m). */
  baseY?: number;
}

/**
 * Low rolling land far round the arena, so the eye never meets a bare horizon: painted from its ramp, shade at its foot,
 * its tops toward the ramp's light; the air (post/airFog.ts) and fog fade it into the sky.
 */
export function farHills(ctx: ArenaScene, root: TransformNode, look: HillsLook): Mesh {
  const sides = 96, rings = 4, positions: number[] = [], colors: number[] = [], indices: number[] = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2, u = i / sides * 12;
    const crest = look.heightM * (0.25 + 0.6 * softNoise(u, 0.5, look.seed, 12) + 0.35 * noise(u * 3, 1.5, look.seed + 1, 36));
    for (let j = 0; j <= rings; j++) {
      const f = j / rings, r = look.fromM + (look.toM - look.fromM) * f;
      const y = crest * Math.sin(Math.PI * Math.min(1, f * 1.4)) ** 0.8 - 0.3;
      positions.push(Math.sin(a) * r, y + (look.baseY ?? 0), Math.cos(a) * r);
      const c: Rgb = [0, 0, 0], at = tone(look.ramp, look.tone + 0.5 - 0.6 * smoothstep(0, look.heightM, y));
      c[0] = at.r; c[1] = at.g; c[2] = at.b;
      colors.push(c[0], c[1], c[2], 1);
    }
  }
  for (let i = 0; i < sides; i++) {
    for (let j = 0; j < rings; j++) {
      const a = i * (rings + 1) + j, b = a + rings + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.colors = colors;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  data.normals = normals;
  const hills = new Mesh("arena-hills", ctx.scene);
  data.applyToMesh(hills);
  hills.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
  hills.material = arenaPaint(ctx.scene);
  hills.useVertexColors = true;
  hills.isPickable = false;
  hills.parent = root;
  return hills;
}
