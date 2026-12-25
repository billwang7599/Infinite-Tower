import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import {
  Body, damp, dampFactor, gripOf, guardOf, Health, itemDef, Player, smoothstep,
  weaponHandIn, weaponItemIn, WEAPONS, Wielder, wrapAngle, type Entity, type Equipment, type Guard, type Hands,
  type ItemId, type Look, type PlayerData, type SwingData, type Vec2, type Vec3, type WeaponId, type World,
} from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../gfx/look/body.js";
import type { DrawnLook } from "../../../gfx/look/look.js";
import { clearHilt, reachArm, reachRound, reachSwivel, wristPole, type BladeReach, type Clearance } from "../arm.js";
import {
  BLADE_FROM_M, dropBlade, dropShield, holdBlade, holdingOf, holdShield, showCue, type HeldBlade, type HeldShield,
} from "../blade.js";
import { pullString } from "../bow.js";
import { bowDrawOf, moveBow, restingBow, type BowMotion } from "../bowMotion.js";
import { heldSwing, swingHeld, type Swung } from "../impact.js";
import { LocalPlayer } from "../../../modes/components.js";
import { blinkedOut } from "../blink.js";
import type { ArenaScene } from "../scene.js";
import { motionOf, WEAPON_LOOKS, type WeaponLook } from "../weapons.js";
import { SHAPES } from "./body.js";
import { ROUNDNESS, type Section } from "./loft.js";
import { buildPerson, disposePerson, personBuild, toMetres, type PersonBuild, type PersonModel } from "./model.js";
import { flashPerson } from "./flash.js";
import { DEFEAT, fallenArms, keepArmsUp, restOnGround } from "./defeat.js";
import { reactionAt } from "../clips/reactions.js";
import { FLINCH, flinchOf, type Flinch } from "../flinch.js";
import { overlayDanger } from "../danger.js";
import { keepWay, newElbows, steadyElbow, type ElbowWays } from "./elbow.js";
import { regionOf } from "./skin.js";
import { shownGear, wearOf, type ShownGear } from "./worn.js";
import { STILL_HAIR, strideOf, swayHair, type Sway } from "./motion.js";
import {
  drawnStep, easeGrip, LANDING, OFF_GRIP_M, personPose, POSED_JOINTS, type PersonPose, type Under,
} from "./pose.js";
import { unturned } from "./frame.js";
import { M_PER_PX, restAt, stretched, type JointName, type Joints } from "./skeleton.js";

export const JOINT_RATE = 30;
/** A body coming back into its stance after a swing, with its arms. */
const SETTLE_RATE = 11;
/** After a swing's recovery, the blade settles back into the guard over at least this long (s), eased in and out. */
export const SWING_RETURN_TIME = 0.24;
const YAW_RATE = 15;
const UPPER_ARM_M = -restAt("forearm.R", "medium").y;
const LEGS = new Set<string>(["thigh.R", "thigh.L", "shin.R", "shin.L", "foot.R", "foot.L"]);

export interface PersonDrawing {
  look: DrawnLook | null;
  equipment: Equipment | null;
  shown: ShownGear;
  build: PersonBuild | null;
  model: PersonModel | null;
  blade: HeldBlade | null;
  offBlade: HeldBlade | null;
  shield: HeldShield | null;
  bladeSide: 1 | -1;
  /** In the root's frame as the fight's pose has it (pose.ts `under`), eased toward the pose. */
  held: ShownArms | null;
  /** The body under its weight (pose.ts `under`), and how far the weight has moved the root: both as eased so far. */
  under: Under;
  shift: Vector3;
  /** Which way each elbow points now, kept from swinging round too fast. */
  elbows: ElbowWays;
  /** Seconds walking: the legs are taken over by the stride. */
  walkedTime: number;
  yaw: number;
  gait: number;
  time: number;
  deadTime: number;
  /** The model's parts but its arms, found when first beaten: what lies on the ground. */
  bodyParts: Mesh[] | null;
  /** Beaten and at rest on the ground: its height is found, and holds. */
  settled: boolean;
  sinceStep: number;
  /** Seconds since it last touched down; null in the air. */
  sinceLanding: number | null;
  hair: { sway: Sway; at: Vector3 | null; vel: Vector3 };
  bow: BowMotion;
  pose: PersonPose | null;
  offOnGrip: number | null;
  drawnSwing: Swung | null;
}

export interface HeldArms { hand: Vector3; holding: Quaternion; offHand: Vector3; offHolding: Quaternion }
export interface ShownArms extends HeldArms {
  key: string;
  side: 1 | -1;
  from: (HeldArms & { swing: SwingData | null; sinceTime: number; time: number; toward: Toward }) | null;
}
// Each turn's target as last turned toward, its sign the way round, so that way holds as the target moves.
type Toward = Partial<Record<"holding" | "offHolding", Quaternion>>;

// A guard slower to raise than the Basic Sword's shifts slower, by this much a second of its raise.
export const GUARD_SHIFT = { time: 0.1, swordRaiseTime: 0.1, perRaiseTime: 0.45 } as const;
export const guardShiftTime = (guard: Guard): number =>
  GUARD_SHIFT.time + Math.max(0, guard.raiseTime - GUARD_SHIFT.swordRaiseTime) * GUARD_SHIFT.perRaiseTime;

/** `block`: the guard it's shifting into (the pose's own by default). */
export function shiftTimeOf(p: PersonDrawing, block = p.pose?.held?.block ?? null): number {
  const shield = block === "shield" && p.shield && itemDef(p.shield.item).shield;
  const guard = shield || (p.blade && WEAPONS[p.blade.weapon]);
  return guard ? guardShiftTime(guard) : GUARD_SHIFT.time;
}

