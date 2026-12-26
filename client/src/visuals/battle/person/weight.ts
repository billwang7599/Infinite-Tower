import {
  clamp, FIXED_DT, smoothstep, type Look, type SwingData, type Vec2, type Vec3, type Way,
} from "@infinite-tower/shared";
import { swingKnots } from "../clips/clip.js";
import { turned, unturned } from "./frame.js";
import { legAngles } from "./motion.js";
import type { PosedJoint } from "./pose.js";
import { restAt, restInModel } from "./skeleton.js";
import {
  BLOCK, DAZED, DODGE, READY_WEIGHT, SHIELD_BLOCK, STRUCK, SWING_WEIGHTS, weightOf, type Foot, type Weight,
} from "./weightKeys.js";

/**
 * Where a fighter's weight is: the pelvis over (or driven past) two feet planted on the ground, the back's bend and
 * turn, and the free arm. It's laid over the pose the fight reads (pose.ts), and only ever moves the body behind the
 * hands: whatever is held stays where that pose has it in the world, so no blade, reach or tell moves with it.
 */

/** The stepping foot's rise (m) midway between the drive and the hit. */
const STEP_LIFT_M = 0.05;
const FRONT_LIFT = 19;
/** How far the body leads the hand into the strike: it uncoils from the feet up, the arm last. */
const LEAD = 0.8;

/**
 * Between the keys by a monotone cubic (as clip.ts's phases): it settles into each turning point and never swings past
 * one, and drives straight through the rest.
 */
export function between(knots: readonly number[], keys: readonly (readonly number[])[], t: number): number[] {
  const n = knots.length - 1;
  if (t <= knots[0]!) return [...keys[0]!];
  if (t >= knots[n]!) return [...keys[n]!];
  let k = 0;
  while (t >= knots[k + 1]!) k++;
  const h = (i: number) => knots[i + 1]! - knots[i]!, span = h(k), u = (t - knots[k]!) / span, u2 = u * u, u3 = u2 * u;
  return keys[0]!.map((_, c) => {
    const d = (i: number) => (keys[i + 1]![c]! - keys[i]![c]!) / h(i);
    const slope = (i: number): number => {
      if (i === 0 || i === n) return 0;
      const a = d(i - 1), b = d(i);
      return a * b <= 0 ? 0 : (3 * (h(i - 1) + h(i))) / ((2 * h(i) + h(i - 1)) / a + (h(i) + 2 * h(i - 1)) / b);
    };
    return (2 * u3 - 3 * u2 + 1) * keys[k]![c]! + (u3 - 2 * u2 + u) * span * slope(k)
      + (3 * u2 - 2 * u3) * keys[k + 1]![c]! + (u3 - u2) * span * slope(k + 1);
  });
}

/** `step` (fractional) into the swing, its way as its swinger's right hand would cut it. */
export function swingWeight(swing: SwingData, step: number, way: Way): Weight {
  const knots = swingKnots(swing), t = step * FIXED_DT, drive = knots[1]!, live = knots[2]!;
  const u = clamp((t - drive) / (live - drive), 0, 1);
  const now = between(knots, SWING_WEIGHTS[way], t + LEAD * u * (1 - u) * (live - drive));
  if (t > drive && t < live) now[FRONT_LIFT]! += STEP_LIFT_M * Math.sin(Math.PI * (t - drive) / (live - drive));
  return weightOf(now);
}
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const mixVec = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) });
const mixFoot = (a: Foot, b: Foot, k: number): Foot =>
  ({ at: mixVec(a.at, b.at, k), turn: lerp(a.turn, b.turn, k), heel: lerp(a.heel, b.heel, k) });
export const mixWeight = (a: Weight, b: Weight, k: number): Weight => ({
  pelvis: mixVec(a.pelvis, b.pelvis, k), hips: mixVec(a.hips, b.hips, k), spine: mixVec(a.spine, b.spine, k),
  chest: mixVec(a.chest, b.chest, k), free: mixVec(a.free, b.free, k),
  front: mixFoot(a.front, b.front, k), back: mixFoot(a.back, b.back, k), armM: lerp(a.armM, b.armM, k),
});

export const blockWeight = (shield: boolean, t: number, inTime: number): Weight =>
  mixWeight(READY_WEIGHT, shield ? SHIELD_BLOCK : BLOCK, inTime > 0 ? smoothstep(0, inTime, t) : 1);

export const staggerWeight = (share: number): Weight =>
  mixWeight(READY_WEIGHT, STRUCK, smoothstep(0, 0.16, share) * (1 - smoothstep(0.45, 1, share)));
export const dazedWeight = (t: number): Weight => mixWeight(READY_WEIGHT, DAZED, smoothstep(0, 0.2, t));

/**
 * A dodge `share` through it, going `way` (a unit vector in the model's frame): a long low step, the leading foot
 * thrown out that way and the other trailing on its toes, both skimming the ground as the body flies.
 */
