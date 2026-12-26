/**
 * The boar's 3D model, built in code (no asset files). 3D so its wind-ups read clearly from any angle. Faces +z
 * locally. Front-heavy: a hump of shoulder and a bristled crest, a wedge of a head down to its snout, tusks curling up.
 */
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { EnemyDef, Entity, Vec3 } from "@infinite-tower/shared";
import type { ArenaScene } from "../../battle/scene.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../toon/palette.js";
import { blob, horn, mergeStill, sweep, tube } from "../form.js";
import { lengthwise, newLegHold, rampMaterial, type LegHold } from "../shape.js";
import { fadesWhole } from "../../battle/lens.js";
import type { Muzzle } from "../snoutRoom.js";

/** The head's pivot and the nose disc's front, in the model (see snoutRoom.ts); the nose disc is the widest part ahead. */
export const BOAR_MUZZLE: Muzzle = { pivotY: 1.05, pivotZ: 0.8, tipY: 0.9, tipZ: 1.825, halfWidthM: 0.17 };

export interface BoarModel {
  /** Under the body's node; rotated to the boar's facing. */
  root: TransformNode;
  /** Child of root: lean, tremble, fall over. */
  model: TransformNode;
  trunk: Mesh;
  head: TransformNode;
  ears: TransformNode[];
  tail: TransformNode;
  /** Hip pivots: front-left, front-right, back-left, back-right. */
  legs: [TransformNode, TransformNode, TransformNode, TransformNode];
  stars: TransformNode;
  materials: StandardMaterial[];
  /** Each material's own emissive color (same order), to return to after the hit flash. */
  baseEmissive: Color3[];
  eyes: StandardMaterial;
  gait: number;
  pace: number;
  legHolds: LegHold[];
  visualYaw: number;
  clock: number;
  /** How far the model stands back from someone right in front (snoutRoom.ts), m. */
  room: number;
}

export function disposeBoar(v: BoarModel): void {
  v.root.dispose(); // and everything under it
  for (const m of v.materials) m.dispose();
}

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** The colours a boar's body is drawn in: another kind on the same body brings its own. */
export interface BoarCoat { hide: FighterRampName; bristle: FighterRampName; belly: FighterRampName; snout: FighterRampName; tusk: FighterRampName }
const WILD: BoarCoat = { hide: "boarHide", bristle: "boarBristle", belly: "boarBelly", snout: "boarSnout", tusk: "boarTusk" };

