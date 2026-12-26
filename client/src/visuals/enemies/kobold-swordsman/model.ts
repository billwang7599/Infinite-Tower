import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { EnemyDef, Entity, Vec3 } from "@infinite-tower/shared";
import { buildArm, type Arm, type BodyPart } from "../../battle/arm.js";
import { buildBlade } from "../../battle/blade.js";
import { loft, ROUNDNESS, sectionAt, type Section } from "../../battle/person/loft.js";
import type { ArenaScene } from "../../battle/scene.js";
import { FIGHTER_RAMPS, type FighterRampName } from "../../toon/palette.js";
import { enemyMaterial, rampMaterial } from "../shape.js";
import { blob, horn, mergeStill, sweep, tube } from "../form.js";
import type { WeaponLook } from "../../battle/weapons.js";
import { fadesWhole, fadesWith } from "../../battle/lens.js";
import { buildCuirass } from "./cuirass.js";
import { strapKnots, type Body } from "./strap.js";

/** `bulk` widens the body, not its height or arms (they're the fight's reach). Colours are ramps (toon/palette.ts). */
export interface KoboldBuild { bulk: number; scales: FighterRampName; cloth: FighterRampName; plated: boolean }

export const SWORDSMAN_BUILD: KoboldBuild = { bulk: 1, scales: "koboldScales", cloth: "koboldRed", plated: false };

export interface KoboldModel {
  /** Under the body's node; turned to the kobold's facing. */
  root: TransformNode;
  /** Child of root: lean, wobble, fall over. */
  model: TransformNode;
  hips: TransformNode;
  chest: TransformNode;
  torso: Mesh;
  head: TransformNode;
  tail: TransformNode;
  /** The sword is in swordArm's hand, along its +y. */
  swordArm: Arm;
  offArm: Arm;
  /** Hip pivots: left, right. */
  legs: [TransformNode, TransformNode];
  stars: TransformNode;
  materials: StandardMaterial[];
  /** Each material's own emissive color (same order), to return to after the hit flash. */
  baseEmissive: Color3[];
  gait: number;
  pace: number;
  visualYaw: number;
}

/** A two-handed grip's off hand, this far (m) down the grip from the sword hand. */
export const OFF_GRIP_M = 0.12;

export function disposeKobold(v: KoboldModel): void {
  v.root.dispose();
  for (const m of v.materials) m.dispose();
}

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

// The body the arms keep clear of (arm.ts); the drawn torso below follows it, rounder. Leaning into the fight: each
// section sits further ahead the higher it is.
export const torsoSections = (b: number): Section[] => [
  { y: -0.06, x: 0.16 * b, z: 0.13 * b, dz: 0 }, { y: 0.1, x: 0.18 * b, z: 0.15 * b, dz: 0.02 },
  { y: 0.3, x: 0.23 * b, z: 0.19 * b, dz: 0.06 }, { y: 0.46, x: 0.24 * b, z: 0.17 * b, dz: 0.09 },
  { y: 0.56, x: 0.15 * b, z: 0.11 * b, dz: 0.11 },
];
export const bellySections = (b: number): Section[] => [
  { y: -0.02, x: 0.11 * b, z: 0.08 * b, dz: 0.06 }, { y: 0.2, x: 0.15 * b, z: 0.1 * b, dz: 0.1 * b },
  { y: 0.4, x: 0.14 * b, z: 0.08 * b, dz: 0.15 * b },
];
/** The drawn torso: a lizard's barrel chest over a narrow waist, sloping into the neck, within the body above. */
export const drawnTorso = (b: number): Section[] => [
  { y: -0.1, x: 0.15 * b, z: 0.125 * b, dz: 0 }, { y: 0.02, x: 0.16 * b, z: 0.13 * b, dz: 0.01 },
  { y: 0.14, x: 0.18 * b, z: 0.145 * b, dz: 0.025 }, { y: 0.26, x: 0.21 * b, z: 0.165 * b, dz: 0.05 },
  { y: 0.36, x: 0.225 * b, z: 0.165 * b, dz: 0.07 }, { y: 0.44, x: 0.215 * b, z: 0.15 * b, dz: 0.085 },
  { y: 0.5, x: 0.18 * b, z: 0.13 * b, dz: 0.095 }, { y: 0.55, x: 0.13 * b, z: 0.11 * b, dz: 0.105 },
  { y: 0.585, x: 0.095 * b, z: 0.09 * b, dz: 0.115 },
];
/** Its pale front: plates from the throat to the belt, laid on the torso. */
export const drawnBelly = (b: number): Section[] => [
  { y: -0.06, x: 0.1 * b, z: 0.07 * b, dz: 0.075 * b }, { y: 0.08, x: 0.125 * b, z: 0.085 * b, dz: 0.09 * b },
  { y: 0.22, x: 0.145 * b, z: 0.09 * b, dz: 0.125 * b }, { y: 0.36, x: 0.14 * b, z: 0.08 * b, dz: 0.165 * b },
  { y: 0.46, x: 0.105 * b, z: 0.06 * b, dz: 0.18 * b }, { y: 0.53, x: 0.06 * b, z: 0.035 * b, dz: 0.185 * b },
];
/** The share of the upper arm, from the shoulder, sunk in the torso as its joint. */
const SHOULDER_JOINT_SHARE = 0.3;
export const SMOOTH = 2;
/** What the baldric lies on: the drawn torso, its pale front and the off shoulder's ball. */
export const strapBodies = (b: number): Body[] => [
  { sections: drawnTorso(b), roundness: SMOOTH }, { sections: drawnBelly(b), roundness: SMOOTH },
  { at: v(-0.235 * b, 0.47, 0.095), half: v(0.085 * b, 0.08, 0.085 * b) },
];