export function dodgeWeight(share: number, way: Vec2, side: 1 | -1): Weight {
  const out = smoothstep(0, 0.22, share) * (1 - smoothstep(0.55, 1, share)), w = { x: way.x * side, z: way.z };
  const skim = DODGE.skimM * Math.sin(Math.PI * clamp(share / 0.7, 0, 1));
  const r = READY_WEIGHT;
  // Going to one side that side's foot leads; else, the front one ahead and the back one going back.
  const leads = Math.abs(w.x) > 0.6 ? (w.x < 0 ? "front" : "back") : w.z >= 0 ? "front" : "back";
  const foot = (name: "front" | "back"): Foot => {
    const lead = name === leads, m = lead ? DODGE.reachM : -DODGE.trailM, across = name === "front" ? -DODGE.wideM : DODGE.wideM;
    return mixFoot(r[name], { at: { x: w.x * m + across, y: skim * (lead ? 0.6 : 1), z: w.z * m + DODGE.aheadM * Math.max(0, w.z) },
      turn: r[name].turn * 0.6, heel: lead ? 0 : DODGE.heelRad }, out);
  };
  const aside = w.x * w.x;
  const go: Weight = { ...r, pelvis: { x: -DODGE.asideM * aside, y: lerp(DODGE.sinkM, DODGE.asideSinkM, aside), z: -DODGE.asideBackM * aside },
    hips: { x: 0.05, y: 0.1 + 0.25 * w.x, z: 0 },
    spine: { x: DODGE.bendRad * (1 - 0.3 * w.z), y: 0, z: -0.12 * w.x },
    chest: { x: DODGE.bendRad * (1 - 0.3 * w.z), y: 0.1 * w.x, z: -0.12 * w.x },
    free: { x: -0.42, y: -0.24 + 0.06 * Math.max(0, -w.x), z: -0.22 * Math.max(0, w.z) + 0.1 * Math.max(0, -w.z) + 0.05 + 0.1 * Math.abs(w.x) } };
  return { ...mixWeight(r, go, out), front: foot("front"), back: foot("back") };
}

const mirrorVec = (v: Vec3): Vec3 => ({ x: v.x, y: -v.y, z: -v.z });
const across = (v: Vec3, side: 1 | -1): Vec3 => side === 1 ? v : { x: -v.x, y: v.y, z: v.z };
const turnedFor = (v: Vec3, side: 1 | -1): Vec3 => side === 1 ? v : mirrorVec(v);

const THIGH_M = -restAt("shin.R", "medium").y, SHIN_M = -restAt("foot.R", "medium").y;
const HIP_Y = restAt("hips", "medium").y, ANKLE_Y = restInModel("foot.R", "medium").y;
const SHOULDER_Y = restInModel("upper_arm.R", "medium").y;
/** The longest a planted leg stretches, a share of its length: a knee never locks. */
const LONGEST = 0.985;
/** From the ankle to the ball of the foot, that it turns on as the heel comes up (m). */
const BALL_M = 0.11;
/** Of a foot's turn out, the share its knee takes with it. */
const KNEE_TURN = 0.6;
/** Of what the back is bent and turned, the share the neck undoes to keep the eyes on the foe (less of an
 * arch back, or the chin meets the chest); and the most it turns. */
const NECK = { bend: -0.75, arch: -0.3, turn: -0.75, roll: -0.7, mostTurn: 0.8 } as const;

type Joints = Record<PosedJoint, Vec3>;
const plus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const minus = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

/** With both hands on the hilt the fight's pose turns the back further already: this share of the weight's turn goes on it. */
const GRIPPED_TURN = 0.35;

/** The back bends and turns (`grip`: how far the other hand is on the hilt); the neck keeps the face to the foe. */
export function bendBack(joints: Joints, w: Weight, side: 1 | -1, withHips: boolean, grip = 0): void {
  const turn = 1 - (1 - GRIPPED_TURN) * grip;
  const sum = { x: 0, y: 0, z: 0 };
  for (const name of ["hips", "spine", "chest"] as const) {
    if (name === "hips" && !withHips) continue;
    const r = turnedFor(w[name], side);
    joints[name] = { x: joints[name].x + r.x, y: joints[name].y + r.y * turn, z: joints[name].z + r.z };
    sum.x += r.x; sum.y += r.y * turn; sum.z += r.z;
  }
  const n = joints.neck;
  joints.neck = { x: n.x + sum.x * (sum.x > 0 ? NECK.bend : NECK.arch), y: clamp(n.y + sum.y * NECK.turn, -NECK.mostTurn, NECK.mostTurn),
    z: n.z + sum.z * NECK.roll };
}

const SPINE = restAt("spine", "medium"), CHEST = restAt("chest", "medium");
/** The furthest (m) the body stays back for its arms, how softly it starts to, and the longest it lets one be drawn. */
const BACK = { mostM: 0.34, softM: 0.03, longestM: 0.47 } as const;

