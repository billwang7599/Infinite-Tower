import { Body, damp, dampFactor, Enemy, Giant, giantMove, Health, wrapAngle } from "@infinite-tower/shared";
import { fighter } from "../../battle/battle.js";
import { breathOf, easePace, flashMaterials } from "../shape.js";
import { buildWarden, CORE_BASE, disposeWarden, GLOW_BASE, type WardenModel } from "./model.js";
import { wardenPose, type WardenPose } from "./pose.js";

const BREATH = { time: 4.5, scale: 0.012 };
/** A broken leg's stone, darker and cracked. */
const BROKEN_SHADE = 0.6;
/** A stride of its legs per meter walked. */
const GAIT_PER_M = 1.1;

export const wardenVisual = fighter<WardenModel>("enemy", {
  spawn(ctx, world, e, node) {
    const enemy = world.require(e, Enemy);
    return buildWarden(ctx, e, node, enemy.def, enemy.yaw);
  },
  dispose: disposeWarden,
  frame(v, world, e, dt) {
    const enemy = world.require(e, Enemy), health = world.require(e, Health), body = world.require(e, Body);
    const giant = world.require(e, Giant), move = giantMove(giant);
    v.clock += dt;
    const speed = v.pace = easePace(v.pace, Math.hypot(body.vel.x, body.vel.z), dt);
    v.visualYaw += wrapAngle(enemy.yaw - v.visualYaw) * dampFactor(6, dt);
    v.root.rotation.y = v.visualYaw;

    const state = health.hp > 0 ? enemy.state : "dead";
    const windup = move ? (giant.again && move.again ? move.again.windup : move.windup) : 0;
    const pose = wardenPose({
      state, stateTime: enemy.stateTime, move: move?.id ?? null, windup, recover: move?.recover ?? 0,
      duration: enemy.duration, raging: health.hp / health.max < giant.def.rage.belowHpShare,
    });
    // Walking: its legs swing, a limp on a broken one.
    v.gait += dt * speed * GAIT_PER_M * 2;
    const stride = Math.min(0.45, speed * 0.3) * (1 - pose.kneel);
    const swings = v.legs.map((leg, i) => {
      const brokenLeg = giant.broken[i] === true;
      if (brokenLeg) leg.stone.diffuseColor.copyFrom(leg.base).scaleInPlace(BROKEN_SHADE);
      return Math.sin(v.gait + i * Math.PI) * stride * (brokenLeg ? 0.5 : 1);
    });
    applyPose(v, pose, swings, dt);
    const fistGone = giant.def.parts.some((p, i) => p.id === "fist" && giant.broken[i]);
    v.fist.setEnabled(!fistGone);
    v.fistStump.setEnabled(fistGone);

    const breath = breathOf(v.clock, BREATH.time) * BREATH.scale;
    v.torso.scaling.set(1 + breath, 1 + breath, 1 + breath);
    flashMaterials(v.materials, v.baseEmissive, health.flash);
    const pulse = 0.85 + 0.15 * Math.sin(v.clock * 2.2);
    const lit = (0.6 + pose.glow) * pulse * (health.hp > 0 ? 1 : 0.2);
    v.glow.emissiveColor.set(GLOW_BASE.r * lit, GLOW_BASE.g * lit, GLOW_BASE.b * lit);
    v.core.emissiveColor.set(CORE_BASE.r * lit, CORE_BASE.g * lit, CORE_BASE.b * lit);
  },
});

export function applyPose(v: WardenModel, p: WardenPose, swings: number[], dt: number): void {
  const d = (from: number, to: number) => damp(from, to, p.rate, dt);
  v.hips.position.y = d(v.hips.position.y, p.hipsY);
  v.torso.rotation.x = d(v.torso.rotation.x, p.lean);
  v.torso.rotation.y = d(v.torso.rotation.y, -p.twist);
  v.rightShoulder.rotation.x = d(v.rightShoulder.rotation.x, p.rightArm);
  v.rightShoulder.rotation.z = d(v.rightShoulder.rotation.z, p.rightIn);
  v.leftShoulder.rotation.x = d(v.leftShoulder.rotation.x, p.leftArm);
  v.leftYaw.rotation.y = d(v.leftYaw.rotation.y, p.leftSwing);
  // Kneeling: thighs forward, shins back along the ground.
  const [left, right] = v.legs;
  left!.hip.rotation.x = d(left!.hip.rotation.x, p.leftLeg - 1.25 * p.kneel + swings[0]!);
  right!.hip.rotation.x = d(right!.hip.rotation.x, p.rightLeg - 1.25 * p.kneel + swings[1]!);
  left!.knee.rotation.x = d(left!.knee.rotation.x, Math.max(0, -p.leftLeg * 1.3) + 1.9 * p.kneel);
  right!.knee.rotation.x = d(right!.knee.rotation.x, Math.max(0, -p.rightLeg * 1.3) + 1.9 * p.kneel);
}
