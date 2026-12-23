import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import {
  Body, clamp, damp, dampFactor, Enemy, gripOf, guardOf, Health, itemDef, smoothstep, weaponItemIn,
  Wielder, wrapAngle, type SwingData, type Vec3,
} from "@infinite-tower/shared";
import { blocking } from "@infinite-tower/shared/fight";
import { poseArm } from "../../battle/arm.js";
import {
  BLADE_FROM_M, bladeEdge, cueBlade, dropCue, dropShield, holdingOf, holdShield, showCue, type BladeCue,
  type HeldShield,
} from "../../battle/blade.js";
import { fighter } from "../../battle/battle.js";
import { grippedClipPose } from "../../battle/clips/clip.js";
import { FLINCH, flinchOf, NO_FLINCH, type Flinch } from "../../battle/flinch.js";
import { heldSwing, swingHeld, type Swung } from "../../battle/impact.js";
import { GUARD_SHIFT, guardShiftTime, holdHilt } from "../../battle/person/animation.js";
import { drawnStep, easeGrip } from "../../battle/person/pose.js";
import type { ArenaScene } from "../../battle/scene.js";
import { buildSlash, placeSlash, trailKindOf, type Slash } from "../../battle/slash.js";
import {
  motionOf, strokeOf, WEAPON_LOOKS, wayCut, type WeaponLook, type WeaponMotion,
} from "../../battle/weapons.js";
import {
  buildKobold, disposeKobold, OFF_GRIP_M, SWORDSMAN_BUILD, type KoboldBuild, type KoboldModel,
} from "./model.js";
import { koboldFromClip } from "./clip.js";
import { koboldHeld } from "./held.js";
import { reactionAt } from "../../battle/clips/reactions.js";
import { koboldPose } from "./pose.js";
import { DANGER_LOOK, overlayDanger } from "../../battle/danger.js";
import { burstLook } from "../../battle/burstLook.js";

/** Its free hand's reach at you as it means a danger swing: out ahead at its snout's height. */
const KOBOLD_DANGER_REACH = { x: -0.34, y: 1.0, z: 0.5 };
/** Its legs splay this far (rad) out to the sides as it means a danger swing: a wide stance, plain from the front. */
const DANGER_SPLAY_RAD = 0.38;
const DANGER_SINK_M = 0.04;
import { breathOf, easePace, flashMaterials } from "../shape.js";

const HEAD_COUNTER = 0.6;
const TAIL_TRAIL = 0.8;
const IDLE = { breathTime: 2.4, breathScale: 0.03, tailTime: 3.1, tailRad: 0.12 };
const bladeDir = new Vector3(), handTarget = new Vector3(), offTarget = new Vector3(), gripAt = new Vector3();
const mainFree = new Vector3(), offFree = new Vector3(), offAt = new Vector3(), offTurn = new Quaternion();
const UNTURNED = Quaternion.Identity();
const SWINGING: readonly string[] = ["weapon", "weaponRecover", "weaponWindup"];

type KoboldNodes = KoboldModel & {
  ctx: ArenaScene; clock: number; blade: Quaternion; handAt: Vector3 | null; motion: WeaponMotion;
  look: WeaponLook | null; cue: BladeCue | null;
  offOnGrip: number | null;
  slash: Slash;
  drawnSwing: Swung | null;
  /** Where the hand and blade were as a clip's swing began. */
  clipFrom: { swing: SwingData; hand: Vector3; blade: Quaternion } | null;
  guardRaised: number;
  /** How long its guard has been up (s). */
  guardTime: number;
  shield: HeldShield | null;
  /** The flinch laid over the chest's bend last frame, taken off before it eases (flinch.ts). */
  flinch: Flinch;
};

