import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, TransformNode, Vector3, type AbstractMesh, type Mesh } from "@babylonjs/core";
import {
  BASE_STATS, Body, FighterStats, Health, newWielder, Player, PLAYER, PLAYER_LOOK, Skilled, Wielder, World, type HealthData, type SkilledData, type WielderData,
} from "@infinite-tower/shared";
import { facingOf, lyingMiddle, lyingOf, lyingSpots } from "../../../../src/modes/battle/fallenBody.js";
import { bladeEdge } from "../../../../src/visuals/battle/blade.js";
import { framePerson, newPerson } from "../../../../src/visuals/battle/person/animation.js";
import type { ArenaScene } from "../../../../src/visuals/battle/scene.js";
import { WEAPON_LOOKS } from "../../../../src/visuals/battle/weapons.js";
import type { Sky } from "../../../../src/visuals/sky/sky.js";
import { playerDoing } from "../../../fixtures/players.js";

const sky = { castShadows: (_m: AbstractMesh) => {} } as unknown as Sky;
/** The floor, and how deep (m) a part may lie in it: a worn cloth's give, and an arm's. */
const FLOOR_M = 2, SUNK_M = 0.045;
const PER_SEC = 60, FALLEN_TIME = 1.2;

const HELD: Record<string, WielderData["hands"]> = {
  "a sword in one hand": { rightHand: "sword", leftHand: "skillbook", active: "rightHand" },
  "a sword in the left": { rightHand: "skillbook", leftHand: "sword", active: "leftHand" },
  "a sword in both": { rightHand: "sword", leftHand: null, active: "rightHand" },
  "a greatsword": { rightHand: "greatsword", leftHand: null, active: "rightHand" },
  "a sword and shield": { rightHand: "sword", leftHand: "wooden-shield", active: "rightHand" },
  "two swords": { rightHand: "sword", leftHand: "sword", active: "rightHand" },
  "empty hands": { rightHand: null, leftHand: null, active: "rightHand" },
};

/** The lowest and highest point (m over the floor) of a drawn mesh. */
function heights(mesh: Mesh | AbstractMesh): { low: number; high: number } {
  const at = mesh.getVerticesData("position") ?? [], m = mesh.computeWorldMatrix(true);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < at.length; i += 3) {
    const y = Vector3.TransformCoordinates(new Vector3(at[i], at[i + 1], at[i + 2]), m).y - FLOOR_M;
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return { low, high };
}

function fall(hands: WielderData["hands"], each: (f: ReturnType<typeof frameOf>, t: number) => void, done?: (p: ReturnType<typeof newPerson>, world: World) => void) {
  const scene = new Scene(new NullEngine()), node = new TransformNode("player", scene), world = new World(), e = world.spawn();
  const pos = { x: 1, y: FLOOR_M + PLAYER.height / 2, z: -3 };
  node.position.set(pos.x, pos.y, pos.z);
  const ctx = { scene, sky, bows: new Map(), looks: new Map([[e, { current: PLAYER_LOOK }]]),
    battle: { blend: { alpha: 1 } }, pixel: { steps: null }, hitStops: new Map() } as unknown as ArenaScene;
  const player = world.add(e, Player, playerDoing("none", 0));
  player.gear.equipment.back = "canvas-backpack";
  world.add(e, Body, { pos, vel: { x: 0, y: 0, z: 0 }, centerHeight: PLAYER.height / 2, collider: 0 });
  const health = world.add(e, Health, { hp: 100, max: 100, invuln: 0, hitstun: 0, flash: 0, regenDelay: 0, floor: 0,
    wear: 0, wearDelay: 0, guardBroken: 0, replyHold: 0, grind: 0 });
  world.add(e, FighterStats, BASE_STATS);
  world.add(e, Wielder, newWielder(hands, PLAYER.armReachM));
  const p = newPerson();
  for (let i = 0; i < (0.4 + FALLEN_TIME) * PER_SEC; i++) {
    const t = i / PER_SEC - 0.4;
    if (t >= 0) health.hp = 0;
    framePerson(p, ctx, node, world, e, 1 / PER_SEC, { action: "none", actionTime: 1, actionDir: { x: 0, z: 1 }, way: null,
      grounded: true, aim: { x: 0, z: 1 } }, { left: 0, of: 0 });
    if (t >= 0) each(frameOf(p), t);
  }
  done?.(p, world);
}

