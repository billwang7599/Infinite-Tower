import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MeshBuilder, NullEngine, Scene, TransformNode } from "@babylonjs/core";
import {
  Body, newWielder, Player, Skilled, Wielder, World, type Entity, type PlayerData, type SkilledData,
} from "@infinite-tower/shared";
import { Blend } from "../../../src/modes/battle/context.js";
import { LocalPlayer } from "../../../src/modes/components.js";
import { fighter } from "../../../src/visuals/battle/battle.js";
import { fadesWhole } from "../../../src/visuals/battle/lens.js";
import { clash, parried, strike } from "../../../src/visuals/battle/impact.js";
import { SEE_THROUGH } from "../../../src/visuals/battle/occlusion.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { swingAt } from "../../fixtures/swings.js";

describe("nothing pauses the fight: weapon contact never holds a fighter's drawing", () => {
  for (const [what, contact] of [
    ["a hit", strike], ["a blocked hit", clash], ["a parry", (s, w, a, b) => parried(s, w, b, a)],
  ] as [string, typeof clash][]) {
    test(`${what}: both are drawn every frame, where the fight has them`, () => {
      const scene = new Scene(new NullEngine()), world = new World(), sparks = () => {};
      const view = { eye: { x: 0, y: 1.6, z: -1 }, at: { x: 0, y: 1, z: 3 } };
      const ctx = {
        scene, nodes: new Map<Entity, TransformNode>(), impacts: new Map(), hitStops: new Map(),
        skills: { bursts: { sparks, parry: sparks, guardBroken: sparks }, fx: { watch() {}, contact() {} } },
        battle: { blend: new Blend(), corrections: [], view }, tuning: () => ({ fadeOthers: false }),
      } as unknown as ArenaScene;
      const drawnFrames = new Map<Entity, number>();
      const visual = fighter<Entity>("test", {
        spawn: (_ctx, _world, e) => e, frame: (e) => drawnFrames.set(e, (drawnFrames.get(e) ?? 0) + 1), dispose() {},
      });
      const spawn = (z: number) => {
        const e = world.spawn();
        world.add(e, Body, { pos: { x: 0, y: 0.9, z }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
        world.add(e, Wielder, {
          ...newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7), swing: swingAt("light", "lr", 6),
        });
        world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
        return e;
      };
      const by = spawn(0), target = spawn(1.5), both = [by, target];
      const drawn = both.map((e) => visual.spawn(ctx, world, e));
      contact(ctx, world, by, target);
      for (let i = 1; i <= 30; i++) {
        for (const e of both) world.require(e, Body).pos.x += 0.02;
        drawn.forEach((d, j) => visual.frame(d, world, both[j]!, 1 / 120));
        for (const e of both) {
          assert.equal(drawnFrames.get(e), i, `${e === by ? "the attacker" : "the target"} drawn on frame ${i}`);
        }
        const node = ctx.nodes.get(by)!.position, pos = world.require(by, Body).pos;
        assert.ok(Math.abs(node.x - pos.x) < 1e-9, `the attacker's body where the fight has it on frame ${i}`);
      }
      scene.dispose();
    });
  }
});

describe("in the close view, other fighters in the way go see-through; the locked foe never does", () => {
  const setup = (fadeOthers: boolean, eyeAt = { x: 0.65, y: 1.6, z: -2.1 }) => {
    const scene = new Scene(new NullEngine()), world = new World();
    const view = { eye: eyeAt, at: { x: 0, y: 1, z: 3 } };
    const battle = { blend: new Blend(), corrections: [], view, lock: null as Entity | null };
    const ctx = {
      scene, nodes: new Map<Entity, TransformNode>(), impacts: new Map(), hitStops: new Map(),
      skills: { bursts: {}, fx: { watch() {}, contact() {} } }, battle, tuning: () => ({ fadeOthers }),
    } as unknown as ArenaScene;
    const visual = fighter<Entity>("test", {
      spawn: (c, _world, e, node) => {
        MeshBuilder.CreateBox(`box-${e}`, {}, c.scene).parent = node;
        return e;
      },
      frame() {}, dispose() {},
    });
    const spawn = (x: number, z: number) => {
      const e = world.spawn();
      world.add(e, Body, { pos: { x, y: 0.9, z }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
      world.add(e, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
      world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
      return e;
    };
    const me = spawn(0, 0);
    world.add(me, LocalPlayer, true);
    const inTheWay = spawn(0.33, -1.05), clear = spawn(-3, 1);
    const all = [me, inTheWay, clear];
    const drawn = all.map((e) => visual.spawn(ctx, world, e));
    const alphaOf = (e: Entity) => ctx.nodes.get(e)!.getChildMeshes()[0]!.visibility;
    const run = (frames: number, each?: () => void) => {
      for (let i = 0; i < frames; i++) {
        drawn.forEach((d, j) => visual.frame(d, world, all[j]!, 1 / 60));
        each?.();
      }
    };
    return { scene, world, battle, me, inTheWay, clear, alphaOf, run };
  };

  test("one in the way fades over several frames, and comes back whole once it's clear", () => {
    const { scene, world, me, inTheWay, clear, alphaOf, run } = setup(true);
    run(1);
    assert.ok(alphaOf(inTheWay) < 1 && alphaOf(inTheWay) > 0.85, `first frame: ${alphaOf(inTheWay)}`);
    let last = alphaOf(inTheWay);
    run(60, () => {
      assert.ok(last - alphaOf(inTheWay) < 0.2, "no pop");
      last = alphaOf(inTheWay);
    });
    assert.ok(alphaOf(inTheWay) < SEE_THROUGH.alpha + 0.1, `faded to ${alphaOf(inTheWay)}`);
    assert.equal(alphaOf(clear), 1);
    assert.equal(alphaOf(me), 1, "you aren't faded by this");
    world.require(inTheWay, Body).pos.x = 4;
    run(90);
    assert.equal(alphaOf(inTheWay), 1, "whole again");
    scene.dispose();
  });

  test("the locked foe stays whole, right in the way or not", () => {
    const { scene, battle, inTheWay, alphaOf, run } = setup(true);
    battle.lock = inTheWay;
    run(60);
    assert.equal(alphaOf(inTheWay), 1);
    scene.dispose();
  });

  test("with the eye in your head an ally between the eye and the locked foe fades; one behind you, and the locked foe, stay whole", () => {
    const inHead = { x: 0, y: 1.4, z: -0.4 };
    const { scene, world, battle, me, inTheWay, clear, alphaOf, run } = setup(false, inHead);
    // You face +z at the locked foe 3 m ahead; your ally stands half a metre to the side of that line, 1.2 m ahead.
    for (const e of [inTheWay, clear]) world.add(e, Player, { leftArena: false } as unknown as PlayerData);
    Object.assign(world.require(inTheWay, Body).pos, { x: 0.3, z: 1.2 });
    Object.assign(world.require(clear, Body).pos, { x: 0.2, z: -2.5 });
    const foe = world.spawn();
    world.add(foe, Body, { pos: { x: 0, y: 0.9, z: 3 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
    battle.lock = foe;
    run(60);
    assert.ok(alphaOf(inTheWay) < SEE_THROUGH.alpha + 0.1, `the ally in the way faded to ${alphaOf(inTheWay)}`);
    assert.equal(alphaOf(clear), 1, "an ally behind you, out of view");
    assert.equal(alphaOf(me), 1);
    Object.assign(world.require(inTheWay, Body).pos, { x: 3, z: 1.2 });
    run(90);
    assert.equal(alphaOf(inTheWay), 1, "whole again once out of the way");
    scene.dispose();
  });

  test("no view fades a foe, the eye in your head included", () => {
    for (const [what, fadeOthers, eye] of [
      ["a view without it", false, undefined], ["the eye in your head", true, { x: 0, y: 1.4, z: 0.4 }],
    ] as const) {
      const { scene, inTheWay, alphaOf, run } = setup(fadeOthers, eye);
      run(60);
      assert.equal(alphaOf(inTheWay), 1, what);
      scene.dispose();
    }
  });
});

describe("with the eye in your head, any part of a fighter at the lens fades out, the locked foe's too", () => {
  const eye = { x: 0, y: 1.4, z: 0.4 };
  const setup = () => {
    const scene = new Scene(new NullEngine()), world = new World();
    const battle = { blend: new Blend(), corrections: [], view: { eye, at: { x: 0, y: 1, z: 3 } }, lock: null as Entity | null };
    const ctx = {
      scene, nodes: new Map<Entity, TransformNode>(), impacts: new Map(), hitStops: new Map(),
      skills: { bursts: {}, fx: { watch() {}, contact() {} } }, battle, tuning: () => ({ fadeOthers: false }),
    } as unknown as ArenaScene;
    // A boar-like shape: a small snout reaching 0.6 m ahead of its body's centre, the body a box behind it.
    const visual = fighter<Entity>("test", {
      spawn: (c, _world, e, node) => {
        // The snout and an eye half a metre behind it, on one head that fades whole.
        const head = fadesWhole(new TransformNode(`head-${e}`, c.scene));
        head.parent = node;
        head.position.set(0, 0.5, -0.6);
        const snout = MeshBuilder.CreateBox(`snout-${e}`, { size: 0.2 }, c.scene);
        snout.parent = head;
        const eyeBall = MeshBuilder.CreateSphere(`eye-${e}`, { diameter: 0.08 }, c.scene);
        eyeBall.parent = head;
        eyeBall.position.set(0.15, 0.05, 0.5);
        const body = MeshBuilder.CreateBox(`body-${e}`, { size: 0.5 }, c.scene);
        body.parent = node;
        body.position.set(0, 0, 0.5);
        return e;
      },
      frame() {}, dispose() {},
    });
    const spawn = (z: number) => {
      const e = world.spawn();
      world.add(e, Body, { pos: { x: 0, y: 0.9, z }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
      world.add(e, Wielder, newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7));
      world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
      return e;
    };
    const me = spawn(0);
    world.add(me, LocalPlayer, true);
    const boar = spawn(1);
    battle.lock = boar;
    const all = [me, boar], drawn = all.map((e) => visual.spawn(ctx, world, e));
    const part = (e: Entity, name: string) => ctx.nodes.get(e)!.getChildMeshes().find((m) => m.name.startsWith(name))!;
    const run = (frames: number) => {
      for (let i = 0; i < frames; i++) drawn.forEach((d, j) => visual.frame(d, world, all[j]!, 1 / 60));
    };
    return { scene, world, me, boar, part, run };
  };

  test("the snout in the lens is gone, its head's eye with it, the body beyond it stays whole; stepped back, all is whole again", () => {
    const { scene, world, me, boar, part, run } = setup();
    run(1);
    assert.equal(part(boar, "snout").visibility, 0, "the snout at the eye");
    assert.equal(part(boar, "eye").visibility, 0, "its eye goes with its head, never left floating solid");
    assert.equal(part(boar, "body").visibility, 1, "the body a step on");
    assert.equal(part(me, "snout").visibility, 1, "you are never faded by this");
    world.require(boar, Body).pos.z = 2;
    run(1);
    assert.equal(part(boar, "snout").visibility, 1, "stepped back, the locked foe is whole");
    assert.equal(part(boar, "eye").visibility, 1, "its eye too");
    scene.dispose();
  });
});