export const koboldVisual = (build: KoboldBuild) => fighter<KoboldNodes>("enemy", {
  spawn(ctx, world, e, node) {
    const enemy = world.require(e, Enemy), wielder = world.require(e, Wielder), held = weaponItemIn(wielder.hands);
    const look = held && WEAPON_LOOKS[held];
    const model = buildKobold(ctx, e, node, enemy.def, enemy.yaw, look, wielder.armReachM, build);
    const shield = [wielder.hands.rightHand, wielder.hands.leftHand].find((item) => item && itemDef(item).shield);
    // Empty-handed, its hand still moves like a sword's.
    return {
      ...model, ctx, clock: 0, blade: new Quaternion(), handAt: null,
      motion: motionOf(held), look,
      cue: look ? cueBlade(ctx.scene, model.swordArm.hand, look) : null, offOnGrip: null,
      slash: buildSlash(ctx.scene, `${e}`, ctx.materials.slashFx), drawnSwing: null, clipFrom: null, guardRaised: 0, guardTime: 0, flinch: NO_FLINCH,
      shield: shield ? holdShield(ctx, model.offArm.hand, shield) : null,
    };
  },
  dispose(nodes) {
    dropCue(nodes.cue);
    dropShield(nodes.shield);
    nodes.slash.mesh.dispose();
    disposeKobold(nodes);
  },
  frame(nodes, world, e, dt) {
    const enemy = world.require(e, Enemy), health = world.require(e, Health), body = world.require(e, Body);
    const speed = nodes.pace = easePace(nodes.pace, Math.hypot(body.vel.x, body.vel.z), dt);
    nodes.visualYaw += wrapAngle(enemy.yaw - nodes.visualYaw) * dampFactor(15, dt);
    nodes.root.rotation.y = nodes.visualYaw;
    nodes.gait += dt * speed * 3;
    const amp = Math.min(0.7, speed * 0.25);
    nodes.legs[0].rotation.x = Math.sin(nodes.gait) * amp;
    nodes.legs[1].rotation.x = -Math.sin(nodes.gait) * amp;

    const { swing, hands } = world.require(e, Wielder), stop = nodes.ctx.hitStops.get(e);
    const shown = nodes.drawnSwing = heldSwing(stop, swing && { swing, step: drawnStep(swing, nodes.ctx.battle.blend.alpha) },
      nodes.drawnSwing);
    const drawn = shown && { ...shown.swing, step: shown.step }, poseDt = swingHeld(stop) ? 0 : dt;
    const t = enemy.stateTime, k = enemy.duration > 0 ? Math.min(1, t / enemy.duration) : 1;
    const cut = wayCut(drawn?.way ?? "tb", true);
    // A broken guard (wear.ts) reels in a daze, open, until the blow or its time ends it.
    const state = health.hp <= 0 ? "dead" : drawn && !swing ? "weapon"
      : health.guardBroken > 0 ? "stunned" : enemy.state;
    const guard = guardOf(hands), up = !!guard && health.hp > 0 && blocking(world, e);
    const raiseBy = guard ? (up ? poseDt : -poseDt) / guardShiftTime(guard.guard) : 0;
    nodes.guardRaised = clamp(nodes.guardRaised + raiseBy, 0, 1);
    const guardShare = smoothstep(0, 1, nodes.guardRaised), onGrip = smoothstep(0, 1, nodes.offOnGrip ?? 0);
    nodes.guardTime = up ? nodes.guardTime + poseDt : 0;
    const pose = koboldPose(state, t, k, cut, nodes.motion,
      drawn ? strokeOf(drawn) : null, nodes.motion.held(wayCut("tb", true)), drawn?.attack === "heavy",
      guard && { kind: guard.kind, raised: guardShare }, onGrip);
    const clip = drawn && SWINGING.includes(state) ? grippedClipPose(drawn, 1, 1, onGrip) : null;
    if (clip && drawn) koboldFromClip(pose, clip, nodes, drawn.way, onGrip);
    koboldHeld(pose, {
      state, t, k, guard: guardShare, shield: guard?.kind === "shield", guardTime: nodes.guardTime,
      guardShiftTime: guard ? guardShiftTime(guard.guard) : GUARD_SHIFT.time,
      onGrip, reaction: reactionAt(nodes.ctx, e, poseDt),
    });
    // Its danger swing: the blade far back and shaking, its free hand out at you, leaning back (battle/danger.ts).
    const danger = overlayDanger(pose, drawn, true, nodes.clock, KOBOLD_DANGER_REACH, onGrip > 0.5);
    // Splayed, its feet would lift: it sinks as far.
    if (danger > 0) {
      Object.assign(pose, { bladeExact: false, lean: pose.lean - DANGER_LOOK.leanRad * danger,
        yOff: pose.yOff - DANGER_SINK_M * danger });
    }
    nodes.legs.forEach((leg, i) => {
      leg.rotation.z = damp(leg.rotation.z, (i ? 1 : -1) * DANGER_SPLAY_RAD * danger, 12, poseDt);
    });
    nodes.hips.rotation.y = damp(nodes.hips.rotation.y, pose.hipTwist, 14, poseDt);
    nodes.chest.rotation.y = damp(nodes.chest.rotation.y, pose.twist, 14, poseDt);
    // Struck, the chest gives away from the blow and the head snaps a little further, over its own pose.
    const flinch = health.hp > 0 ? flinchOf(nodes.ctx.impacts?.get(e), nodes.visualYaw) : NO_FLINCH;
    nodes.chest.rotation.x = damp(nodes.chest.rotation.x + nodes.flinch.backRad, pose.bend, 12, poseDt) - flinch.backRad;
    nodes.chest.rotation.z = -flinch.rollRad;
    nodes.flinch = flinch;
    nodes.head.rotation.y = -nodes.chest.rotation.y * HEAD_COUNTER;
    nodes.head.rotation.x = -flinch.backRad * FLINCH.headShare;
    nodes.head.rotation.z = -flinch.rollRad * FLINCH.headShare;
    nodes.clock += dt;
    nodes.tail.rotation.y = -nodes.hips.rotation.y * TAIL_TRAIL + Math.sin(nodes.gait) * amp * 0.4
      + breathOf(nodes.clock, IDLE.tailTime) * IDLE.tailRad;
    const breath = breathOf(nodes.clock, IDLE.breathTime) * IDLE.breathScale;
    nodes.torso.scaling.set(1 + breath, 1, 1 + breath);

    const hand = nodes.swordArm.hand;
    holdingOf(pose.blade, pose.edge, nodes.blade);
    hand.rotationQuaternion ??= nodes.blade.clone();
    handTarget.set(pose.hand.x, pose.hand.y, pose.hand.z);
    nodes.handAt ??= handTarget.clone();
    // A clip takes over from wherever the eased hand was as its swing began, so it never snaps onto the clip.
    const from = clip && shown ? nodes.clipFrom?.swing === shown.swing ? nodes.clipFrom : nodes.clipFrom = {
      swing: shown.swing, hand: nodes.handAt.clone(), blade: hand.rotationQuaternion.clone(),
    } : nodes.clipFrom = null;
    if (from && clip) {
      Quaternion.SlerpToRef(from.blade, nodes.blade, clip.set, hand.rotationQuaternion);
      Vector3.LerpToRef(from.hand, handTarget, clip.set, nodes.handAt);
    } else {
      Quaternion.SlerpToRef(hand.rotationQuaternion, nodes.blade, pose.bladeExact ? 1 : dampFactor(18, poseDt),
        hand.rotationQuaternion);
      Vector3.LerpToRef(nodes.handAt, handTarget, pose.bladeExact ? 1 : dampFactor(20, poseDt), nodes.handAt);
    }
    offTarget.set(pose.offHand.x, pose.offHand.y, pose.offHand.z - Math.sin(nodes.gait) * amp * 0.25);
    const offHolding = nodes.offArm.hand.rotationQuaternion ??= new Quaternion();
    if (pose.off) holdingOf(pose.off.blade, pose.off.edge, offHolding);
    else offHolding.copyFrom(UNTURNED);
    const gripped = health.hp > 0 && gripOf(hands) === "two";
    nodes.offOnGrip = nodes.offOnGrip === null ? +gripped : easeGrip(nodes.offOnGrip, gripped, poseDt,
      guard ? guardShiftTime(guard.guard) : GUARD_SHIFT.time);
    reachKobold(nodes, nodes.handAt, offTarget, nodes.look, smoothstep(0, 1, nodes.offOnGrip) * (1 - guardShare));
    const live = health.hp > 0 ? swing : null;
    if (nodes.cue) showCue(nodes.cue, live);
    const burst = drawn && health.hp > 0 ? burstLook(drawn, drawn.step) : null;
    nodes.model.rotation.x = damp(nodes.model.rotation.x, pose.lean + (burst?.lean ?? 0), 10, poseDt);
    nodes.model.rotation.z = damp(nodes.model.rotation.z, pose.roll, pose.rollRate, poseDt);
    nodes.model.position.y = burst?.leapM ? pose.yOff + burst.leapM
      : damp(nodes.model.position.y, pose.yOff, 8, poseDt);

    placeSlash(nodes.slash, nodes.motion.trail(live), nodes.look && bladeEdge(hand, nodes.look), dt, trailKindOf(live));

    nodes.stars.setEnabled(pose.stars);
    if (pose.stars) nodes.stars.rotation.y += dt * 5;

    flashMaterials(nodes.materials, nodes.baseEmissive, health.flash);
  },
});

