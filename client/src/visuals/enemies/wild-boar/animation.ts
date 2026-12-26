import { Body, ChargeAttack, damp, dampFactor, Enemy, Health, LungeAttack, wrapAngle } from "@infinite-tower/shared";
import { fighter } from "../../battle/battle.js";
import { BOAR_MUZZLE, buildBoar, disposeBoar, type BoarModel, type BoarCoat } from "./model.js";
import { roomShift, standBack } from "../snoutRoom.js";
import { boarPose } from "./pose.js";
import { breathOf, easePace, flashMaterials, flashOver, flickOf, holdLeg } from "../shape.js";

const LEG_PHASE = [0, Math.PI, Math.PI, 0] as const; // diagonal pairs move together
const IDLE = { breathTime: 1.9, breathScale: 0.03, earEveryTime: 3.1, earRad: 0.5, tailTime: 0.9, tailRad: 0.35 };

export const boarVisualIn = (coat?: BoarCoat) => fighter<BoarModel>("enemy", {
  spawn(ctx, world, e, node) {
    const enemy = world.require(e, Enemy);
    return buildBoar(ctx, e, node, enemy.def, enemy.yaw, coat);
  },
  dispose: disposeBoar,
  drawnShift: (nodes) => roomShift(nodes.visualYaw, nodes.room),
  frame(nodes, world, e, dt) {
    const enemy = world.require(e, Enemy), health = world.require(e, Health), body = world.require(e, Body);
    nodes.clock += dt;

    nodes.visualYaw += wrapAngle(enemy.yaw - nodes.visualYaw) * dampFactor(15, dt);
    nodes.root.rotation.y = nodes.visualYaw;

    const lunging = world.get(e, LungeAttack), lunge = lunging?.def, rush = world.get(e, ChargeAttack);
    const bristled = lunge?.bristle !== undefined && lunging!.wary >= lunge.bristle.reactTime;
    const pose = boarPose(
      health.hp > 0 ? enemy.state : "dead", enemy.stateTime, lunge, rush?.def, rush?.danger, health.guardBroken > 0,
      bristled,
    );
    // Someone right in front: the model stands back so its snout stops at their body (snoutRoom.ts), and its legs
    // don't walk on the spot while it does.
    const zEase = damp(nodes.model.position.z + nodes.room, pose.zOff, 14, dt);
    const back = standBack(world, e, BOAR_MUZZLE, nodes.visualYaw, nodes.head.rotation.x, nodes.model.rotation.x, zEase, nodes.room, dt);
    nodes.room = back.room;
    const speed = nodes.pace = easePace(nodes.pace, Math.max(0, Math.hypot(body.vel.x, body.vel.z) - back.backSpeed), dt);
    nodes.gait += dt * speed * 2.2;
    const amp = Math.min(0.75, speed * 0.13);
    for (let i = 0; i < 4; i++) {
      nodes.legs[i]!.rotation.x = holdLeg(nodes.legHolds[i]!, pose.legs[i], Math.sin(nodes.gait + LEG_PHASE[i]!) * amp, dt);
    }
    const bob = Math.abs(Math.sin(nodes.gait)) * 0.05 * Math.min(1, speed / 3);

    const breath = breathOf(nodes.clock, IDLE.breathTime) * IDLE.breathScale;
    nodes.trunk.scaling.set(1 + breath, 1 + breath, 1);
    nodes.ears.forEach((ear, i) => {
      ear.rotation.z = (i ? -1 : 1) * IDLE.earRad * flickOf(nodes.clock + i * 0.4, IDLE.earEveryTime);
    });
    nodes.tail.rotation.z = Math.sin((2 * Math.PI * nodes.clock) / IDLE.tailTime) * IDLE.tailRad;
    nodes.head.rotation.x = damp(nodes.head.rotation.x, pose.headPitch, 14, dt);
    nodes.model.rotation.x = damp(nodes.model.rotation.x, pose.lean, 10, dt);
    nodes.model.rotation.z = damp(nodes.model.rotation.z, pose.roll, pose.rollRate, dt);
    nodes.model.position.set(
      Math.sin(nodes.clock * 70) * pose.tremble,
      damp(nodes.model.position.y - bob, pose.yOff, 8, dt) + bob,
      zEase - nodes.room,
    );

    nodes.stars.setEnabled(pose.stars);
    if (pose.stars) nodes.stars.rotation.y += dt * 5;

    flashMaterials(nodes.materials, nodes.baseEmissive, health.flash);
    const { glow } = pose, { eyes } = nodes;
    if (glow > 0) {
      eyes.emissiveColor.set(2.2 * glow, 0.3 * glow, 0.1 * glow);
      flashOver(eyes.emissiveColor, health.flash);
    }
  },
});

export const boarVisual = boarVisualIn();