export function buildBoar(
  ctx: ArenaScene, e: Entity, parent: TransformNode, def: EnemyDef, yaw: number, coat: BoarCoat = WILD,
): BoarModel {
  const { scene, sky } = ctx;
  const materials: StandardMaterial[] = [];
  const mat = (name: string, ramp: FighterRampName): StandardMaterial => {
    const m = rampMaterial(scene, name, FIGHTER_RAMPS[ramp]);
    materials.push(m);
    return m;
  };
  const hide = mat("boar-hide", coat.hide);
  const dark = mat("boar-dark", coat.bristle);
  const snoutM = mat("boar-snout", coat.snout);
  const bellyM = mat("boar-belly", coat.belly);
  const ivory = mat("boar-tusk", coat.tusk);
  const hoofM = mat("boar-hoof", "horn");
  const eyes = mat("boar-eyes", "pupil");
  const shine = mat("boar-glow", "bone");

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

  const root = new TransformNode(`boar-root-${e}`, scene);
  root.parent = parent;
  root.position.y = -def.radius; // feet on the ground
  const model = node(`boar-model-${e}`, root, 0, 0, 0);

  // A barrel that swells to a hump over the shoulders and runs down into the neck.
  const trunk = part(lengthwise(scene, "b-body", [
    { z: -1.04, w: 0.0, h: 0.0, dy: -0.02 }, { z: -1.0, w: 0.2, h: 0.2, dy: -0.02 }, { z: -0.9, w: 0.38, h: 0.36, dy: -0.03 },
    { z: -0.62, w: 0.5, h: 0.44, dy: -0.02 }, { z: -0.25, w: 0.56, h: 0.48, dy: 0.01 }, { z: 0.12, w: 0.58, h: 0.53, dy: 0.06 },
    { z: 0.42, w: 0.55, h: 0.56, dy: 0.1 }, { z: 0.68, w: 0.46, h: 0.48, dy: 0.08 }, { z: 0.86, w: 0.34, h: 0.36, dy: 0.04 },
    { z: 0.96, w: 0.22, h: 0.24, dy: 0.02 },
  ], 2), model, hide);
  trunk.position.y = 0.95;
  const belly = part(lengthwise(scene, "b-belly", [
    { z: -0.7, w: 0.0, h: 0.0 }, { z: -0.62, w: 0.24, h: 0.1 }, { z: -0.1, w: 0.38, h: 0.15 }, { z: 0.45, w: 0.34, h: 0.14 },
    { z: 0.62, w: 0.0, h: 0.0 },
  ], 2), trunk, bellyM);
  belly.position.y = -0.36;
  // The crest: clumps of bristle along the spine, tallest over the hump, swept back.
  for (let i = 0; i < 10; i++) {
    const z = 0.72 - i * 0.15, lift = Math.sin((Math.PI * (i + 1.5)) / 11);
    const y = 0.36 + 0.2 * Math.sin((Math.PI * (i + 3)) / 13), h = 0.1 + 0.16 * lift;
    for (const s of i % 2 ? [-1, 1] : [0]) {
      part(horn(scene, "b-bristle", [v(s * 0.05, y - 0.04, z), v(s * 0.07, y + h * 0.6, z - 0.07),
        v(s * 0.08, y + h, z - 0.18)], 0.075, { flat: 0.45, side: v(0, 0, 1) }), trunk, dark);
    }
  }
  const tail = node("b-tail", model, 0, 1.02, -1.0);
  part(horn(scene, "b-tail", [v(0, 0.02, 0.02), v(0, -0.12, -0.08), v(0.03, -0.24, -0.07), v(0.02, -0.3, -0.12)],
    0.035), tail, hide);
  part(blob(scene, "b-tuft", v(0.02, -0.33, -0.13), v(0.055, 0.075, 0.05), 10), tail, dark);

  // Head pivots at the neck so it can be raised / lowered for the attack tells: a wedge down to the snout.
  const head = fadesWhole(node("b-head", model, 0, 1.05, 0.8));
  part(lengthwise(scene, "b-skull", [
    { z: -0.16, w: 0.27, h: 0.3, dy: 0.03 }, { z: 0.02, w: 0.33, h: 0.35, dy: 0.03 }, { z: 0.22, w: 0.31, h: 0.3, dy: -0.02 },
    { z: 0.42, w: 0.25, h: 0.24, dy: -0.08 }, { z: 0.6, w: 0.21, h: 0.19, dy: -0.12 }, { z: 0.7, w: 0.19, h: 0.17, dy: -0.14 },
  ], 2.1), head, hide);
  // The snout grows out of the skull and flares a little to the nose disc, its front domed, not a flat cap.
  part(lengthwise(scene, "b-snout", [
    { z: 0.5, w: 0.17, h: 0.15, dy: -0.12 }, { z: 0.66, w: 0.16, h: 0.145, dy: -0.145 }, { z: 0.84, w: 0.155, h: 0.14, dy: -0.15 },
    { z: 0.95, w: 0.168, h: 0.158, dy: -0.15 }, { z: 0.99, w: 0.17, h: 0.16, dy: -0.15 }, { z: 1.008, w: 0.145, h: 0.135, dy: -0.15 },
    { z: 1.02, w: 0.09, h: 0.085, dy: -0.15 }, { z: 1.025, w: 0, h: 0, dy: -0.15 },
  ], 2.2), head, snoutM);
  // A heavy brow over small dark eyes with a glint, and the cheeks' bristle.
  const ears: TransformNode[] = [];
  for (const s of [-1, 1]) {
    part(blob(scene, "b-nostril", v(s * 0.05, -0.15, 1.012), v(0.024, 0.034, 0.014), 10), head, eyes);
    part(horn(scene, "b-tusk", [v(s * 0.15, -0.21, 0.8), v(s * 0.23, -0.17, 0.88), v(s * 0.29, -0.05, 0.9),
      v(s * 0.29, 0.07, 0.83)], 0.045), head, ivory);
    const ear = node("b-ear", head, s * 0.2, 0.28, 0.1);
    part(sweep(scene, "b-ear", [
      { at: v(0, -0.02, 0.02), r: 0.085, wide: 1.1, flat: 0.32 }, { at: v(s * 0.06, 0.12, -0.04), r: 0.07, wide: 1.1, flat: 0.3 },
      { at: v(s * 0.12, 0.25, -0.1), r: 0 },
    ], { smooth: 4, sides: 10, side: v(1, 0, 0.3) }), ear, dark);
    ears.push(ear);
    part(sweep(scene, "b-brow", [
      { at: v(s * 0.13, 0.16, 0.56), r: 0 }, { at: v(s * 0.17, 0.155, 0.52), r: 0.04, wide: 1.6, flat: 0.6 },
      { at: v(s * 0.26, 0.14, 0.44), r: 0.035, wide: 1.4, flat: 0.6 }, { at: v(s * 0.29, 0.11, 0.38), r: 0 },
    ], { smooth: 3, sides: 10 }), head, dark);
    part(blob(scene, "b-eye", v(s * 0.235, 0.08, 0.5), v(0.042, 0.045, 0.04), 12), head, eyes);
    part(blob(scene, "b-glint", v(s * 0.255, 0.1, 0.52), v(0.012, 0.012, 0.01), 8), head, shine);
    part(horn(scene, "b-cheek", [v(s * 0.27, -0.05, 0.25), v(s * 0.36, -0.1, 0.16), v(s * 0.38, -0.13, 0.05)], 0.06,
      { flat: 0.5 }), head, dark);
  }

  // Legs: a thick upper leg into the body, a knee, a thin shank and a cloven hoof.
  const hip = (x: number, z: number, front: boolean): TransformNode => {
    const pivot = node("b-hip", model, x, 0.75, z);
    const knee = v(0, -0.36, front ? 0.02 : -0.05), ankle = v(0, -0.62, 0.02);
    part(tube(scene, "b-thigh", v(0, 0.14, 0), knee, front ? 0.17 : 0.2, 0.085, { belly: 0.12, bellyAt: 0.3 }), pivot,
      hide);
    part(tube(scene, "b-shin", knee, ankle, 0.08, 0.06, { belly: 0.05 }), pivot, dark);
    for (const s of [-1, 1]) {
      part(sweep(scene, "b-hoof", [
        { at: v(s * 0.03, -0.61, 0.0), r: 0.045, flat: 1 }, { at: v(s * 0.035, -0.67, 0.035), r: 0.05, flat: 0.9 },
        { at: v(s * 0.035, -0.705, 0.075), r: 0.035, flat: 0.6 }, { at: v(s * 0.03, -0.71, 0.1), r: 0 },
      ], { smooth: 3, sides: 10, domes: [true, false] }), pivot, hoofM);
    }
    return pivot;
  };
  const legs: BoarModel["legs"] = [hip(-0.32, 0.55, true), hip(0.32, 0.55, true), hip(-0.32, -0.6, false),
    hip(0.32, -0.6, false)];

  // Dizzy stars, shown while stunned.
  const stars = new TransformNode("b-stars", scene);
  stars.parent = model;
  stars.position.set(0, 2.05, 0.7);
  const starMat = mat("boar-star", "eye");
  starMat.emissiveColor = new Color3(1.2, 1.0, 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = MeshBuilder.CreatePolyhedron("b-star", { type: 0, size: 0.09 }, scene);
    star.parent = stars;
    star.material = starMat;
    star.position.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
  }
  stars.setEnabled(false);

  for (const p of mergeStill(parts, new Set([trunk]))) sky.castShadows(p);

  root.rotation.y = yaw;
  const baseEmissive = materials.map((m) => m.emissiveColor.clone());
  return {
    root, model, trunk, head, ears, tail, legs, stars, materials, baseEmissive, eyes, gait: 0,
    visualYaw: yaw, clock: 0, pace: 0, room: 0, legHolds: legs.map(newLegHold),
  };
}