export function reachKobold(
  m: KoboldModel, hand: Vec3, offHand: Vec3, look: WeaponLook | null, onGrip = 0,
): void {
  const held = m.swordArm.hand, off = m.offArm;
  const blade = look && { fromM: BLADE_FROM_M, toM: BLADE_FROM_M + look.blade.lengthM, halfM: look.blade.widthM / 2 };
  const turn = onGrip > 0 ? held.rotationQuaternion : null;
  if (!turn || onGrip < 1) {
    poseArm(m.swordArm, hand, blade);
    poseArm(off, offHand);
    if (!turn) return;
    mainFree.copyFrom(held.position);
    offFree.copyFrom(off.hand.position);
  }
  Vector3.Up().applyRotationQuaternionToRef(turn, bladeDir).scaleInPlace(OFF_GRIP_M);
  Quaternion.SlerpToRef(off.hand.rotationQuaternion ?? UNTURNED, turn, onGrip, offTurn);
  (off.hand.rotationQuaternion ??= new Quaternion()).copyFrom(offTurn);
  holdHilt(gripAt.set(hand.x, hand.y, hand.z), (at) => {
    poseArm(m.swordArm, at, blade);
    return held.position;
  }, (got, out) => got.subtractToRef(bladeDir, out), (at) => {
    poseArm(off, at);
    return off.hand.position;
  });
  if (onGrip >= 1) return;
  poseArm(m.swordArm, Vector3.LerpToRef(mainFree, held.position, onGrip, gripAt), blade);
  poseArm(off, Vector3.LerpToRef(offFree, off.hand.position, onGrip, offAt));
}

export const koboldSwordsmanVisual = koboldVisual(SWORDSMAN_BUILD);