export const heldKey = (pose: PersonPose): string => pose.held ? `${pose.held.block ?? ""}:${pose.held.way ?? ""}` : "";

const copyArms = (a: HeldArms): HeldArms =>
  ({ hand: a.hand.clone(), holding: a.holding.clone(), offHand: a.offHand.clone(), offHolding: a.offHolding.clone() });

export function easeArms(
  shown: ShownArms | null, want: HeldArms,
  o: { key: string; side: 1 | -1; swung: { swing: SwingData; set: number } | null; shiftTime: number;
    returnTime: number; dt: number; ahead?: Vec3 },
): ShownArms {
  const now = shown ?? { ...copyArms(want), key: o.key, side: o.side, from: null };
  const begin = (swing: SwingData | null, time: number) => {
    now.from = { ...copyArms(now), swing, sinceTime: 0, time, toward: {} };
  };
  if (now.side !== o.side) {
    [now.hand, now.offHand, now.holding, now.offHolding] = [now.offHand, now.hand, now.offHolding, now.holding];
    now.side = o.side;
    // Timed even mid-swing: the swing's own set is long done, and would take the other hand over at once.
    begin(o.swung?.swing ?? null, o.shiftTime);
  } else if (o.swung) {
    if (now.from?.swing !== o.swung.swing) begin(o.swung.swing, 0);
  } else if (now.from?.swing) begin(null, o.returnTime);
  else if (o.key !== now.key) begin(null, o.shiftTime);
  now.key = o.key;
  if (now.from?.time && (now.from.sinceTime += o.dt) >= now.from.time) now.from = null;
  const from = now.from ?? now;
  const k = now.from?.time ? smoothstep(0, now.from.time, now.from.sinceTime) : o.swung ? o.swung.set
    : dampFactor(JOINT_RATE, o.dt);
  Vector3.LerpToRef(from.hand, want.hand, k, now.hand);
  Vector3.LerpToRef(from.offHand, want.offHand, k, now.offHand);
  for (const turn of ["holding", "offHolding"] as const) {
    const last = now.from?.toward[turn], to = want[turn];
    const sign = last ? Math.sign(Quaternion.Dot(last, to)) || 1 : wayRound(from[turn], to, !o.swung, o.ahead ?? null);
    slerpRound(from[turn], to, sign, k, now[turn]);
    if (now.from) now.from.toward[turn] = (last ?? new Quaternion()).copyFrom(to).scaleInPlace(sign);
  }
  return now;
}

// Within this of a half turn (a quaternion dot) either way round is as short: a shift goes over the top.
const HALF_TURN_DOT = 0.26;
const halfway = new Quaternion(), halfUp = new Vector3();

function slerpRound(from: Quaternion, to: Quaternion, sign: number, k: number, out: Quaternion): Quaternion {
  const angle = Math.acos(Math.max(-1, Math.min(1, Quaternion.Dot(from, to) * sign))), s = Math.sin(angle);
  const a = s < 1e-6 ? 1 - k : Math.sin((1 - k) * angle) / s, b = (s < 1e-6 ? k : Math.sin(k * angle) / s) * sign;
  return out.copyFromFloats(from.x * a + to.x * b, from.y * a + to.y * b, from.z * a + to.z * b, from.w * a + to.w * b);
}

const BEHIND_SAMPLES = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] as const;

function wayRound(from: Quaternion, to: Quaternion, overTop: boolean, ahead: Vec3 | null): number {
  const d = Quaternion.Dot(from, to);
  let sign = d < 0 ? -1 : 1;
  const bladeAt = (s: number, t: number) =>
    Vector3.UpReadOnly.applyRotationQuaternionToRef(slerpRound(from, to, s, t, halfway), halfUp);
  if (overTop && Math.abs(d) < HALF_TURN_DOT && bladeAt(-sign, 0.5).y > bladeAt(sign, 0.5).y) sign = -sign;
  // Either way round turns the blade about one axis, so if one way passes behind, the other stays ahead.
  const behind = (s: number) => !!ahead && BEHIND_SAMPLES.some((t) => {
    const b = bladeAt(s, t);
    return b.x * ahead.x + b.y * ahead.y + b.z * ahead.z < 0;
  });
  return behind(sign) && !behind(-sign) ? -sign : sign;
}

export type PersonStance = Pick<PlayerData, "action" | "actionTime" | "actionDir" | "way" | "grounded"> & {
  aim: Vec2;
};

const standing = (): Under =>
  ({ weighs: false, rootY: 0, hips: { x: 0, y: 0, z: 0 }, spine: { x: 0, y: 0, z: 0 }, chest: { x: 0, y: 0, z: 0 } });
export const newPerson = (): PersonDrawing => ({
  look: null, equipment: null, shown: {}, build: null, model: null, blade: null, offBlade: null, shield: null,
  bladeSide: 1, held: null, under: standing(), shift: Vector3.Zero(), elbows: newElbows(), walkedTime: 0,
  yaw: 0, gait: 0, time: 0, deadTime: 0, bodyParts: null, settled: false, sinceStep: 0,
  sinceLanding: LANDING.durationTime, hair: { sway: STILL_HAIR, at: null, vel: Vector3.Zero() }, bow: restingBow(),
  pose: null, offOnGrip: null, drawnSwing: null,
});

export function dropPerson(p: PersonDrawing): void {
  dropBlade(p.blade);
  dropBlade(p.offBlade);
  dropShield(p.shield);
  p.blade = p.offBlade = p.shield = null;
  if (p.model) disposePerson(p.model);
  p.model = p.bodyParts = null;
  p.settled = false;
}