function frameOf(p: ReturnType<typeof newPerson>) {
  const { joints } = p.model!, arm = (m: Mesh) => ["R", "L"].some((s) => m.isDescendantOf(joints[`upper_arm.${s}` as "upper_arm.R"]));
  const parts = p.model!.meshes.map((m) => ({ name: `${m.name} on ${m.parent!.name}`, arm: arm(m), ...heights(m) }));
  const blades = [p.blade, p.offBlade].flatMap((b) => b ? [bladeEdge(b.hand, WEAPON_LOOKS[b.weapon])] : []);
  const shield = p.shield?.root.getChildMeshes().map(heights) ?? [];
  return { parts, blades, shield };
}

/** How far (m, on the ground) a part may lie from where the death view takes it to be. */
const SPOT_OFF_M = 0.15;

describe("the death view's body (modes/battle/fallenBody.ts)", () => {
  for (const [what, hands] of Object.entries(HELD)) {
    test(`lies as it's drawn, with ${what}`, () => {
      fall(hands, () => {}, (p, world) => {
        const [me, { pos }] = world.first(Body)!, { joints } = p.model!;
        const lying = lyingOf(world, me, { x: pos.x, y: FLOOR_M, z: pos.z }), spots = lyingSpots(lying).map((s) => s.at);
        const near = (name: string, at: { x: number; z: number }, spot = spots) => {
          const off = Math.min(...spot.map((s) => Math.hypot(s.x - at.x, s.z - at.z)));
          assert.ok(off < SPOT_OFF_M, `${name} lies ${off.toFixed(2)} m from any spot`);
        };
        for (const name of ["head", "hand.R", "hand.L", "foot.R", "foot.L"] as const) near(name, joints[name].getAbsolutePosition());
        for (const b of [p.blade, p.offBlade]) if (b) near(`the ${b.weapon}'s tip`, bladeEdge(b.hand, WEAPON_LOOKS[b.weapon]).tip);
for (const name of ["hips", "chest"] as const) near(name, joints[name].getAbsolutePosition());
        near("its middle", Vector3.Center(joints.head.getAbsolutePosition(), joints.root.getAbsolutePosition()), [lyingMiddle(lying)]);
      });
    });
  }
});

describe("the way a beaten person faces", () => {
  test("is kept from the moment it fell, though its aim goes on after the foe; up again, it's the aim's", () => {
    const world = new World(), e = world.spawn(), skilled = world.add(e, Skilled, { aim: { x: 1, z: 0 } } as SkilledData);
    const health = world.add(e, Health, { hp: 20, max: 100, floor: 10 } as HealthData);
    assert.deepEqual(facingOf(world, e), { x: 1, z: 0 });
    health.hp = 10;
    facingOf(world, e);
    skilled.aim = { x: 0, z: -1 };
    assert.deepEqual(facingOf(world, e), { x: 1, z: 0 });
    health.hp = 100;
    assert.deepEqual(facingOf(world, e), { x: 0, z: -1 });
    health.hp = 0;
    assert.deepEqual(facingOf(world, e), { x: 0, z: -1 }, "the next fall is its own");
  });
});

describe("a beaten person", () => {
  for (const [what, hands] of Object.entries(HELD)) {
    test(`with ${what} ends lying on the ground, none of it under it, what it held flat beside it`, () => {
      let end: ReturnType<typeof frameOf> | null = null, deepest = { low: 0, name: "", t: 0 };
      fall(hands, (f, t) => {
        end = f;
        for (const { low, name } of f.parts) if (low < deepest.low) deepest = { low, name, t };
      });
      const { parts, blades, shield } = end!;
      if (process.env.SHOW) console.log(what, deepest, parts.map((x) => `${x.name} ${x.low.toFixed(2)}..${x.high.toFixed(2)}`).join("\n  "), JSON.stringify(blades));
      for (const { name, low } of parts) assert.ok(low > -SUNK_M, `${name} is ${(-low * 100).toFixed(1)} cm under the ground`);
      assert.ok(deepest.low > -0.1, `falling, ${deepest.name} is ${(-deepest.low * 100).toFixed(1)} cm under at ${deepest.t.toFixed(2)} s`);
      for (const { name, high, arm } of parts) assert.ok(high < (arm ? 0.4 : 0.62), `${name} sticks up ${high.toFixed(2)} m`);
      for (const { base, tip } of blades) {
        assert.ok(Math.abs(tip.y - base.y) < 0.06, `the blade tilts ${(tip.y - base.y).toFixed(2)} m`);
        for (const y of [base.y - FLOOR_M, tip.y - FLOOR_M]) assert.ok(y > 0 && y < 0.12, `the blade is ${y.toFixed(2)} m up`);
      }
      for (const { low, high } of shield) assert.ok(low > -0.02 && high < 0.25, `the shield is at ${low.toFixed(2)} to ${high.toFixed(2)} m`);
    });
  }
});
