import { Body, damp, dampFactor, Enemy, Health, SlamAttack, wrapAngle } from "@infinite-tower/shared";
import { fighter } from "../../battle/battle.js";
import type { ArenaScene } from "../../battle/scene.js";
import { buildLurker, disposeLurker, LURKER_MUZZLE, type LurkerModel, type LurkerCoat } from "./model.js";
import { lurkerPose } from "./pose.js";
import { breathOf, easePace, flashMaterials, flashOver } from "../shape.js";
import { roomShift, standBack } from "../snoutRoom.js";
import { blowOf, feelBlow } from "../flinch.js";

const IDLE = { breathTime: 3.2, breathScale: 0.035 };

type LurkerDrawing = LurkerModel & { arena: ArenaScene };

export const lurkerVisualIn = (coat?: LurkerCoat) => fighter<LurkerDrawing>("enemy", {
  spawn(ctx, world, e, node) {
    const enemy = world.require(e, Enemy);
    return { ...buildLurker(ctx, e, node, enemy.def, enemy.yaw, coat), arena: ctx };
  },
  dispose: disposeLurker,
  drawnShift: (nodes) => roomShift(nodes.visualYaw, nodes.room),
  frame(nodes, world, e, dt) {
    const enemy = world.require(e, Enemy), health = world.require(e, Health), body = world.require(e, Body);
    nodes.clock += dt;

    nodes.visualYaw += wrapAngle(enemy.yaw - nodes.visualYaw) * dampFactor(10, dt);
    nodes.root.rotation.y = nodes.visualYaw;

    const alive = health.hp > 0, state = alive ? enemy.state : "dead";
    const slam = world.get(e, SlamAttack);
    const pose = lurkerPose(state, enemy.stateTime, slam?.def, slam?.danger, enemy.duration, alive && health.guardBroken > 0);
    // Its head and jaws reach far past the ball the fight keeps apart: pressed to you, the whole model stands back
    // so its snout stops at your body instead of swallowing you and the camera behind you (snoutRoom.ts).
    const back = standBack(world, e, LURKER_MUZZLE, nodes.visualYaw + (state === "sweep" ? 0 : nodes.spin),
      nodes.head.rotation.x, nodes.model.rotation.x, 0, nodes.room, dt);
    nodes.room = back.room;
    const speed = nodes.pace = easePace(nodes.pace, Math.max(0, Math.hypot(body.vel.x, body.vel.z) - back.backSpeed), dt);

    feelBlow(nodes.flinch, alive ? blowOf(nodes.arena.impacts.get(e)) : null, nodes.visualYaw, dt);
    const fl = nodes.flinch;

    nodes.gait += dt * speed * 2.4;
    const amp = Math.min(0.6, speed * 0.3);
    nodes.arms.forEach((arm, i) => {
      const walk = Math.sin(nodes.gait + i * Math.PI) * amp, side = i === 0 ? -1 : 1;
      arm.rotation.x = damp(arm.rotation.x, -(pose.arms + pose.armUp[i]!) + walk, 14, dt);
      // A blow from one side throws the arm on that side out a little.
      arm.rotation.z = damp(arm.rotation.z, side * pose.armOut[i]! + side * Math.max(0, side * fl.x) * 0.25, 14, dt);
    });

    nodes.spin = state === "sweep" ? pose.spin : damp(wrapAngle(nodes.spin), pose.spin, 12, dt);
    nodes.model.rotation.y = nodes.spin;
    nodes.model.rotation.x = damp(nodes.model.rotation.x, pose.lean + fl.z * 0.12, 10, dt);
    nodes.model.rotation.z = damp(nodes.model.rotation.z, pose.roll - fl.x * 0.14, state === "dead" ? 14 : 6, dt);
    nodes.head.rotation.x = damp(nodes.head.rotation.x, pose.headPitch - fl.z * 0.35, 10, dt);
    nodes.head.rotation.y = damp(nodes.head.rotation.y, pose.headYaw + fl.x * 0.4, 10, dt);
    nodes.jaw.rotation.x = damp(nodes.jaw.rotation.x, pose.jaw + Math.abs(fl.z) * 0.25, 14, dt);
    // The tail trails the body: it lags a turn and a blow, swaying on its own when still.
    nodes.tail.rotation.y = damp(nodes.tail.rotation.y, Math.sin(nodes.clock * 1.6) * 0.25 - fl.x * 0.4, 6, dt);
    const breath = breathOf(nodes.clock, IDLE.breathTime) * IDLE.breathScale;
    nodes.trunk.scaling.set(1 + breath, 1 + breath * 1.4, 1);
    const bob = Math.sin(nodes.clock * 1.3) * 0.03;
    nodes.model.position.x = Math.sin(nodes.clock * 60) * pose.tremble + fl.x * 0.05;
    nodes.model.position.z = -nodes.room + fl.z * 0.05;
    nodes.model.position.y = damp(nodes.model.position.y, -pose.sink + bob, state === "slam" ? 30 : 6, dt);

    flashMaterials(nodes.materials, nodes.baseEmissive, health.flash);
    const { glow } = pose, { eyes } = nodes;
    if (glow > 0) {
      eyes.emissiveColor.set(0.9 * glow, 1.3 * glow, 0.2 * glow);
      flashOver(eyes.emissiveColor, health.flash);
    }
  },
});

export const lurkerVisual = lurkerVisualIn();