const down = new Vector3(0, -1, 0), dir = new Vector3(), want = new Quaternion(), parentTurn = new Quaternion();
const shoulderAt = new Vector3(), targetAt = new Vector3(), poleAt = new Vector3(), elbowAt = new Vector3();

function turnInParent(bone: TransformNode, world: Quaternion): void {
  const parent = bone.parent as TransformNode;
  parent.computeWorldMatrix(true);
  Quaternion.InverseToRef(parent.absoluteRotationQuaternion, parentTurn);
  bone.rotationQuaternion ??= new Quaternion();
  parentTurn.multiplyToRef(world, bone.rotationQuaternion);
  bone.computeWorldMatrix(true);
}

const UNIT_TURN_EPSILON = 1e-12;

function aimBone(bone: TransformNode, from: Vector3, to: Vector3): void {
  to.subtractToRef(from, dir).normalize();
  // Babylon's default tolerance snaps a bone within about 2.6° of straight up to exactly up, missing its target.
  Quaternion.FromUnitVectorsToRef(down, dir, want, UNIT_TURN_EPSILON);
  turnInParent(bone, want);
}

const TORSO = ["ribs", "belly", "pelvis"] as const;
// Above where the deltoid ends, the upper arm is the shoulder's joint.
const UPPER_FROM = SHAPES.shoulder.sections(BATTLE_BUILDS.medium)[0]!.y / -(UPPER_ARM_M / M_PER_PX);
interface Torso extends Omit<Clearance, "body" | "upperFrom"> {
  parts: { joint: JointName; sections: Section[]; roundness: number }[];
}
const TORSOS = Object.fromEntries(Object.entries(BATTLE_BUILDS).map(([body, b]) => {
  const thickest = (part: "upperArm" | "forearm" | "hand") =>
    Math.max(...SHAPES[part].sections(b).flatMap((s) => [s.x, s.z])) * M_PER_PX;
  const parts = TORSO.map((part) => ({
    joint: SHAPES[part].joints[0]!, sections: stretched(SHAPES[part].joints[0]!, SHAPES[part].sections(b).map(toMetres)),
    roundness: SHAPES[part].roundness ?? ROUNDNESS,
  }));
  return [body, { parts, upperM: thickest("upperArm"), foreM: thickest("forearm"), handM: thickest("hand") }];
})) as Record<Look["body"], Torso>;
const clearances = new WeakMap<Joints, Clearance>();

function clearanceOf(joints: Joints, type: Look["body"]): Clearance {
  let c = clearances.get(joints);
  if (!c) {
    const { parts, ...thick } = TORSOS[type];
    const body = parts.map(({ joint, ...part }) => ({ node: joints[joint], ...part }));
    c = { ...thick, upperFrom: UPPER_FROM, body };
    clearances.set(joints, c);
  }
  return c;
}

const ahead = new Vector3(), bladeWay = new Vector3();

/** An arm's bones as they're drawn now. */
const armBones = (joints: Joints, side: "R" | "L") =>
  ({ upperM: -joints[`forearm.${side}`].position.y, foreM: -joints[`hand.${side}`].position.y });

/** Whether an arm goes round the body; `"hilt"`, only the hilt held in both hands does, no elbow looked for. */
export type Clear = boolean | "hilt";

export function reachWith(
  joints: Joints, body: Look["body"], side: "R" | "L", target: Vec3, holding: Quaternion, pole: Vec3,
  blade: BladeReach | null = null, clear: Clear = true, gripped = false,
): void {
  const upper = joints[`upper_arm.${side}`], fore = joints[`forearm.${side}`], hand = joints[`hand.${side}`];
  for (const j of ["root", "hips", "spine", "chest"] as const) joints[j].computeWorldMatrix(true);
  const root = joints.root.getWorldMatrix();
  upper.computeWorldMatrix(true);
  shoulderAt.copyFrom(upper.getAbsolutePosition());
  Vector3.TransformCoordinatesToRef(targetAt.set(target.x, target.y, target.z), root, targetAt);
  Vector3.TransformNormalToRef(poleAt.set(pole.x, pole.y, pole.z), root, poleAt);
  Vector3.TransformNormalToRef(Vector3.Forward(), joints.chest.getWorldMatrix(), ahead);
  joints.root.absoluteRotationQuaternion.multiplyToRef(holding, want);
  Vector3.Up().applyRotationQuaternionToRef(want, bladeWay);
  const bones = armBones(joints, side);
  if (blade && !gripped) {
    const { x, y, z } = wristPole(shoulderAt, targetAt, bones, poleAt, bladeWay, upper);
    poleAt.set(x, y, z);
  }
  // On a hilt held in both hands, the hand never moves off its place on the grip: only the elbow swings clear.
  const reach = clear === true && gripped ? reachSwivel(shoulderAt, targetAt, bones, poleAt, clearanceOf(joints, body), bladeWay)
    : clear && !gripped ? reachRound(shoulderAt, targetAt, bones, poleAt, clearanceOf(joints, body), ahead,
      blade && { ...blade, way: bladeWay }) : reachArm(shoulderAt, targetAt, bones, poleAt);
  elbowAt.set(reach.elbow.x, reach.elbow.y, reach.elbow.z);
  aimBone(upper, shoulderAt, elbowAt);
  aimBone(fore, elbowAt, targetAt.set(reach.hand.x, reach.hand.y, reach.hand.z));
  joints.root.absoluteRotationQuaternion.multiplyToRef(holding, want);
  turnInParent(hand, want);
}

