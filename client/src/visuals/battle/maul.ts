import { Body, Health, type Entity, type Vec3, type World } from "@infinite-tower/shared";
import { LocalPlayer } from "../../modes/components.js";
import { bitsFor } from "./fx/bits.js";
import { dangerBlow, materialOf } from "../../fight/bodies.js";
import { bitsOf } from "./fx/bodies.js";
import { DANGER_JOLT_SHARE, markHurt, JOLT_M, JOLT_MS, levelUnit, SPARK_UP_M } from "./impact.js";
import type { ArenaScene } from "./scene.js";

/** Bits knocked loose from the struck body, in its own colour (fx/bits.ts). */
export function spray(scene: ArenaScene, world: World, target: Entity, at: Vec3, way: Vec3, heavy: boolean): void {
  const colour = bitsOf(world, target);
  if (colour) scene.skills.fx.spray(bitsFor(materialOf(world, target), colour, heavy), at, way);
}

/**
 * A blow with no blade (a tusk, a bite, a rush, a stomp): the struck body jolted away from it, a mark where it
 * landed, harder for a beast's big move or a danger move. No swing to hold.
 */
export function mauled(scene: ArenaScene, world: World, by: Entity, target: Entity): void {
  const b = world.get(by, Body)?.pos, t = world.get(target, Body)?.pos;
  if (!b || !t) return;
  const danger = dangerBlow(world, by), away = levelUnit(b, t), k = danger ? DANGER_JOLT_SHARE : 1;
  const push = { x: away.x * JOLT_M * k, y: 0.04 * k, z: away.z * JOLT_M * k };
  scene.impacts.set(target, { ageMs: 0, push, pushMs: JOLT_MS * k });
  const killed = (world.get(target, Health)?.hp ?? 1) <= 0;
  if (world.has(target, LocalPlayer)) {
    const { eye, at } = scene.battle.view;
    markHurt(scene, eye, at, t, null, danger ? "dangerHit" : "heavyHit");
    if (danger) scene.skills.fx.contact("dangerHit", { x: t.x, y: t.y + SPARK_UP_M * 0.3, z: t.z }, null, 0.6);
    return;
  }
  const struck = { x: t.x - away.x * 0.3, y: t.y + SPARK_UP_M * 0.6, z: t.z - away.z * 0.3 };
  scene.skills.fx.contact(killed ? "kill" : danger ? "dangerHit" : "hit", struck, away);
  spray(scene, world, target, struck, away, danger);
}
