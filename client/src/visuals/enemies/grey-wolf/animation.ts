import { Body, clamp, damp, dampFactor, Enemy, Health, PounceAttack, wrapAngle } from "@infinite-tower/shared";
import { fighter } from "../../battle/battle.js";
import type { ArenaScene } from "../../battle/scene.js";
import { buildWolf, disposeWolf, WOLF_HIPS, WOLF_LEG, WOLF_MUZZLE, type WolfModel, type WolfCoat } from "./model.js";
import { roomShift, standBack } from "../snoutRoom.js";
import { wolfPose } from "./pose.js";
import { breathOf, easePace, flashMaterials, flashOver, flickOf, holdLeg } from "../shape.js";
import { blowOf, feelBlow } from "../flinch.js";
import { hipHeight, plantLeg, STRIDE_RAD_PER_M, strideTurn } from "../stride.js";

const LEG_PHASE = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5] as const;
const IDLE = { breathTime: 1.4, breathScale: 0.035, earEveryTime: 2.6, earRad: 0.45, sniffTime: 0.23 };
/** The walk's swing: as wide as keeps a stance foot still at any speed (stride.ts), less as it starts off. */
const WALK_SWING = 1 / ((WOLF_LEG.fore.thigh + WOLF_LEG.fore.lower) * STRIDE_RAD_PER_M);
const STEP_LIFT_M = 0.07;

type WolfDrawing = WolfModel & { arena: ArenaScene };