const isShield = (item: ItemId | null): boolean => !!item && !!itemDef(item).shield;

// A bow is always in the left hand, drawn with the right. A shield is always the other one.
export const handSide = (hands: Hands, weapon: WeaponId | null): 1 | -1 =>
  weapon ? (WEAPON_LOOKS[weapon].bow || weaponHandIn(hands) === "leftHand" ? -1 : 1)
    : isShield(hands.rightHand) && !isShield(hands.leftHand) ? -1 : 1;

/** Stepping off, the legs are in the stride within this long (s). */
const STEP_OFF_TIME = 0.12;
const up = Vector3.Up(), UNTURNED = Quaternion.Identity();
const wanted = { hand: new Vector3(), holding: new Quaternion(), offHand: new Vector3(), offHolding: new Quaternion() };

export function framePerson(
  p: PersonDrawing, ctx: ArenaScene, node: TransformNode, world: World, e: Entity, dt: number, stance: PersonStance,
  stagger: { left: number; of: number; broken?: number },
): void {
  const look = ctx.looks.get(e)?.current ?? null, equipment = world.get(e, Player)?.gear.equipment ?? null;
  const shown = equipment === p.equipment ? p.shown : equipment ? shownGear(equipment) : {};
  p.equipment = equipment;
  if (look !== p.look || (shown !== p.shown && JSON.stringify(shown) !== JSON.stringify(p.shown))) {
    dropPerson(p);
    p.look = look;
    p.shown = shown;
    p.build = look && personBuild(look);
    p.model = p.build && buildPerson(ctx, e, node, p.build, wearOf(shown));
  }
  const { model, build } = p;
  if (!model || !build) return;
  const body = world.require(e, Body), health = world.require(e, Health), wielder = world.require(e, Wielder);
  const alive = health.hp > health.floor, weapon = weaponItemIn(wielder.hands);
  const side = handSide(wielder.hands, weapon);
  const speed = Math.hypot(body.vel.x, body.vel.z);
  p.time += dt;
  p.sinceLanding = stance.grounded ? (p.sinceLanding ?? 0) + dt : null;
  p.deadTime = alive ? 0 : p.deadTime + dt;
  if (alive) p.settled = false;

  model.holder.setEnabled(!blinkedOut(alive, health.invuln, world.has(e, LocalPlayer)));
  flashPerson(model, health.flash);
  if (p.blade) showCue(p.blade.cue, alive ? wielder.swing : null);

  const steps = ctx.pixel.steps;
  p.sinceStep += dt;
  if (steps !== null && p.sinceStep < 1 / steps) return;
  const shownDt = p.sinceStep;
  p.sinceStep = steps === null ? 0 : p.sinceStep % (1 / steps);

  const held = weapon && WEAPON_LOOKS[weapon], kind = held?.bow ? null : guardOf(wielder.hands)?.kind ?? null;
  const twoHanded = gripOf(wielder.hands) === "two";
  const other = weaponHandIn(wielder.hands) === "leftHand" ? "rightHand" : "leftHand";
  placeHeld(p, ctx, e, model, side, weapon, kind === "dual" ? wielder.hands[other] as WeaponId : null, kind === "shield"
    ? [wielder.hands.rightHand, wielder.hands.leftHand].find(isShield) ?? null : null);
  // Running, the body faces where it runs; a strike turns it back to the blade's way.
  const facing = wielder.swing?.dir ?? (stance.action === "run" ? stance.actionDir : stance.aim);
  p.yaw += wrapAngle(Math.atan2(facing.x, facing.z) - p.yaw) * dampFactor(YAW_RATE, shownDt);
  model.holder.rotation.y = p.yaw;
  // Its feet on the ground whatever its body's middle: a human foe's (its radius up) isn't a player's (half its height).
  model.holder.position.y = -body.centerHeight;
  const cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), d = stance.actionDir, v = body.vel;
  const way = speed > 0 ? { x: (v.x * cos - v.z * sin) / speed, z: (v.x * sin + v.z * cos) / speed } : { x: 0, z: 1 };
  p.gait += shownDt * 2 * Math.PI * strideOf(speed, Math.abs(way.x)).cyclesPerSec;
  const drawing = alive ? bowDrawOf(world, e) : null;
  moveBow(p.bow, drawing, shownDt);
  const { alpha } = ctx.battle.blend, stop = ctx.hitStops.get(e);
  const live = wielder.swing && { swing: wielder.swing, step: drawnStep(wielder.swing, alpha) };
  const drawn = p.drawnSwing = heldSwing(stop, live, p.drawnSwing);
  const pose = personPose(stance, { swing: drawn?.swing ?? null }, motionOf(weapon), {
    build, side, alive, dodge: { x: d.x * cos - d.z * sin, z: d.x * sin + d.z * cos },
    stagger, deadTime: p.deadTime, time: p.time,
    walk: { phase: p.gait, speed, way },
    landing: p.sinceLanding === null ? 0 : Math.max(0, 1 - p.sinceLanding / LANDING.durationTime),
    ...(held?.bow && drawing && { bow: { ...held.bow, drawn: p.bow.hand, flick: p.bow.flick } }),
    // The alpha that draws the swing at the drawn step.
    alpha: drawn ? drawn.step - drawn.swing.step + 1 : alpha, guard: kind, twoHanded, grip: p.offOnGrip ?? undefined,
    guardShiftTime: shiftTimeOf(p, kind), reaction: reactionAt(ctx, e, shownDt),
  });
  // A charged swing: the blade far back and shaking, the free hand out at the foe (battle/danger.ts).
  overlayDanger(pose, drawn?.swing ?? null, false, p.time, {
    x: -side * build.shoulderM * 0.4, y: build.shoulderY, z: build.reachM * 0.85,
  }, pose.gripped);
  p.pose = pose;
  const shiftTime = shiftTimeOf(p);
  p.offOnGrip = easeGrip(p.offOnGrip ?? +pose.gripped, pose.gripped, shownDt, shiftTime);

  // Struck, the chest gives away from the blow and the neck a little further, over the pose (flinch.ts).
  if (alive) layFlinch(pose, flinchOf(ctx.impacts?.get(e), p.yaw));
  const { joints } = model, jointDt = swingHeld(stop) ? 0 : shownDt;
  p.walkedTime = pose.legsExact ? p.walkedTime + jointDt : 0;
  // Stepping off, the legs come into the stride from where they stood; then they follow it exactly.
  const stepping = Math.max(dampFactor(JOINT_RATE, jointDt), smoothstep(0, STEP_OFF_TIME, p.walkedTime));
  // After a swing the body settles back into its stance along with the arms, not ahead of them (its root, which
  // carries what's held, eases as ever).
  const settling = pose.under.weighs && stance.action === "none" && !pose.swing && !!p.held?.from?.time;
  const rate = settling ? SETTLE_RATE : JOINT_RATE;
  for (const name of POSED_JOINTS) {
    const exact = pose.legsExact && LEGS.has(name);
    const ease = (current: number, to: number) =>
      exact ? current + (to - current) * stepping : damp(current, to, name === "root" ? JOINT_RATE : rate, jointDt);
    const r = joints[name].rotation, to = pose.joints[name];
    r.set(ease(r.x, to.x), ease(r.y, to.y), ease(r.z, to.z));
  }
  // The body under its weight is eased as ever, so what's held moves just as the fight's pose has it.
  const { under } = p, { position } = joints.root;
  for (const name of TRUNK) {
    for (const axis of ["x", "y", "z"] as const) under[name][axis] = damp(under[name][axis], pose.under[name][axis], JOINT_RATE, jointDt);
  }
  position.subtractInPlace(p.shift);
  Vector3.LerpToRef(p.shift, wanted.hand.copyFromFloats(pose.shift.x, pose.shift.y, pose.shift.z),
    dampFactor(rate, jointDt), p.shift);
  position.z = damp(position.z, pose.slideZ ?? 0, JOINT_RATE, jointDt);
  if (pose.fallen) {
    if (!p.settled) restOnGround(joints.root, p.bodyParts ??= bodyParts(model), p.deadTime);
    p.settled = p.deadTime >= DEFEAT.settledTime;
  }
  else position.y = pose.legsExact ? pose.under.rootY : damp(position.y, pose.under.rootY, JOINT_RATE, jointDt);
  under.rootY = position.y;
  under.weighs = pose.under.weighs;

  wanted.hand.set(pose.hand.x, pose.hand.y, pose.hand.z);
  holdingOf(pose.blade, pose.edge, wanted.holding);
  wanted.offHand.set(pose.offHand.x, pose.offHand.y, pose.offHand.z);
  if (pose.off) holdingOf(pose.off.blade, pose.off.edge, wanted.offHolding);
  else wanted.offHolding.copyFrom(UNTURNED);
  if (pose.fallen) fallenArms(pose.fallen, joints.root, wanted);
  p.held = p.blade?.bow ? null : easeArms(p.held, wanted, { key: heldKey(pose), side, swung: pose.swing && { swing:
    pose.swing.at, set: pose.swing.set }, shiftTime, returnTime: Math.max(shiftTime, SWING_RETURN_TIME), dt: shownDt,
    ...(pose.gripped && { ahead: { x: 0, y: 0, z: 1 } }) });
  const arms = p.held ?? wanted, offHeld = p.offBlade && WEAPON_LOOKS[p.offBlade.weapon];
  const toTipM = (look: WeaponLook | null) => look && !look.bow ? BLADE_FROM_M + look.blade.lengthM : 0;
  if (pose.fallen) keepArmsUp(arms, joints.root, toTipM(held), toTipM(offHeld));
  position.addInPlace(p.shift);
  reachUnder(joints, build.look.body, side, under, p.shift, arms.hand, arms.holding, { hand: arms.offHand,
    holding: arms.offHolding, held: offHeld, free: pose.offFree }, alive ? held : null, pose.grip, { elbows: p.elbows, dt: jointDt });
  if (!under.weighs) p.elbows = newElbows();
  if (p.blade?.bow) pullString(p.blade.bow, p.bow.string, drawing?.nocked ?? false);
  swing(p, joints, shownDt);
}