export function buildKobold(
  ctx: ArenaScene, e: Entity, parent: TransformNode, def: EnemyDef, yaw: number, weapon: WeaponLook | null,
  armReachM: number, build: KoboldBuild,
): KoboldModel {
  const { scene, sky } = ctx;
  const materials: StandardMaterial[] = [];
  const mat = (name: string, ramp: FighterRampName): StandardMaterial => {
    const m = rampMaterial(scene, name, FIGHTER_RAMPS[ramp]);
    materials.push(m);
    return m;
  };
  const scales = mat("kobold-scales", build.scales), ridge = mat("kobold-ridge", "koboldRidge");
  const belly = mat("kobold-belly", "koboldBelly"), bone = mat("kobold-bone", "bone");
  const cloth = mat("kobold-cloth", build.cloth), leather = mat("kobold-leather", "leather");
  const iron = mat("kobold-iron", "iron"), brass = mat("kobold-brass", "brass");
  const claw = mat("kobold-claw", "horn"), mouth = mat("kobold-mouth", "mouth");
  const eyes = mat("kobold-eyes", "eye"), slit = mat("kobold-slit", "pupil");
  eyes.emissiveColor = new Color3(0.75, 0.55, 0.15);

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
  const ball = (name: string, under: TransformNode, material: StandardMaterial, at: Vec3, half: Vec3): Mesh =>
    part(blob(scene, name, at, half), under, material);
  const spikes = (under: TransformNode, material: StandardMaterial, points: Vec3[][], r: number) =>
    points.forEach((p) => part(horn(scene, "k-spike", p, r), under, material));

  const b = build.bulk;
  const root = new TransformNode(`kobold-root-${e}`, scene);
  root.parent = parent;
  root.position.y = -def.radius;
  const model = node(`kobold-model-${e}`, root, 0, 0, 0);
  const hips = node("k-hips", model, 0, 0.62, 0);
  const chest = node("k-chest", model, 0, 0.66, 0);

  // Torso, its pale front, and shoulders that round into the arms.
  const torso = part(loft(scene, "k-torso", drawnTorso(b), SMOOTH), chest, scales);
  part(loft(scene, "k-belly", drawnBelly(b), SMOOTH), chest, belly);
  for (const s of [-1, 1]) ball("k-shoulder", chest, scales, v(s * 0.235 * b, 0.47, 0.095), v(0.085 * b, 0.08, 0.085 * b));
  // A baldric from the sword hip over the off shoulder, lying on the chest; a plate would bury all but a stub of it.
  if (!build.plated) {
    part(sweep(scene, "k-strap", strapKnots(strapBodies(b), b), { smooth: 4, sides: 10, side: v(0.6, 0.8, 0) }),
      chest, leather);
  } else {
    // A cuirass that wraps the chest close, with a rim, a ridge and lames (cuirass.ts), over the pale front.
    const front = drawnBelly(b), top = front.at(-1)!.y;
    const bellyFront = (y: number) => {
      if (y < front[0]!.y || y > top) return 0;
      const s = sectionAt(front, y);
      return (s.dz ?? 0) + s.z;
    };
    const { plate, rim, ridge, lames } = buildCuirass(scene, drawnTorso(b), bellyFront);
    for (const m of [plate, rim, ridge, ...lames]) part(m, chest, iron);
  }
  // Shoulder plates of two lames, curved over the shoulder and tipped out.
  for (const s of build.plated ? [-1, 1] : [1]) {
    const pad = node("k-pauldron", chest, s * 0.255 * b, 0.535, 0.095);
    pad.rotation.z = -s * 0.35;
    ball("k-pauldron", pad, iron, v(0, 0, 0), v(0.115 * b, 0.05, 0.11 * b));
    ball("k-pauldron-lame", pad, iron, v(s * 0.03, -0.05, 0), v(0.1 * b, 0.04, 0.1 * b));
    ball("k-pauldron-strap", pad, leather, v(-s * 0.02, -0.01, 0), v(0.07 * b, 0.045, 0.118 * b));
  }
  const neck = part(tube(scene, "k-neck", v(0, 0.44, 0.08), v(0, 0.66, 0.25), 0.088 * b, 0.07, { belly: 0.05 }),
    chest, scales);
  spikes(chest, ridge, [[0.56, -0.0], [0.44, -0.11], [0.3, -0.155], [0.16, -0.16]].map(([y, z]) =>
    [v(0, y!, z!), v(0, y! + 0.06, z! - 0.05), v(0, y! + 0.075, z! - 0.1)]), 0.03);

  // The head: a lizard's skull and snout, big amber eyes under a heavy brow, horns swept back.
  const head = fadesWhole(node("k-head", chest, 0, 0.68, 0.26), { tapered: true });
  fadesWith(neck, head);
  part(sweep(scene, "k-skull", [
    { at: v(0, 0.015, -0.19), r: 0.0 }, { at: v(0, 0.015, -0.17), r: 0.07, wide: 1.3 },
    { at: v(0, 0.02, -0.1), r: 0.125, wide: 1.12 }, { at: v(0, 0.02, 0.0), r: 0.14, wide: 1.06, flat: 0.98 },
    { at: v(0, 0.005, 0.11), r: 0.12, wide: 1.1, flat: 0.86 }, { at: v(0, -0.02, 0.22), r: 0.09, wide: 1.1, flat: 0.78 },
    { at: v(0, -0.035, 0.33), r: 0.07, wide: 1.08, flat: 0.72 }, { at: v(0, -0.045, 0.4), r: 0.052, wide: 1.1, flat: 0.75 },
    { at: v(0, -0.05, 0.435), r: 0.028, wide: 1.2 }, { at: v(0, -0.05, 0.45), r: 0 },
  ], { smooth: 3, sides: 18, side: v(1, 0, 0) }), head, scales);
  // The jaw, pale underneath, a dark line of mouth between.
  part(sweep(scene, "k-jaw", [
    { at: v(0, -0.075, -0.02), r: 0.0 }, { at: v(0, -0.08, 0.0), r: 0.05, wide: 1.8, flat: 0.6 },
    { at: v(0, -0.085, 0.15), r: 0.05, wide: 1.6, flat: 0.55 }, { at: v(0, -0.08, 0.3), r: 0.04, wide: 1.4, flat: 0.55 },
    { at: v(0, -0.075, 0.39), r: 0.025, wide: 1.4, flat: 0.6 }, { at: v(0, -0.073, 0.415), r: 0 },
  ], { smooth: 3, sides: 14 }), head, belly);
  part(sweep(scene, "k-mouth", [
    { at: v(0, -0.06, 0.04), r: 0.0 }, { at: v(0, -0.062, 0.08), r: 0.012, wide: 7, flat: 0.5 },
    { at: v(0, -0.064, 0.25), r: 0.012, wide: 6, flat: 0.5 }, { at: v(0, -0.062, 0.38), r: 0.01, wide: 4, flat: 0.5 },
    { at: v(0, -0.06, 0.405), r: 0 },
  ], { smooth: 3, sides: 10 }), head, mouth);
  for (const s of [-1, 1]) {
    for (const z of [0.28, 0.35]) part(horn(scene, "k-tooth", [v(s * 0.045, -0.06, z), v(s * 0.045, -0.095, z + 0.005)], 0.011),
      head, bone);
    ball("k-nostril", head, slit, v(s * 0.024, -0.008, 0.425), v(0.006, 0.004, 0.006));
    // The eye: an almond of amber in a socket, its slit upright, set to look ahead and out.
    const socket = node("k-socket", head, s * 0.092, 0.05, 0.115);
    socket.rotation.y = s * 0.32;
    ball("k-lid", socket, ridge, v(0, 0, -0.008), v(0.05, 0.043, 0.03));
    ball("k-eye", socket, eyes, v(0, 0, 0.006), v(0.045, 0.036, 0.028));
    ball("k-slit", socket, slit, v(0, 0, 0.03), v(0.009, 0.03, 0.006));
    // A heavy brow over it, and a horn swept back from the skull's top.
    part(sweep(scene, "k-brow", [
      { at: v(s * 0.035, 0.09, 0.15), r: 0 }, { at: v(s * 0.05, 0.088, 0.14), r: 0.02, wide: 1.4, flat: 0.8 },
      { at: v(s * 0.1, 0.09, 0.11), r: 0.026, wide: 1.4, flat: 0.75 }, { at: v(s * 0.135, 0.08, 0.06), r: 0.02, flat: 0.8 },
      { at: v(s * 0.145, 0.07, 0.03), r: 0 },
    ], { smooth: 3, sides: 10 }), head, ridge);
    part(horn(scene, "k-horn", [v(s * 0.085, 0.08, -0.06), v(s * 0.13, 0.13, -0.16), v(s * 0.15, 0.15, -0.28),
      v(s * 0.135, 0.12, -0.37)], 0.04), head, bone);
    part(horn(scene, "k-cheek", [v(s * 0.13, -0.03, -0.04), v(s * 0.17, -0.02, -0.11), v(s * 0.18, 0.0, -0.17)], 0.025),
      head, ridge);
  }
  spikes(head, ridge, [[0.12, 0.05], [0.13, -0.06], [0.11, -0.15]].map(([y, z]) =>
    [v(0, y!, z!), v(0, y! + 0.05, z! - 0.04), v(0, y! + 0.06, z! - 0.09)]), 0.025);

  // Hips, a belt with its buckle, and a loincloth before and behind.
  ball("k-pelvis", hips, scales, v(0, -0.02, 0), v(0.165 * b, 0.1, 0.13 * b));
  part(loft(scene, "k-belt", [
    { y: -0.04, x: 0.19 * b, z: 0.155 * b }, { y: -0.032, x: 0.2 * b, z: 0.165 * b }, { y: 0.032, x: 0.2 * b, z: 0.165 * b },
    { y: 0.04, x: 0.19 * b, z: 0.155 * b },
  ], SMOOTH), hips, leather);
  ball("k-buckle", hips, brass, v(0, 0, 0.165 * b), v(0.04, 0.034, 0.014));
  for (const [z, tilt] of [[1, 0.12], [-1, -0.12]] as const) {
    const flap = node("k-flap", hips, 0, -0.02, z * 0.15 * b);
    flap.rotation.x = tilt;
    part(loft(scene, "k-loincloth", [
      { y: -0.32, x: 0.115 * b, z: 0.016, dz: z * 0.03 }, { y: -0.2, x: 0.1 * b, z: 0.016, dz: z * 0.015 },
      { y: -0.07, x: 0.095 * b, z: 0.016, dz: z * 0.005 }, { y: 0.0, x: 0.1 * b, z: 0.016 },
    ], SMOOTH), flap, cloth);
  }

  const tail = node("k-tail", hips, 0, -0.02, -0.15 * b);
  part(sweep(scene, "k-tail", [
    { at: v(0, 0.02, 0.06), r: 0.085 * b }, { at: v(0, -0.04, -0.12), r: 0.075 * b }, { at: v(0, -0.15, -0.34), r: 0.055 },
    { at: v(0, -0.32, -0.55), r: 0.035 }, { at: v(0, -0.48, -0.72), r: 0.017 }, { at: v(0, -0.55, -0.82), r: 0 },
  ], { smooth: 4, sides: 14 }), tail, scales);
  spikes(tail, ridge, [[-0.01, -0.06], [-0.09, -0.25], [-0.22, -0.45]].map(([y, z], i) =>
    [v(0, y! + 0.06 - i * 0.012, z!), v(0, y! + 0.11 - i * 0.02, z! - 0.05), v(0, y! + 0.12 - i * 0.02, z! - 0.1)]),
  0.026);

  // Digitigrade legs: a thick thigh forward to the knee, the shin back to a raised heel, the long foot, three claws.
  const hip = (x: number): TransformNode => {
    const pivot = node("k-hip", hips, x, 0, 0);
    const knee = v(0, -0.24, 0.14), heel = v(0, -0.47, -0.07), toe = v(0, -0.585, 0.12);
    part(tube(scene, "k-thigh", v(0, 0.02, -0.01), knee, 0.09 * b, 0.058 * b, { belly: 0.18, bellyAt: 0.35 }), pivot,
      scales);
    part(tube(scene, "k-shin", knee, heel, 0.052 * b, 0.036, { belly: 0.12, bellyAt: 0.3 }), pivot, scales);
    part(tube(scene, "k-foot", heel, toe, 0.036, 0.04, { flat: 0.75 }), pivot, ridge);
    for (const cx of [-0.03, 0, 0.03]) {
      part(horn(scene, "k-toe", [v(cx * 0.8, -0.59, 0.11), v(cx, -0.595, 0.16), v(cx * 1.1, -0.61, 0.19)], 0.016),
        pivot, scales);
      part(horn(scene, "k-claw", [v(cx * 1.1, -0.605, 0.185), v(cx * 1.15, -0.615, 0.21), v(cx * 1.15, -0.63, 0.22)],
        0.009), pivot, claw);
    }
    part(horn(scene, "k-spur", [v(0, -0.47, -0.08), v(0, -0.5, -0.12), v(0, -0.54, -0.13)], 0.014), pivot, claw);
    return pivot;
  };
  const legs: KoboldModel["legs"] = [hip(-0.13 * b), hip(0.13 * b)];

  const body: BodyPart[] = [torsoSections(b), bellySections(b)].map((sections) => ({
    node: chest, sections, roundness: ROUNDNESS,
  }));
  const arm = (side: 1 | -1): Arm => buildArm(scene, part, model, chest, {
    side, shoulder: { x: side * 0.26 * b, y: 0.48, z: 0.1 }, reachM: armReachM, thicknessM: 0.1 * b, drawnThicknessM: 0.125 * b,
    upper: scales, fore: scales, fist: scales, body: { parts: body, jointShare: SHOULDER_JOINT_SHARE },
  });
  const swordArm = arm(1), offArm = arm(-1), blade: Mesh[] = [];
  if (weapon) {
    const steel = enemyMaterial(scene, "kobold-steel", weapon.blade.color);
    materials.push(steel);
    blade.push(...buildBlade(scene, swordArm.hand, weapon, { grip: leather, guard: brass, steel }));
  }

  const stars = node("k-stars", model, 0, 1.72, 0);
  const starMat = mat("kobold-star", "eye");
  starMat.emissiveColor = new Color3(1.2, 1.0, 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = MeshBuilder.CreatePolyhedron("k-star", { type: 0, size: 0.07 }, scene);
    star.parent = stars;
    star.material = starMat;
    star.position.set(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
  }
  stars.setEnabled(false);

  // The arms' pieces move each frame; the torso breathes; the neck fades with the head (lens.ts).
  const moving = new Set<Mesh>([torso, neck, swordArm.upper, swordArm.fore, swordArm.elbow, offArm.upper, offArm.fore,
    offArm.elbow]);
  for (const p of [...mergeStill(parts, moving), ...blade]) sky.castShadows(p);

  root.rotation.y = yaw;
  const baseEmissive = materials.map((m) => m.emissiveColor.clone());
  return {
    root, model, hips, chest, torso, head, tail, swordArm, offArm, legs, stars, materials, baseEmissive,
    gait: 0, pace: 0, visualYaw: yaw,
  };
}
