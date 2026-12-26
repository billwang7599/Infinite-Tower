import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FreeCamera, MeshBuilder, NullEngine, Scene, TransformNode, Vector3 } from "@babylonjs/core";
import {
  Body, Enemy, Fighter, Health, newWielder, Skilled, Wielder, World, type Entity, type SkilledData,
} from "@infinite-tower/shared";
import { Blend } from "../../../src/modes/battle/context.js";
import { LocalPlayer } from "../../../src/modes/components.js";
import { fighter } from "../../../src/visuals/battle/battle.js";
import { fadesWhole } from "../../../src/visuals/battle/lens.js";
import { clash, parried, strike } from "../../../src/visuals/battle/impact.js";
import { LOCKED_THROUGH, SEE_THROUGH } from "../../../src/visuals/battle/occlusion.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { cutAtLens } from "../../../src/visuals/battle/lensCut.js";
import { drawOnTop } from "../../../src/visuals/battle/pixel.js";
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

describe("in the close view, other fighters in the way go see-through; the locked foe only between the camera and you", () => {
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
        MeshBuilder.CreateBox(`box-${e}`, { size: 0.6 }, c.scene).parent = node;
        const blade = MeshBuilder.CreateBox(`blade-${e}`, { width: 0.05, height: 0.8, depth: 0.05 }, c.scene);
        blade.parent = node;
        cutAtLens([blade]);
        const glint = MeshBuilder.CreatePlane(`glint-${e}`, { size: 0.3 }, c.scene);
        glint.parent = node;
        drawOnTop(glint);
        return e;
      },
      frame() {}, dispose() {},
    });
    const spawn = (x: number, z: number) => {
      const e = world.spawn();
      world.add(e, Health, { hp: 10, floor: 0 } as never);
      world.add(e, Fighter, { radius: 0.4, heightM: 1.8 } as never);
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
    const bladeOf = (e: Entity) => ctx.nodes.get(e)!.getChildMeshes()[1]!.visibility;
    const glintOf = (e: Entity) => ctx.nodes.get(e)!.getChildMeshes()[2]!;
    const run = (frames: number, each?: () => void) => {
      for (let i = 0; i < frames; i++) {
        drawn.forEach((d, j) => visual.frame(d, world, all[j]!, 1 / 60));
        each?.();
      }
    };
    return { scene, world, battle, me, inTheWay, clear, alphaOf, bladeOf, glintOf, run };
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

  test("the locked foe, circled round between the camera and you, goes see-through over several frames, its weapon whole", () => {
    const { scene, battle, inTheWay, alphaOf, bladeOf, run } = setup(true);
    battle.lock = inTheWay;
    let last = 1;
    run(60, () => {
      assert.ok(last - alphaOf(inTheWay) < 0.2, "no pop");
      last = alphaOf(inTheWay);
    });
    assert.ok(Math.abs(alphaOf(inTheWay) - LOCKED_THROUGH.alpha) < 0.05, `${alphaOf(inTheWay)}`);
    assert.equal(bladeOf(inTheWay), 1);
    scene.dispose();
  });

  // The see-through draw carries how it blends in `visibility` (2 and up), which only a body's shaders read: the glint's
  // took it for its alpha, far past 1, and drew a big black star on the blade's tip.
  test("a blade's glint is never drawn by the see-through draw: whole with the locked foe's weapon, else plainly faded", () => {
    const { scene, world, battle, me, inTheWay, alphaOf, glintOf, run } = setup(true), glint = glintOf(inTheWay);
    scene.activeCamera = new FreeCamera("eye", new Vector3(0, 1.6, -4), scene);
    const drawnAt: number[] = [], layer = glint.layerMask;
    for (const sub of glint.subMeshes) {
      const render = sub.render.bind(sub);
      sub.render = (alpha) => { drawnAt.push(glint.visibility); return render(alpha); };
    }
    const check = (what: string, seen: number) => {
      drawnAt.length = 0;
      run(60, () => scene.render());
      assert.ok(alphaOf(inTheWay) < 0.9, `${what}: the foe is seen through`);
      assert.ok(drawnAt.length > 0 && drawnAt.every((v) => v <= 1), `${what}: drawn at ${Math.max(...drawnAt)}`);
      assert.equal(glint.layerMask, layer, `${what}: left to the usual draw`);
      assert.ok(Math.abs(glint.visibility - seen) < 0.01, `${what}: ${glint.visibility}`);
    };
    battle.lock = inTheWay;
    check("circled round between the camera and you", 1);
    battle.lock = null;
    run(60);
    check("another fighter in the way", alphaOf(inTheWay));
    world.require(me, Health).hp = 0;
    Object.assign(world.require(inTheWay, Body).pos, { x: 0.33, z: -1.05 });
    battle.lock = inTheWay;
    run(60);
    check("standing over you, fallen", alphaOf(inTheWay));
    scene.dispose();
  });

  test("the locked foe anywhere before you or beside you is whole", () => {
    const { scene, world, battle, inTheWay, alphaOf, run } = setup(true);
    battle.lock = inTheWay;
    for (const [x, z] of [[0.95, 0.3], [0, 0.9], [-0.9, 0.2], [0.8, 0.8], [0, 3]] as const) {
      Object.assign(world.require(inTheWay, Body).pos, { x, z });
      run(60);
      assert.equal(alphaOf(inTheWay), 1, `at ${x}, ${z}`);
    }
    scene.dispose();
  });
});