/** Every part but the arms, which lie where their hands are put. */
const bodyParts = ({ meshes, joints }: PersonModel): Mesh[] =>
  meshes.filter((m) => !regionOf(m)?.startsWith("arm") && !m.isDescendantOf(joints["upper_arm.R"])
    && !m.isDescendantOf(joints["upper_arm.L"]));

/** The flinch's bend and roll on the chest and neck, their signs as the skeleton's joints turn. */
export const FLINCH_SIGN = { back: -1, roll: -1 } as const;

function layFlinch(pose: PersonPose, flinch: Flinch): void {
  for (const [joint, share] of [["chest", 1], ["neck", FLINCH.headShare]] as const) {
    const r = pose.joints[joint];
    r.x += FLINCH_SIGN.back * flinch.backRad * share;
    r.z += FLINCH_SIGN.roll * flinch.rollRad * share;
  }
}

export const ARM_POLE: Vec3 = { x: 0.5, y: -0.8, z: -0.45 };

export const bladeReach = (held: WeaponLook | null): BladeReach | null => held && !held.bow
  ? { fromM: BLADE_FROM_M, toM: BLADE_FROM_M + held.blade.lengthM, halfM: held.blade.widthM / 2 } : null;

const target = new Vector3(), freeOff = new Vector3();

