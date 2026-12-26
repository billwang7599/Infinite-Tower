import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { EnemyDef, Entity, Vec3 } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../toon/palette.js";
import { blob, horn, mergeStill, sweep, tube } from "../form.js";
import { cutRibs, lengthwise, newLegHold, rampMaterial, type LegHold } from "../shape.js";
import { fadesWhole } from "../../battle/lens.js";
import type { Muzzle } from "../snoutRoom.js";
import { newFlinch, type Flinch } from "../flinch.js";

/** The head's pivot and the nose's front, in the model (see snoutRoom.ts). */
export const WOLF_MUZZLE: Muzzle = { pivotY: 1.0, pivotZ: 0.68, tipY: 1.04, tipZ: 1.405, halfWidthM: 0.1 };

/** The legs: hips' height, and each leg's thigh and lower leg (m); a paw's half-height is `foot`. */
export const WOLF_LEG = { hipY: 0.62, foot: 0.044, fore: { thigh: 0.3, lower: 0.3 }, hind: { thigh: 0.28, lower: 0.32 } };
export const WOLF_HIPS: readonly { x: number; z: number }[] = [
  { x: -0.17, z: 0.45 }, { x: 0.17, z: 0.45 }, { x: -0.17, z: -0.55 }, { x: 0.17, z: -0.55 },
];

/** The head is pale from here forward, along z: the muzzle, past its stop. */
const MUZZLE_FROM_Z = 0.36;

export interface WolfModel {
  root: TransformNode;
  model: TransformNode;
  trunk: Mesh;
  /** The dark ruff along its back: raised, its hackles. */
  ruff: Mesh;
  head: TransformNode;
  ears: TransformNode[];
  jaw: TransformNode;
  tail: TransformNode;
  /** Hip pivots: front-left, front-right, back-left, back-right. */
  legs: [TransformNode, TransformNode, TransformNode, TransformNode];
  /** Each leg's knee, in the same order. */
  knees: TransformNode[];
  materials: StandardMaterial[];
  baseEmissive: Color3[];
  eyes: StandardMaterial;
  gait: number;
  pace: number;
  legHolds: LegHold[];
  ground: number;
  visualYaw: number;
  clock: number;
  /** Its body turned from its facing toward where it walks (rad): it circles side-on, eyes on you. */
  turn: number;
  flinch: Flinch;
  /** How far the model stands back from someone right in front (snoutRoom.ts), m. */
  room: number;
}

export function disposeWolf(v: WolfModel): void {
  v.root.dispose();
  for (const m of v.materials) m.dispose();
}

/** The colours a wolf's body is drawn in: another kind on the same body brings its own. */
export interface WolfCoat { fur: FighterRampName; dark: FighterRampName; pale: FighterRampName; saddle: FighterRampName; eyes: FighterRampName }
const GREY: WolfCoat = { fur: "wolfCoat", dark: "wolfDark", pale: "wolfPale", saddle: "wolfSaddle", eyes: "wolfAccent" };