/**
 * How far (m) the pelvis stays back so that each arm holding something is `w.armM` long at least. `hands`: where the
 * right and the left hold it, in the frame of the body's root as the fight's pose has it; null, a free one.
 */
export function stayBack(
  joints: Joints, w: Weight, side: 1 | -1, body: Look["body"], hands: Record<"R" | "L", Vec3 | null>,
): number {
  let most = 0, room = Infinity;
  for (const s of ["R", "L"] as const) {
    const hand = hands[s];
    if (!hand) continue;
    const chest = plus(CHEST, turned(restAt(`upper_arm.${s}`, body), joints.chest));
    const inRoot = plus({ x: 0, y: HIP_Y, z: 0 }, turned(plus(SPINE, turned(chest, joints.spine)), joints.hips));
    const moved = { x: side * w.pelvis.x, y: -w.pelvis.y, z: w.pelvis.z };
    const d = minus(turned(minus(hand, inRoot), joints.root), moved);
    const ahead = (m: number) => Math.sqrt(Math.max(0, m * m - d.x ** 2 - d.y ** 2)) - d.z;
    most = Math.max(most, ahead(w.armM));
    room = Math.min(room, ahead(BACK.longestM));
  }
  // From nothing it grows in softly, and it never leaves the feet.
  const soft = most <= 0 ? 0 : most * most / (most + BACK.softM);
  const back = BACK.mostM * Math.tanh(soft / BACK.mostM);
  // An arm out of reach draws the body after it instead.
  return room < back ? room : back;
}

/**
 * Stands the body on its feet: each on its spot on the ground however the body leans and turns, the knees bending to
 * reach. `rootY`: where the pose under this one put the root; `leapM`: how high a leap has the feet. Returns the root
 * from under the body's middle (m).
 */
export function standOn(joints: Joints, w: Weight, side: 1 | -1, body: Look["body"], rootY: number, leapM: number): Vec3 {
  const hipsAt = turned({ x: 0, y: HIP_Y, z: 0 }, joints.root);
  const root = { x: side * w.pelvis.x, y: rootY - w.pelvis.y, z: w.pelvis.z };
  const feet = (["R", "L"] as const).map((s) => {
    const own = s === "R" ? 1 : -1, foot = own === side ? w.back : w.front, turn = side * foot.turn;
    const hip = plus(hipsAt, turned(turned(restAt(`thigh.${s}`, body), joints.hips), joints.root));
    const up = BALL_M * Math.sin(foot.heel), on = BALL_M * (1 - Math.cos(foot.heel));
    const ankle = { x: side * foot.at.x + Math.sin(turn) * on, y: ANKLE_Y + foot.at.y + up + leapM, z: foot.at.z + Math.cos(turn) * on };
    return { s, foot, turn, hip, ankle };
  });
  const most = LONGEST * (THIGH_M + SHIN_M);
  // As low as its further foot needs.
  for (const { hip, ankle } of feet) {
    const flatM = Math.min(most * 0.9, Math.hypot(ankle.x - root.x - hip.x, ankle.z - root.z - hip.z));
    root.y = Math.min(root.y, ankle.y + Math.sqrt(most * most - flatM * flatM) - hip.y);
  }
  for (const { s, foot, turn, hip, ankle } of feet) {
    const to = unturned(unturned(minus(ankle, plus(root, hip)), joints.root), joints.hips);
    const knee = turn * KNEE_TURN - joints.hips.y * KNEE_TURN;
    const { thighX, thighZ, shinX } = legAngles(unturned(to, { x: 0, y: knee, z: 0 }), THIGH_M, SHIN_M);
    joints[`thigh.${s}`] = { x: thighX, y: knee, z: thighZ };
    joints[`shin.${s}`] = { x: shinX, y: 0, z: 0 };
    joints[`foot.${s}`] = flatFoot(joints, s, turn, foot.heel);
  }
  return root;
}

/** The foot's own turn that lays it on the ground, toes `turn` out and heel up by `heel`, under this leg. */
function flatFoot(joints: Joints, s: "R" | "L", turn: number, heel: number): Vec3 {
  const inShin = (v: Vec3) => [joints.root, joints.hips, joints[`thigh.${s}`], joints[`shin.${s}`]].reduce(unturned, v);
  const flatTurn = { x: heel, y: turn, z: 0 };
  const x = inShin(turned({ x: 1, y: 0, z: 0 }, flatTurn)), y = inShin(turned({ x: 0, y: 1, z: 0 }, flatTurn));
  const z = inShin(turned({ x: 0, y: 0, z: 1 }, flatTurn));
  // The turn whose axes these are, as Babylon's Euler (about z, then x, then y).
  return { x: Math.asin(clamp(-z.y, -1, 1)), y: Math.atan2(z.x, z.z), z: Math.atan2(x.y, y.y) };
}

/** Where the free hand is, in the model's frame. */
export const freeHand = (w: Weight, side: 1 | -1, root: Vec3): Vec3 =>
  plus({ x: root.x, y: SHOULDER_Y + root.y, z: root.z }, across(w.free, side));