export function reachArms(
  joints: Joints, body: Look["body"], side: 1 | -1, hand: Vec3, bladeTurn: Quaternion,
  off: { hand: Vec3; holding: Quaternion; held: WeaponLook | null }, held: WeaponLook | null, onGrip = 0,
  gripClear: Clear = true,
): void {
  const pole = (s: 1 | -1) => ({ x: s * ARM_POLE.x, y: ARM_POLE.y, z: ARM_POLE.z });
  reachBoth(joints, body, side, { at: target.set(hand.x, hand.y, hand.z), turn: bladeTurn, pole: pole(side),
    blade: bladeReach(held) }, { at: freeOff.set(off.hand.x, off.hand.y, off.hand.z), turn: off.holding,
    pole: pole(-side as 1 | -1), blade: bladeReach(off.held) }, onGrip, true, gripClear);
}

const TRUNK = ["hips", "spine", "chest"] as const;
const drawnTrunk = TRUNK.map(() => new Vector3()), heldAt = { R: new Vector3(), L: new Vector3() };
const elbowWay = { R: new Vector3(), L: new Vector3() }, onHilt = new Quaternion(), offTurn = new Quaternion();

/**
 * As `reachArms`, with the hands in the frame of the body `under` its weight. They're reached from there first, round
 * that body as the fight's pose has it; then the body as drawn, its root `shift` (m) on, takes hold at the very same
 * places, only its elbows finding their own way. So however the weight moves the body, nothing held moves.
 */
export function reachUnder(
  joints: Joints, body: Look["body"], side: 1 | -1, under: Under, shift: Vec3, hand: Vec3, bladeTurn: Quaternion,
  off: { hand: Vec3; holding: Quaternion; held: WeaponLook | null; free?: boolean }, held: WeaponLook | null, onGrip = 0,
  steady: { elbows: ElbowWays; dt: number } | null = null,
): void {
  if (!under.weighs) return reachArms(joints, body, side, hand, bladeTurn, off, held, onGrip);
  const { position } = joints.root, { x, y, z } = position;
  TRUNK.forEach((name, i) => {
    drawnTrunk[i]!.copyFrom(joints[name].rotation);
    joints[name].rotation.copyFromFloats(under[name].x, under[name].y, under[name].z);
  });
  position.copyFromFloats(x - shift.x, under.rootY, z - shift.z);
  // Only where the hands get to matters here; the elbows are found on the drawn body.
  reachArms(joints, body, side, hand, bladeTurn, off, held, onGrip, "hilt");
  for (const s of ["R", "L"] as const) {
    heldAt[s].copyFrom(joints[`hand.${s}`].getAbsolutePosition());
    // The way its elbow points, that the drawn arm's keeps to.
    joints[`upper_arm.${s}`].getAbsolutePosition().addToRef(heldAt[s], elbowWay[s]).scaleInPlace(-0.5);
    elbowWay[s].addInPlace(joints[`forearm.${s}`].getAbsolutePosition());
  }

  onHilt.copyFrom(joints[side === 1 ? "hand.R" : "hand.L"].absoluteRotationQuaternion);
  offTurn.copyFrom(joints[side === 1 ? "hand.L" : "hand.R"].absoluteRotationQuaternion);
  TRUNK.forEach((name, i) => joints[name].rotation.copyFrom(drawnTrunk[i]!));
  position.copyFromFloats(x, y, z);
  for (const j of ["root", ...TRUNK] as const) joints[j].computeWorldMatrix(true);
  for (const s of ["R", "L"] as const) {
    const main = (s === "R") === (side === 1), out = s === "R" ? 1 : -1, look = main ? held : off.held;
    if (!main && (off.free || onGrip > 0) && onGrip < 1) {
      // The free hand is no one's but the drawn body's: in its place, and round that body.
      const by = unturned(shift, joints.root.rotation);
      reachWith(joints, body, s, { x: off.hand.x - by.x, y: off.hand.y - by.y, z: off.hand.z - by.z }, off.holding,
        steady ? keptPole(steady.elbows, joints, s, poleOf(out, 0)) : poleOf(out, 0));
      if (onGrip > 0) {
        // On its way onto the hilt, or off it.
        up.applyRotationQuaternionToRef(onHilt, bladeDir).scaleInPlace(-OFF_GRIP_M).addInPlace(heldAt[s === "R" ? "L" : "R"]);
        Vector3.LerpToRef(joints[`hand.${s}`].getAbsolutePosition(), bladeDir, onGrip, heldAt[s]);
        holdStill(joints, body, s, heldAt[s], offTurn, joints[`forearm.${s}`].getAbsolutePosition()
          .subtract(joints[`upper_arm.${s}`].getAbsolutePosition().add(heldAt[s]).scaleInPlace(0.5)), null, onGrip);
      }
    } else {
      const turn = joints[`hand.${s}`].absoluteRotationQuaternion.clone();
      const pole = Vector3.TransformNormalToRef(poleAt.copyFrom(poleOf(out, onGrip)), joints.root.getWorldMatrix(), poleAt)
        .scaleInPlace(POLE_SHARE_M).addInPlace(elbowWay[s]);
      if (steady) keepWay(steady.elbows, joints, s, pole);
      holdStill(joints, body, s, heldAt[s], turn, pole, look && !look.bow ? "held" : onGrip > 0 ? "gripped" : null, onGrip);
    }
    if (!steady) continue;
    const at = (j: JointName) => joints[j].getAbsolutePosition().clone(), hand = at(`hand.${s}`), elbow = at(`forearm.${s}`);
    const turn = joints[`hand.${s}`].absoluteRotationQuaternion.clone(), shoulder = at(`upper_arm.${s}`);
    aimArm(joints, s, shoulder, steadyElbow(steady.elbows, joints, s, shoulder, elbow, hand, steady.dt), hand, turn);
  }
}