describe("with the eye right by a fighter (backed to the wall, a foe circling by it), any part at the lens fades out, the locked foe's too", () => {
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

describe("a beaten foe crumbles where it lies", () => {
  /** How far it has sunk (m), and where its ash rises, most of the way through. */
  function crumbled(liesFlat: boolean) {
    const scene = new Scene(new NullEngine()), world = new World(), ash = { emitter: new Vector3() };
    const ctx = {
      scene, nodes: new Map(), impacts: new Map(), hitStops: new Map(),
      skills: { bursts: {}, fx: { watch() {} }, particles: { stream: () => ash, release() {} } },
      battle: { blend: new Blend(), corrections: [], view: { eye: { x: 0, y: 1.6, z: -5 } }, lock: null }, tuning: () => ({ fadeOthers: false }),
    } as unknown as ArenaScene;
    const visual = fighter<null>("test", {
      spawn: () => null, frame() {}, dispose() {}, drawnShift: () => ({ x: 0, z: 0.7 }), ...(liesFlat && { liesFlat }),
    });
    const e = world.spawn();
    world.add(e, Body, { pos: { x: 0, y: 0.9, z: 0 }, vel: { x: 0, y: 0, z: 0 }, centerHeight: 0.9, collider: 0 });
    world.add(e, Skilled, { chanting: false, casting: null } as unknown as SkilledData);
    world.add(e, Health, { hp: 0, floor: 0 } as never);
    world.add(e, Enemy, { def: { radius: 0.45 } } as never);
    const drawn = visual.spawn(ctx, world, e);
    for (let t = 0; t < 1.3; t += 1 / 60) visual.frame(drawn, world, e, 1 / 60);
    const sunkM = 0.9 - ctx.nodes.get(e)!.position.y, at = ash.emitter.clone();
    scene.dispose();
    return { sunkM, at };
  }

  test("standing, it sinks as it goes; lying flat, it's never swallowed by the ground first", () => {
    assert.ok(crumbled(false).sunkM > 0.2);
    assert.ok(crumbled(true).sunkM < 0.1);
  });

  test("its ash rises from its drawn body: off the ground, for one lying flat", () => {
    const { at } = crumbled(true);
    assert.equal(at.z, 0.7);
    assert.ok(at.y > 0 && at.y < 0.3, `${at.y} m up`);
  });
});
