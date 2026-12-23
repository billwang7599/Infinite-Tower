import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Matrix } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { EnemyDef, Entity } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../toon/palette.js";
import { bevelBoxData } from "../bevel.js";
import { enemyMaterial, rampMaterial } from "../shape.js";

/**
 * The Quarry Warden: cut pad stone, chunky dressed blocks (bevelled) and nothing finer, cool slate with warm seams
 * that glow where the soul shows. About 5.6 m tall. Faces +z; its pivots match pose.ts (arms and legs hang down from them).
 */
export interface WardenModel {
  root: TransformNode;
  hips: TransformNode;
  torso: TransformNode;
  /** Each leg: the hip pivot and the knee pivot. */
  legs: { hip: TransformNode; knee: TransformNode; stone: StandardMaterial; base: Color3 }[];
  rightShoulder: TransformNode;
  leftYaw: TransformNode;
  leftShoulder: TransformNode;
  fist: Mesh;
  fistStump: Mesh;
  materials: StandardMaterial[];
  baseEmissive: Color3[];
  glow: StandardMaterial;
  core: StandardMaterial;
  visualYaw: number;
  gait: number;
  pace: number;
  clock: number;
}

export function disposeWarden(v: WardenModel): void {
  v.root.dispose();
  for (const m of v.materials) m.dispose();
}

/** How far each block's edges are cut back, at most: enough to catch a highlight at the giant's size. */
const BEVEL = 0.12;

export const GLOW_BASE = new Color3(0.55, 0.32, 0.08);
export const CORE_BASE = new Color3(0.9, 0.55, 0.15);