/** An arm drawn straight has no elbow's way of its own: this much (m) of its usual one is always in it. */
const POLE_SHARE_M = 0.02;
const poleOf = (out: 1 | -1, onGrip: number): Vector3 => new Vector3(
  out * (ARM_POLE.x + (GRIP_ELBOW_POLE.x - ARM_POLE.x) * onGrip), ARM_POLE.y * (1 - onGrip), ARM_POLE.z * (1 - onGrip));

/** A pole in the root's frame, turned toward the way that elbow points already. */
function keptPole(ways: ElbowWays, joints: Joints, s: "R" | "L", pole: Vector3): Vector3 {
  const root = joints.root.getWorldMatrix();
  return Vector3.TransformNormal(keepWay(ways, joints, s, Vector3.TransformNormal(pole, root)), Matrix.Invert(root));
}

/** An arm to a hand that stays exactly where it is (`at` and `turn` in the world): only the elbow finds a clear way. */
function holdStill(
  joints: Joints, body: Look["body"], s: "R" | "L", at: Vector3, turn: Quaternion, pole: Vector3, blade: "held" | "gripped" | null,
  onGrip: number,
): void {
  const upper = joints[`upper_arm.${s}`], bones = armBones(joints, s);
  upper.computeWorldMatrix(true);
  shoulderAt.copyFrom(upper.getAbsolutePosition());
  poleAt.copyFrom(pole);
  Vector3.Up().applyRotationQuaternionToRef(turn, bladeWay);
  if (blade === "held" && onGrip < 1) {
    const { x, y, z } = wristPole(shoulderAt, at, bones, poleAt, bladeWay, upper);
    poleAt.set(x, y, z);
  }
  const reach = reachSwivel(shoulderAt, at, bones, poleAt, clearanceOf(joints, body), blade && bladeWay);
  elbowAt.set(reach.elbow.x, reach.elbow.y, reach.elbow.z);
  aimArm(joints, s, shoulderAt, elbowAt, at, turn);
}

function aimArm(joints: Joints, s: "R" | "L", shoulder: Vector3, elbow: Vector3, hand: Vector3, turn: Quaternion): void {
  aimBone(joints[`upper_arm.${s}`], shoulder, elbow);
  aimBone(joints[`forearm.${s}`], elbow, hand);
  turnInParent(joints[`hand.${s}`], turn);
}

export interface ArmTarget { at: Vector3; turn: Quaternion; pole: Vec3; blade: BladeReach | null }

const GRIP_ELBOW_POLE: Vec3 = { x: 1, y: 0, z: 0 };
const SETTLE_PASSES = 3;
const SETTLED_M = 0.002;
const offTarget = new Vector3(), hilt = new Vector3(), missed = new Vector3();

export function holdHilt(
  at: Vector3, reachMain: (at: Vector3) => Vector3, offAt: (got: Vector3, out: Vector3) => Vector3,
  reachOff: (at: Vector3) => Vector3,
): void {
  hilt.copyFrom(at);
  let got = reachMain(hilt);
  for (let pass = 0; ; pass++) {
    offAt(got, offTarget);
    reachOff(offTarget).subtractToRef(offTarget, missed);
    if (pass === SETTLE_PASSES || missed.length() < SETTLED_M) return;
    got = reachMain(hilt.addInPlace(missed));
  }
}

const bladeDir = new Vector3(), fromRoot = new Matrix(), blendTurn = new Quaternion();
const mainGot = new Vector3(), offGot = new Vector3();
const freeArms = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
const ends = (s: "R" | "L") => [`forearm.${s}`, `hand.${s}`] as const;

function inRoot(joints: Joints, bone: JointName, out: Vector3): Vector3 {
  joints.root.getWorldMatrix().invertToRef(fromRoot);
  return Vector3.TransformCoordinatesToRef(joints[bone].getAbsolutePosition(), fromRoot, out);
}

function placeArm(joints: Joints, s: "R" | "L", worldElbow: Vector3, worldHand: Vector3, holding: Quaternion): void {
  const upper = joints[`upper_arm.${s}`], fore = joints[`forearm.${s}`];
  aimBone(upper, upper.getAbsolutePosition(), worldElbow);
  aimBone(fore, fore.computeWorldMatrix(true).getTranslation(), worldHand);
  joints.root.absoluteRotationQuaternion.multiplyToRef(holding, want);
  turnInParent(joints[`hand.${s}`], want);
}