// Faces +z locally. Lean and deep-chested: a thick ruff over the shoulders, a long muzzle, a brush of a tail.
export function buildWolf(
  ctx: ArenaScene, e: Entity, parent: TransformNode, def: EnemyDef, yaw: number, coat: WolfCoat = GREY,
): WolfModel {
  const { scene, sky } = ctx;
  const materials: StandardMaterial[] = [];
  const mat = (name: string, ramp: FighterRampName): StandardMaterial => {
    const m = rampMaterial(scene, name, FIGHTER_RAMPS[ramp]);
    materials.push(m);
    return m;
  };
  const fur = mat("wolf-fur", coat.fur);
  const dark = mat("wolf-dark", coat.dark);
  const pale = mat("wolf-pale", coat.pale);
  const saddle = mat("wolf-saddle", coat.saddle);
  const nose = mat("wolf-nose", "pupil");
  const teeth = mat("wolf-teeth", "bone");
  const mouth = mat("wolf-mouth", "mouth");
  const eyes = mat("wolf-eyes", coat.eyes);
  const slit = mat("wolf-slit", "pupil");
  eyes.emissiveColor = new Color3(0.4, 0.28, 0.06);

  const parts: Mesh[] = [];
  const part = (m: Mesh, under: TransformNode, material: StandardMaterial): Mesh => {
    m.parent = under;
    m.material = material;
    m.isPickable = false;
    parts.push(m);
    return m;
  };
  const node = (name: string, under: TransformNode, x: number, y: number, z: number): TransformNode => {
    const n = new TransformNode(name, scene);
    n.parent = under;
    n.position.set(x, y, z);
    return n;
  };
  const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

  const root = new TransformNode(`wolf-root-${e}`, scene);
  root.parent = parent;
  root.position.y = -def.radius;
  const model = node(`wolf-model-${e}`, root, 0, 0, 0);

  // A deep chest, a tucked waist, the haunches; the pale underside from throat to belly.
  const trunk = part(lengthwise(scene, "w-body", [
    { z: -0.78, w: 0, h: 0, dy: 0.04 }, { z: -0.74, w: 0.13, h: 0.13, dy: 0.04 }, { z: -0.62, w: 0.22, h: 0.21, dy: 0.03 },
    { z: -0.42, w: 0.22, h: 0.2, dy: 0.04 }, { z: -0.18, w: 0.21, h: 0.2, dy: 0.05 }, { z: 0.08, w: 0.25, h: 0.27, dy: 0 },
    { z: 0.34, w: 0.28, h: 0.34, dy: -0.03 }, { z: 0.54, w: 0.24, h: 0.3, dy: 0.04 }, { z: 0.68, w: 0.15, h: 0.19, dy: 0.13 },
    { z: 0.74, w: 0, h: 0, dy: 0.16 },
  ], 2), model, fur);
  trunk.position.y = 0.82;
  part(lengthwise(scene, "w-chest", [
    { z: -0.3, w: 0, h: 0, dy: -0.1 }, { z: -0.2, w: 0.12, h: 0.08, dy: -0.11 }, { z: 0.1, w: 0.17, h: 0.14, dy: -0.15 },
    { z: 0.4, w: 0.22, h: 0.22, dy: -0.12 }, { z: 0.62, w: 0.16, h: 0.2, dy: 0.02 }, { z: 0.7, w: 0, h: 0, dy: 0.08 },
  ], 2), trunk, pale);
  // The ruff: a darker saddle of thick fur over the neck and shoulders, with a few broad tufts along the spine. It
  // grows from its own base, so raised (its hackles) it swells upward and never parts from the back.
  const RUFF_BASE = 0.2;
  const ruffParts: Mesh[] = [lengthwise(scene, "w-ruff", [
    { z: -0.12, w: 0, h: 0, dy: -0.02 }, { z: -0.02, w: 0.15, h: 0.07, dy: -0.02 }, { z: 0.2, w: 0.25, h: 0.11, dy: 0.0 },
    { z: 0.42, w: 0.28, h: 0.14, dy: 0.03 }, { z: 0.6, w: 0.24, h: 0.14, dy: 0.04 }, { z: 0.72, w: 0.17, h: 0.11, dy: 0.02 },
    { z: 0.8, w: 0, h: 0, dy: 0.0 },
  ], 2)];
  for (let i = 0; i < 6; i++) {
    const z = 0.66 - i * 0.13, y = 0.1 - Math.abs(i - 2) * 0.012, h = 0.05 + 0.03 * Math.sin((Math.PI * (i + 0.5)) / 6);
    for (const sx of i < 4 ? [-1, 0, 1] : [0]) {
      ruffParts.push(horn(scene, "w-tuft", [v(sx * 0.13, y - 0.04 - Math.abs(sx) * 0.03, z + 0.05),
        v(sx * 0.16, y + h * 0.6 - Math.abs(sx) * 0.03, z - 0.04), v(sx * 0.18, y + h - Math.abs(sx) * 0.04, z - 0.13)],
      0.085, { flat: 0.4 }));
    }
  }
  const ruffData = ruffParts.map((m) => { const d = VertexData.ExtractFromMesh(m); m.dispose(); return d; });
  ruffData[0]!.merge(ruffData.slice(1), true);
  const ruff = new Mesh("w-ruff", scene);
  ruffData[0]!.applyToMesh(ruff);
  part(ruff, trunk, saddle);
  ruff.position.y = RUFF_BASE;

  // The head: a broad skull, a long muzzle under a stop, the nose; amber eyes under a slanted brow.
  const head = fadesWhole(node("w-head", model, 0, 1.0, 0.68));
  const skull = cutRibs([
    { z: -0.14, w: 0, h: 0, dy: 0.05 }, { z: -0.11, w: 0.12, h: 0.11, dy: 0.05 }, { z: 0.02, w: 0.19, h: 0.17, dy: 0.06 },
    { z: 0.16, w: 0.2, h: 0.17, dy: 0.06 }, { z: 0.3, w: 0.14, h: 0.12, dy: 0.03 }, { z: 0.44, w: 0.11, h: 0.1, dy: 0.0 },
    { z: 0.6, w: 0.088, h: 0.078, dy: -0.005 }, { z: 0.68, w: 0.06, h: 0.058, dy: 0.0 }, { z: 0.7, w: 0, h: 0, dy: 0 },
  ], MUZZLE_FROM_Z);
  part(lengthwise(scene, "w-skull", skull.back, 2), head, fur);
  part(lengthwise(scene, "w-muzzle", skull.front, 2), head, pale);
  part(blob(scene, "w-nose", v(0, 0.035, 0.675), v(0.042, 0.032, 0.035), 12), head, nose);
  part(sweep(scene, "w-lip", [
    { at: v(0, -0.045, 0.32), r: 0 }, { at: v(0, -0.05, 0.36), r: 0.01, wide: 8, flat: 0.6 },
    { at: v(0, -0.04, 0.6), r: 0.01, wide: 5, flat: 0.6 }, { at: v(0, -0.03, 0.66), r: 0 },
  ], { smooth: 3, sides: 10 }), head, mouth);
  const jaw = node("w-jaw", head, 0, -0.065, 0.3);
  part(lengthwise(scene, "w-jaw", [
    { z: -0.12, w: 0, h: 0, dy: 0.02 }, { z: -0.08, w: 0.1, h: 0.06, dy: 0.02 }, { z: 0.08, w: 0.085, h: 0.045 },
    { z: 0.24, w: 0.06, h: 0.032, dy: 0.005 }, { z: 0.31, w: 0.035, h: 0.022, dy: 0.008 }, { z: 0.33, w: 0, h: 0, dy: 0.01 },
  ], 2), jaw, pale);
  const ears: TransformNode[] = [];
  for (const s of [-1, 1]) {
    const ear = node("w-ear", head, s * 0.1, 0.2, 0.04);
    part(sweep(scene, "w-ear", [
      { at: v(0, -0.03, 0), r: 0.07, wide: 1.2, flat: 0.4 }, { at: v(s * 0.025, 0.09, -0.015), r: 0.05, wide: 1.1, flat: 0.4 },
      { at: v(s * 0.05, 0.2, -0.03), r: 0 },
    ], { smooth: 3, sides: 10, side: v(1, 0, 0) }), ear, dark);
    part(sweep(scene, "w-ear-in", [
      { at: v(0, -0.0, 0.022), r: 0.045, wide: 1.1, flat: 0.25 }, { at: v(s * 0.03, 0.13, 0.0), r: 0 },
    ], { smooth: 1, sides: 8, side: v(1, 0, 0) }), ear, pale);
    ears.push(ear);
    const socket = node("w-socket", head, s * 0.11, 0.1, 0.3);
    socket.rotation.y = s * 0.45;
    part(blob(scene, "w-eye", v(0, 0, 0), v(0.034, 0.024, 0.02), 12), socket, eyes);
    part(blob(scene, "w-slit", v(0, 0, 0.016), v(0.012, 0.016, 0.006), 8), socket, slit);
    part(sweep(scene, "w-brow", [
      { at: v(s * 0.05, 0.135, 0.36), r: 0 }, { at: v(s * 0.075, 0.135, 0.34), r: 0.022, wide: 1.5, flat: 0.6 },
      { at: v(s * 0.15, 0.15, 0.28), r: 0.02, wide: 1.3, flat: 0.6 }, { at: v(s * 0.18, 0.15, 0.24), r: 0 },
    ], { smooth: 3, sides: 8 }), head, dark);
    part(horn(scene, "w-fang", [v(s * 0.05, -0.06, 0.58), v(s * 0.05, -0.1, 0.585), v(s * 0.048, -0.13, 0.58)], 0.016),
      head, teeth);
    part(horn(scene, "w-fang", [v(s * 0.035, 0.005, 0.25), v(s * 0.035, 0.035, 0.25), v(s * 0.034, 0.05, 0.245)], 0.011),
      jaw, teeth);
    part(horn(scene, "w-cheek", [v(s * 0.15, -0.02, 0.1), v(s * 0.21, -0.08, 0.0), v(s * 0.22, -0.12, -0.1)], 0.06,
      { flat: 0.5 }), head, fur);
  }

  // A brush of a tail, dark at its tip.
  const tail = node("w-tail", model, 0, 0.95, -0.7);
  part(sweep(scene, "w-brush", [
    { at: v(0, 0.02, 0.02), r: 0.05 }, { at: v(0, -0.12, -0.03), r: 0.09 }, { at: v(0, -0.3, -0.06), r: 0.115 },
    { at: v(0, -0.48, -0.05), r: 0.1 }, { at: v(0, -0.58, -0.03), r: 0.06 }, { at: v(0, -0.66, 0), r: 0 },
  ], { smooth: 3, sides: 14 }), tail, fur);
  part(sweep(scene, "w-brush-tip", [
    { at: v(0, -0.5, -0.045), r: 0.104 }, { at: v(0, -0.58, -0.03), r: 0.066 }, { at: v(0, -0.675, 0), r: 0 },
  ], { smooth: 3, sides: 14 }), tail, dark);

  const knees: TransformNode[] = [];
  const hip = (x: number, z: number, front: boolean): TransformNode => {
    const pivot = node("w-hip", model, x, WOLF_LEG.hipY, z);
    const { thigh: a, lower: b } = front ? WOLF_LEG.fore : WOLF_LEG.hind;
    part(tube(scene, "w-thigh", v(-Math.sign(x) * 0.03, 0.16, front ? 0 : -0.02), v(0, -a, 0), front ? 0.12 : 0.16, 0.055,
      { belly: 0.12, bellyAt: 0.3, flat: 0.62, side: v(0, 0, 1) }), pivot, fur);
    const knee = node("w-knee", pivot, 0, -a, 0);
    part(tube(scene, "w-shin", v(0, 0, 0), v(0, -(b - 0.08), 0), 0.062, 0.045, { belly: 0.1 }), knee, fur);
    part(tube(scene, "w-pastern", v(0, -(b - 0.08), 0), v(0, -(b - 0.03), 0.02), 0.04, 0.04), knee, dark);
    part(blob(scene, "w-paw", v(0, -b + 0.005, 0.045), v(0.06, 0.04, 0.085), 12), knee, dark);
    for (const t of [-1, 0, 1]) part(blob(scene, "w-toe", v(t * 0.035, -b - 0.005, 0.115), v(0.022, 0.025, 0.025), 8), knee, dark);
    knees.push(knee);
    return pivot;
  };
  const legs = WOLF_HIPS.map((h, i) => hip(h.x, h.z, i < 2)) as WolfModel["legs"];

  for (const p of mergeStill(parts, new Set([trunk, ruff]))) sky.castShadows(p);
  root.rotation.y = yaw;
  const baseEmissive = materials.map((m) => m.emissiveColor.clone());
  return {
    root, model, trunk, ruff, head, jaw, ears, tail, legs, materials, baseEmissive, eyes, knees, gait: 0, ground: 0, visualYaw: yaw,
    clock: 0, turn: 0, flinch: newFlinch(), pace: 0, room: 0, legHolds: legs.map(newLegHold),
  };
}