export function buildWarden(ctx: ArenaScene, e: Entity, parent: TransformNode, def: EnemyDef, yaw: number): WardenModel {
  const { scene, sky } = ctx;
  const materials: StandardMaterial[] = [];
  const mat = (name: string, hex: string): StandardMaterial => {
    const m = hex.startsWith("#") ? enemyMaterial(scene, name, hex, 0.04)
      : rampMaterial(scene, name, FIGHTER_RAMPS[hex as FighterRampName], 0.04);
    materials.push(m);
    return m;
  };
  const stone = mat("warden-stone", "wardenStone");
  const pale = mat("warden-pale", "wardenPale");
  const dark = mat("warden-dark", "wardenDark");
  const glow = mat("warden-glow", "#ffcf7a");
  glow.emissiveColor = GLOW_BASE.clone();
  const core = mat("warden-core", "#ffd58a");
  core.emissiveColor = CORE_BASE.clone();

  const meshes: Mesh[] = [], small: Mesh[] = [];
  const node = (name: string, under: TransformNode, x: number, y: number, z: number): TransformNode => {
    const n = new TransformNode(`${name}-${e}`, scene);
    n.parent = under;
    n.position.set(x, y, z);
    return n;
  };
  /**
   * Blocks centered at (x, y, z) under `under`, as one mesh: one draw (and one outline, one shadow cast) per joint and
   * material, not per block, since a giant's blocks are many and it fills the screen.
   */
  const piece = (
    name: string, under: TransformNode, material: StandardMaterial,
    ...boxes: (readonly [w: number, h: number, d: number, x: number, y: number, z: number])[]
  ): Mesh => {
    const data = boxes.map(([w, h, d, x, y, z]) => {
      const v = bevelBoxData(w, h, d, Math.min(BEVEL, Math.min(w, h, d) * 0.15));
      v.transform(Matrix.Translation(x, y, z));
      return v;
    });
    const merged = data.length === 1 ? data[0]! : data[0]!.merge(data.slice(1));
    const m = new Mesh(`${name}-${e}`, scene);
    (merged as VertexData).applyToMesh(m);
    m.parent = under;
    m.material = material;
    m.isPickable = false;
    meshes.push(m);
    return m;
  };
  const block = (
    name: string, under: TransformNode, material: StandardMaterial, w: number, h: number, d: number,
    x: number, y: number, z: number,
  ): Mesh => piece(name, under, material, [w, h, d, x, y, z]);

  const root = node("warden-root", parent, 0, -def.radius, 0);
  const hips = node("warden-hips", root, 0, 2.2, 0);
  block("w-pelvis", hips, dark, 2.5, 0.8, 1.5, 0, 0, 0);

  const legs = ([-1, 1] as const).map((s) => {
    const legStone = s < 0 ? stone : mat("warden-stone-r", "wardenStone");
    const hip = node("w-hip", hips, s * 0.95, -0.2, 0.3);
    block("w-thigh", hip, legStone, 1.05, 1.15, 1.1, 0, -0.55, 0);
    const knee = node("w-knee", hip, 0, -1.05, 0);
    block("w-shin", knee, legStone, 0.95, 0.95, 1.0, 0, -0.45, 0);
    block("w-foot", knee, dark, 1.2, 0.35, 1.55, 0, -0.85, 0.18);
    small.push(block("w-knee-seam", knee, glow, 0.12, 0.6, 0.12, s * 0.42, -0.35, 0.52));
    return { hip, knee, stone: legStone, base: legStone.diffuseColor.clone() };
  });

  const torso = node("warden-torso", hips, 0, 0.35, 0);
  piece("w-trunk", torso, stone, [2.6, 1.0, 1.6, 0, 0.5, 0], [3.2, 1.3, 1.9, 0, 1.6, 0.05]);
  piece("w-shoulders", torso, pale, [3.7, 0.55, 1.6, 0, 2.3, 0], [0.95, 0.8, 0.95, 0, 2.75, 0.35]);
  block("w-brow", torso, dark, 1.05, 0.22, 0.3, 0, 2.95, 0.82);
  const seams = piece("w-seams", torso, glow,
    [0.18, 0.1, 0.05, -0.22, 2.72, 0.84], [0.18, 0.1, 0.05, 0.22, 2.72, 0.84],
    [0.1, 1.1, 0.06, -0.9, 1.4, 1.01], [0.7, 0.08, 0.06, 0.75, 0.9, 0.81]);
  const coreStone = block("w-core", torso, core, 0.75, 0.75, 0.3, 0, 1.45, 1.0);

  const rightShoulder = node("w-r-shoulder", torso, 2.0, 2.05, 0);
  block("w-r-pauldron", rightShoulder, pale, 1.2, 0.8, 1.3, 0.05, 0, 0);
  piece("w-r-arm", rightShoulder, stone, [0.95, 1.5, 0.95, 0, -0.95, 0], [1.05, 1.3, 1.05, 0, -2.25, 0]);
  const fist = block("w-fist", rightShoulder, dark, 1.35, 1.25, 1.35, 0, -3.35, 0);
  small.push(block("w-fist-seam", fist, glow, 1.37, 0.1, 0.4, 0, 0.1, 0));
  const fistStump = block("w-stump", rightShoulder, dark, 0.9, 0.5, 0.9, 0, -3.0, 0);
  fistStump.setEnabled(false);

  const leftYaw = node("w-l-yaw", torso, -1.95, 2.05, 0);
  const leftShoulder = node("w-l-shoulder", leftYaw, 0, 0, 0);
  block("w-l-pauldron", leftShoulder, pale, 1.1, 0.75, 1.2, -0.05, 0, 0);
  piece("w-l-arm", leftShoulder, stone, [0.75, 1.8, 0.8, 0, -1.1, 0], [0.7, 1.7, 0.75, 0, -2.75, 0]);
  block("w-l-hand", leftShoulder, dark, 0.45, 1.0, 1.25, 0, -3.95, 0.1);

  // The glowing seams and the core sit on its surface: too small to cast a shadow worth its cost.
  small.push(seams, coreStone);
  for (const m of meshes) if (!small.includes(m)) sky.castShadows(m);
  root.rotation.y = yaw;
  return {
    root, hips, torso, legs, rightShoulder, leftYaw, leftShoulder, fist, fistStump, materials,
    baseEmissive: materials.map((m) => m.emissiveColor.clone()), glow, core, visualYaw: yaw, gait: 0, pace: 0, clock: 0,
  };
}