export function reachBoth(
  joints: Joints, body: Look["body"], side: 1 | -1, main: ArmTarget, off: ArmTarget, onGrip: number, clear = true,
  gripClear: Clear = clear,
): void {
  const swordSide = side === 1 ? "R" : "L", offSide = side === 1 ? "L" : "R";
  if (onGrip < 1) {
    reachWith(joints, body, swordSide, main.at, main.turn, main.pole, main.blade, clear);
    reachWith(joints, body, offSide, off.at, off.turn, off.pole, off.blade, clear);
    if (onGrip <= 0) return;
    [...ends(swordSide), ...ends(offSide)].forEach((j, k) => freeArms[k]!.copyFrom(joints[j].getAbsolutePosition()));
  }
  const pole = (s: 1 | -1) => ({ x: s * GRIP_ELBOW_POLE.x, y: GRIP_ELBOW_POLE.y, z: GRIP_ELBOW_POLE.z });
  up.applyRotationQuaternionToRef(main.turn, bladeDir).scaleInPlace(OFF_GRIP_M);
  if (gripClear && main.blade) hiltClear(joints, body, swordSide, main);
  holdHilt(main.at, (at) => {
    reachWith(joints, body, swordSide, at, main.turn, pole(side), main.blade, gripClear, true);
    return inRoot(joints, `hand.${swordSide}`, mainGot);
  }, (got, out) => got.subtractToRef(bladeDir, out), (at) => {
    reachWith(joints, body, offSide, at, main.turn, pole(-side as 1 | -1), main.blade, gripClear, true);
    return inRoot(joints, `hand.${offSide}`, offGot);
  });
  if (onGrip >= 1) return;
  for (const [k, s] of [[0, swordSide], [2, offSide]] as const) {
    const [elbow, hand] = ends(s).map((j) => joints[j].getAbsolutePosition().clone());
    Quaternion.SlerpToRef(s === swordSide ? main.turn : off.turn, main.turn, onGrip, blendTurn);
    placeArm(joints, s, Vector3.Lerp(freeArms[k]!, elbow!, onGrip), Vector3.Lerp(freeArms[k + 1]!, hand!, onGrip),
      blendTurn);
  }
}

const hiltAt = new Vector3(), hiltWay = new Vector3(), toRoot = new Matrix();
/** How deep (m) a blade held in both hands may lie on the body (on a shoulder, along the chest) before the hilt gives way. */
const HILT_SINK_M = 0.06;

/** The hilt (in the root's frame, into `hiltAt`) moved so the blade held in both hands clears the body. */
function hiltClear(joints: Joints, body: Look["body"], swordSide: "R" | "L", main: ArmTarget): void {
  for (const j of ["root", "hips", "spine", "chest"] as const) joints[j].computeWorldMatrix(true);
  const root = joints.root.getWorldMatrix(), upper = joints[`upper_arm.${swordSide}`];
  upper.computeWorldMatrix(true);
  Vector3.TransformCoordinatesToRef(main.at, root, hiltAt);
  joints.root.absoluteRotationQuaternion.multiplyToRef(main.turn, want);
  Vector3.Up().applyRotationQuaternionToRef(want, hiltWay);
  clearHilt(upper.getAbsolutePosition(), hiltAt, armBones(joints, swordSide), clearanceOf(joints, body),
    { ...main.blade!, halfM: main.blade!.halfM - HILT_SINK_M, way: hiltWay });
  root.invertToRef(toRoot);
  Vector3.TransformCoordinatesToRef(hiltAt, toRoot, main.at);
}

const headAt = new Vector3(), headVel = new Vector3(), headTurn = new Quaternion();
const localDown = new Vector3(), localAccel = new Vector3();
/** A longer gap than this (s) is a pause or a jump in place: the hair starts again from still. */
const HAIR_GAP_TIME = 0.1;

function swing(p: PersonDrawing, joints: Joints, dt: number): void {
  joints.neck.computeWorldMatrix(true);
  joints.head.computeWorldMatrix(true);
  headAt.copyFrom(joints.head.getAbsolutePosition());
  const hair = p.hair;
  if (!hair.at || dt <= 0 || dt > HAIR_GAP_TIME) {
    hair.at = headAt.clone();
    hair.vel.setAll(0);
    return;
  }
  headAt.subtractToRef(hair.at, headVel).scaleInPlace(1 / dt);
  headVel.subtractToRef(hair.vel, localAccel).scaleInPlace(1 / dt);
  hair.at.copyFrom(headAt);
  hair.vel.copyFrom(headVel);
  Quaternion.InverseToRef(joints.head.absoluteRotationQuaternion, headTurn);
  down.applyRotationQuaternionToRef(headTurn, localDown);
  localAccel.applyRotationQuaternionToRef(headTurn, localAccel);
  hair.sway = swayHair(hair.sway, localDown, localAccel, dt);
  joints.hair.rotation.set(hair.sway.x, 0, hair.sway.z);
}

function placeHeld(
  p: PersonDrawing, ctx: ArenaScene, e: Entity, model: PersonModel, side: 1 | -1, weapon: WeaponId | null,
  offWeapon: WeaponId | null, shield: ItemId | null,
): void {
  const grip = (s: 1 | -1) => model.joints[s === 1 ? "grip.R" : "grip.L"], moved = side !== p.bladeSide;
  // Each blade stays in its hand: rebuilt, it would draw bare for a frame (new materials, the art's texture).
  if (moved) [p.blade, p.offBlade] = [p.offBlade, p.blade];
  if (weapon !== (p.blade?.weapon ?? null)) {
    dropBlade(p.blade);
    p.blade = weapon && holdBlade(ctx, e, grip(side), weapon, 0);
  }
  if (offWeapon !== (p.offBlade?.weapon ?? null)) {
    dropBlade(p.offBlade);
    p.offBlade = offWeapon && holdBlade(ctx, e, grip(-side as 1 | -1), offWeapon, 0);
  }
  if (moved || shield !== (p.shield?.item ?? null)) {
    dropShield(p.shield);
    p.shield = shield && holdShield(ctx, grip(-side as 1 | -1), shield);
  }
  p.bladeSide = side;
}