export const wolfVisualIn = (coat?: WolfCoat) => fighter<WolfDrawing>("enemy", {
  spawn(ctx, world, e, node) {
    const enemy = world.require(e, Enemy);
    return { ...buildWolf(ctx, e, node, enemy.def, enemy.yaw, coat), arena: ctx };
  },
  dispose: disposeWolf,
  drawnShift: (nodes) => roomShift(nodes.visualYaw, nodes.room),
  frame(nodes, world, e, dt) {
    const enemy = world.require(e, Enemy), health = world.require(e, Health), body = world.require(e, Body);
    nodes.clock += dt;

    nodes.visualYaw += wrapAngle(enemy.yaw - nodes.visualYaw) * dampFactor(18, dt);
    nodes.root.rotation.y = nodes.visualYaw;

    const alive = health.hp > 0, state = alive ? enemy.state : "dead", down = alive && health.guardBroken > 0;
    const pose = wolfPose(state, enemy.stateTime, world.get(e, PounceAttack)?.def, enemy.duration, down);
    // Someone right in front: the model stands back so its snout stops at their body (snoutRoom.ts), and its legs
    // don't walk on the spot while it does.
    const zEase = damp(nodes.model.position.z + nodes.room, pose.zOff, 14, dt);
    const back = standBack(world, e, WOLF_MUZZLE, nodes.visualYaw, nodes.head.rotation.x, nodes.model.rotation.x, zEase, nodes.room, dt);
    nodes.room = back.room;
    const speed = nodes.pace = easePace(nodes.pace, Math.max(0, Math.hypot(body.vel.x, body.vel.z) - back.backSpeed), dt);
    // Circling, it walks side-on with its head turned to you, not crabbing sideways on legs that swing fore and aft.
    const free = state === "approach" || state === "pounceHop";
    nodes.turn = damp(nodes.turn, free ? strideTurn(body.vel, nodes.visualYaw, speed) : 0, 6, dt);
    const along = speed > 0.05 ? Math.cos(Math.atan2(body.vel.x, body.vel.z) - nodes.visualYaw - nodes.turn) : 0;
    nodes.gait += dt * speed * along * STRIDE_RAD_PER_M;
    const swing = WALK_SWING * clamp(speed / 0.6, 0, 1) * Math.abs(along);

    feelBlow(nodes.flinch, alive ? blowOf(nodes.arena.impacts.get(e)) : null, nodes.visualYaw, dt);
    const fl = nodes.flinch;

    const breath = breathOf(nodes.clock, IDLE.breathTime) * IDLE.breathScale * (state === "pounceRecover" ? 2.5 : 1);
    nodes.trunk.scaling.set(1 + breath, 1 + breath, damp(nodes.trunk.scaling.z, pose.stretch, 16, dt));
    nodes.ruff.scaling.y = damp(nodes.ruff.scaling.y, 1 + pose.hackles * 0.9, 14, dt);
    nodes.ears.forEach((ear, i) => {
      const flick = -IDLE.earRad * flickOf(nodes.clock + i * 1.1, IDLE.earEveryTime);
      ear.rotation.x = damp(ear.rotation.x, pose.earsBack > 0.05 ? pose.earsBack * 1.2 : flick, 18, dt);
    });
    // At rest it sniffs and looks about a little.
    const idle = state === "approach" ? Math.max(0, 1 - speed / 1.5) : 0;
    const sniff = idle * Math.max(0, Math.sin(nodes.clock * 2 * Math.PI / IDLE.sniffTime)) * 0.05 * flickOf(nodes.clock, 3.1, 0.9);
    nodes.head.rotation.x = damp(nodes.head.rotation.x, pose.headPitch + sniff - fl.z * 0.45, 14, dt);
    nodes.head.rotation.y = damp(nodes.head.rotation.y, pose.headYaw - nodes.turn * 0.8 + fl.x * 0.5
      + idle * Math.sin(nodes.clock * 0.7) * 0.25, 12, dt);
    nodes.head.position.y = damp(nodes.head.position.y, 1.0 - pose.headDrop, 12, dt);
    nodes.jaw.rotation.x = damp(nodes.jaw.rotation.x, pose.jaw + Math.abs(fl.z) * 0.3, 20, dt);
    // The tail lags the body: it trails a blow's whip and sways when it stands.
    nodes.tail.rotation.x = damp(nodes.tail.rotation.x, pose.tail + Math.sin(nodes.clock * 3) * 0.08, 8, dt);
    nodes.tail.rotation.y = damp(nodes.tail.rotation.y, -fl.x * 0.6 - nodes.turn * 0.3 + Math.sin(nodes.clock * 2.2) * 0.15 * idle, 7, dt);
    nodes.model.rotation.y = nodes.turn;
    nodes.model.rotation.x = damp(nodes.model.rotation.x, pose.lean + fl.z * 0.22, 12, dt);
    nodes.model.rotation.z = damp(nodes.model.rotation.z, pose.roll - fl.x * 0.3, pose.rollRate, dt);
    nodes.ground = damp(nodes.ground, -pose.crouch, 10, dt);
    const bob = Math.abs(Math.sin(nodes.gait)) * 0.03 * Math.min(1, speed / 3);
    nodes.model.position.set(
      Math.sin(nodes.clock * 70) * pose.tremble + fl.x * 0.06, nodes.ground + bob + pose.lift,
      zEase - nodes.room + fl.z * 0.06,
    );

    // Legs: each swings as walked or held, and bends at the knee so its paw stays on the ground (stride.ts).
    const planted = pose.lift < 0.03 && state !== "dead" && !down;
    const lean = nodes.model.rotation.x, roll = nodes.model.rotation.z;
    for (let i = 0; i < 4; i++) {
      const leg = nodes.legs[i]!, fore = i < 2, side = i % 2 === 0 ? -1 : 1, phase = nodes.gait + LEG_PHASE[i]!;
      const theta = holdLeg(nodes.legHolds[i]!, pose.legs[i], Math.sin(phase) * swing, dt);
      leg.rotation.z = damp(leg.rotation.z, side * -pose.splay[fore ? 0 : 1], 16, dt);
      const { thigh, lower } = fore ? WOLF_LEG.fore : WOLF_LEG.hind;
      if (!planted) {
        leg.rotation.x = theta;
        nodes.knees[i]!.rotation.x = damp(nodes.knees[i]!.rotation.x, fore ? -0.35 : 0.35, 12, dt);
        continue;
      }
      // A walking leg lifts its paw as it swings forward.
      const lift = Math.max(0, -Math.cos(phase)) * STEP_LIFT_M * clamp(speed / 1.2, 0, 1);
      const hip = WOLF_HIPS[i]!, h = hipHeight({ x: hip.x, y: WOLF_LEG.hipY, z: hip.z }, nodes.model.position.y, lean, roll);
      const bend = plantLeg(h - lift, theta + lean, Math.abs(leg.rotation.z), thigh, lower, WOLF_LEG.foot, fore);
      leg.rotation.x = bend.hip - lean;
      nodes.knees[i]!.rotation.x = bend.knee;
    }

    flashMaterials(nodes.materials, nodes.baseEmissive, health.flash);
    const { glow } = pose, { eyes } = nodes;
    if (glow > 0) {
      eyes.emissiveColor.set(1.6 * glow, 1.0 * glow, 0.2 * glow);
      flashOver(eyes.emissiveColor, health.flash);
    }
  },
});

export const wolfVisual = wolfVisualIn();
