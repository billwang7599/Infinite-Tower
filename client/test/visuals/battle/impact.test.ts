import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  ActiveHit, Body, FIXED_DT, newWielder, WAYS, Wielder, World, type ActiveHitData, type Entity, type Vec3, type Way,
} from "@infinite-tower/shared";
import {
  clash, DANGER_JOLT_SHARE, HIT_STOP_EASE_MS, HIT_STOP_MS, heldSwing, hitStopKickRad, hurtMark, impactPose, JOLT_M, joltOf,
  parried, SHAKE_RAD_PER_M, shakeTurn, strike, type HitStop, type Impact, type Swung,
} from "../../../src/visuals/battle/impact.js";
import { setFx } from "../../../src/visuals/battle/fx/tier.js";
import type { ArenaScene } from "../../../src/visuals/battle/scene.js";
import { wayCut } from "../../../src/visuals/battle/weapons.js";
import { swingAt } from "../../fixtures/swings.js";

const len = (v: Vec3) => Math.hypot(v.x, v.y, v.z);
const AWAY = { x: 0, y: 0, z: 1 }, RIGHT = { x: 1, y: 0, z: 0 };
const STEPS_PER_MS = 1 / (1000 * FIXED_DT);
const END_MS = HIT_STOP_MS + HIT_STOP_EASE_MS;

describe("hit-stop: the attacker's blade holds, the fight runs on", () => {
  const swing = swingAt("light", "lr", 0), contactStep = swing.liveAt + 0.4;
  const live = (ms: number): Swung => ({ swing, step: contactStep + ms * STEPS_PER_MS });

  test("its swing is drawn where it was at contact for HIT_STOP_MS, while the fight's goes on", () => {
    const stop: HitStop = { ageMs: 0 };
    for (let ms = 0; ms < HIT_STOP_MS; ms++) {
      stop.ageMs = ms;
      assert.deepEqual(heldSwing(stop, live(ms), null), { swing, step: contactStep }, `${ms} ms`);
    }
  });

  test("then it catches up with the fight's swing without a jump, and is back in step after HIT_STOP_EASE_MS", () => {
    const stop: HitStop = { ageMs: 0 };
    let was = heldSwing(stop, live(0), null)!.step;
    for (let ms = 1; ms <= END_MS + 20; ms++) {
      stop.ageMs = ms;
      const now = heldSwing(stop, live(ms), null)!.step;
      assert.ok(now >= was, `never back at ${ms} ms`);
      assert.ok(now - was <= 3 * STEPS_PER_MS, `no faster than 3 times its own pace at ${ms} ms: ${now - was}`);
      was = now;
    }
    stop.ageMs = END_MS;
    assert.equal(heldSwing(stop, live(END_MS), null)!.step, live(END_MS).step);
  });

  test("it holds where it was drawn last frame, so a second contact while it catches up doesn't jump ahead", () => {
    const stop: HitStop = { ageMs: 0 }, drawn = { swing, step: contactStep + 1 };
    assert.deepEqual(heldSwing(stop, live(100), drawn), drawn);
  });

  test("a swing the fight ended at contact (a block, a parry) is held, then let go to ease back as any end", () => {
    const stop: HitStop = { ageMs: 0 }, last = live(0);
    assert.deepEqual(heldSwing(stop, null, last), last);
    stop.ageMs = HIT_STOP_MS - 1;
    assert.deepEqual(heldSwing(stop, null, last), last);
    stop.ageMs = HIT_STOP_MS + 1;
    assert.equal(heldSwing(stop, null, last), null);
  });

  test("nothing drawn at contact, nothing held; and a new swing goes ahead at once", () => {
    const none: HitStop = { ageMs: 0 };
    assert.equal(heldSwing(none, null, null), null);
    none.ageMs = 10;
    const next = { swing: swingAt("light", "rl", 0), step: 1 };
    assert.deepEqual(heldSwing(none, next, null), next);
    const stop: HitStop = { ageMs: 0 };
    heldSwing(stop, live(0), null);
    stop.ageMs = 10;
    assert.deepEqual(heldSwing(stop, next, live(10)), next);
  });

  test("without a hit-stop the fight's swing is drawn as it is", () => {
    assert.deepEqual(heldSwing(undefined, live(30), live(10)), live(30));
    assert.equal(heldSwing(undefined, null, live(10)), null);
  });

  test("the camera kicks a touch for the stop, then settles back", () => {
    const at = (ageMs: number) => hitStopKickRad({ ageMs });
    assert.equal(hitStopKickRad(undefined), 0);
    assert.ok(at(0) > 0 && at(0) < Math.PI / 180, "under a degree");
    assert.equal(at(HIT_STOP_MS - 1), at(0));
    assert.ok(at(HIT_STOP_MS + HIT_STOP_EASE_MS / 2) < at(0) && at(HIT_STOP_MS + HIT_STOP_EASE_MS / 2) > 0);
    assert.equal(at(END_MS), 0);
  });
});

describe("weapon contact: whose drawing it touches", () => {
  function fighters() {
    const world = new World(), body = (z: number) => ({ pos: { x: 0, y: 0.9, z }, vel: { x: 0, y: 0, z: 0 },
      centerHeight: 0.9, collider: 0 });
    const armed = (e: Entity, z: number) => {
      world.add(e, Body, body(z));
      world.add(e, Wielder, {
        ...newWielder({ rightHand: "sword", leftHand: null, active: "rightHand" }, 0.7), swing: swingAt("light", "lr", 6),
      });
    };
    const [by, target, other] = [world.spawn(), world.spawn(), world.spawn()];
    armed(by, 0);
    armed(target, 1.5);
    armed(other, 4);
    const sparks = () => {};
    const contacts: string[] = [];
    const contact = (kind: string) => void contacts.push(kind);
    const scene = {
      battle: { view: { eye: { x: 0, y: 1.6, z: -0.2 }, at: { x: 0, y: 1.2, z: 3 } } }, impacts: new Map(),
      hitStops: new Map(), skills: { bursts: { sparks, parry: sparks, guardBroken: sparks }, fx: { contact } },
    } as unknown as ArenaScene;
    const fight = () => JSON.stringify([[...world.query(Body)], [...world.query(Wielder)]]);
    return { world, scene, by, target, other, fight, contacts };
  }

  test("a hit holds only the attacker; the target's jolt starts at once, and the fight is left as it was", () => {
    const { world, scene, by, target, other, fight } = fighters(), before = fight();
    strike(scene, world, by, target);
    assert.deepEqual([...scene.hitStops.keys()], [by]);
    assert.deepEqual([...scene.impacts.keys()], [target]);
    assert.ok(len(impactPose({ ...scene.impacts.get(target)!, ageMs: 16 }).offset) > 0, "jolted on the next frame");
    assert.equal(scene.hitStops.has(other) || scene.impacts.has(other), false);
    assert.equal(fight(), before);
  });

  test("a blocked blade holds; a parry holds both blades", () => {
    const blocked = fighters();
    clash(blocked.scene, blocked.world, blocked.by, blocked.target);
    assert.deepEqual([...blocked.scene.hitStops.keys()], [blocked.by]);
    const parry = fighters(), before = parry.fight();
    parried(parry.scene, parry.world, parry.target, parry.by);
    assert.deepEqual([...parry.scene.hitStops.keys()].sort(), [parry.by, parry.target].sort());
    assert.equal(parry.fight(), before);
  });

  test("each contact shows its own kind, and a heavier one punches the camera harder", () => {
    setFx({ tier: "high", calm: false, pin: true });
    const hit = fighters();
    strike(hit.scene, hit.world, hit.by, hit.target);
    const blocked = fighters();
    clash(blocked.scene, blocked.world, blocked.by, blocked.target);
    const met = fighters();
    clash(met.scene, met.world, met.by, met.target, "clash");
    const perfect = fighters(), parry = fighters();
    parried(perfect.scene, perfect.world, perfect.target, perfect.by, "perfect");
    parried(parry.scene, parry.world, parry.target, parry.by, "parry");
    assert.deepEqual(
      [hit, blocked, met, perfect, parry].map((f) => f.contacts[0]), ["hit", "block", "clash", "perfect", "parry"],
    );
    const kick = (f: ReturnType<typeof fighters>, e: Entity) => hitStopKickRad(f.scene.hitStops.get(e));
    assert.ok(kick(blocked, blocked.by) < kick(hit, hit.by), "a thud on a guard punches less than a hit");
    assert.ok(kick(hit, hit.by) < kick(perfect, perfect.target), "a perfect block lands harder than a light hit");
  });

  test("whatever lands, the target is pushed level with the ground, so its feet stay on it, and all the way", () => {
    type Blow = { danger?: boolean; blow?: boolean };
    const plain: [Blow, number][] = [[{}, 1], [{ danger: true }, DANGER_JOLT_SHARE]];
    const pushed = (way: Way | null, o: Blow) => {
      const { world, scene, by, target } = fighters(), swing = way && { ...swingAt("light", way, 6), danger: o.danger };
      if (swing) Object.assign(world.require(by, Wielder), { swing });
      else {
        world.remove(by, Wielder); // A beast: no blade.
        if (o.danger) world.add(by, ActiveHit, { danger: true } as ActiveHitData);
      }
      strike(scene, world, by, target, undefined, o.blow);
      return (scene.impacts.get(target) as Impact).push;
    };
    for (const way of [...WAYS, null]) {
      for (const [o, share] of way ? [...plain, [{ blow: true }, 1.8] as [Blow, number]] : plain) {
        const push = pushed(way, o), what = `${way ?? "a beast"} ${JSON.stringify(o)}`;
        assert.equal(push.y, 0, `${what}: level`);
        assert.ok(Math.abs(len(push) - JOLT_M * share) < 1e-9, `${what}: ${len(push)} m`);
      }
    }
  });

  test("an arrow's hit holds nobody", () => {
    const { world, scene, by, target } = fighters();
    strike(scene, world, by, target, { x: 0, y: 1, z: 1.2 });
    assert.equal(scene.hitStops.size, 0);
  });
});

describe("the jolt of a hit", () => {
  test("pushes out and back along its push at once, then is done", () => {
    const push = { x: 0.2, y: 0, z: 0 };
    const at = (ageMs: number) => impactPose({ ageMs, push, pushMs: 100 } satisfies Impact);
    assert.ok(Math.abs(at(50).offset.x - push.x) < 1e-9, "all the way out halfway through");
    assert.ok(at(25).offset.x > 0 && at(25).offset.x < push.x);
    assert.ok(at(100).offset.x < 1e-9, "back where it was");
    assert.equal(at(100).done, true);
    assert.equal(at(60).done, false);
  });

  test("goes away from the attacker and the way the cut went across the screen", () => {
    const lr = joltOf(wayCut("lr"), AWAY, RIGHT), rl = joltOf(wayCut("rl"), AWAY, RIGHT);
    assert.ok(lr.x > 0 && lr.z > 0 && lr.x > lr.z, `lr ${JSON.stringify(lr)}`);
    assert.ok(rl.x < 0 && rl.z > 0 && -rl.x > rl.z, `rl ${JSON.stringify(rl)}`);
  });

  test("an overhead, a rising cut and a stab push straight back: the body leans back, not off to a side", () => {
    for (const way of WAYS.filter((w) => wayCut(w).x === 0)) {
      const v = joltOf(wayCut(way), AWAY, RIGHT);
      assert.ok(Math.abs(v.x) < 1e-9 && Math.abs(v.z - JOLT_M) < 1e-9, `${way} ${JSON.stringify(v)}`);
    }
  });

  test("an attack gone by pushes straight away", () => {
    const v = joltOf(null, AWAY, RIGHT);
    assert.ok(Math.abs(v.z - JOLT_M) < 1e-9 && Math.abs(v.x) < 1e-9 && Math.abs(v.y) < 1e-9);
  });
});

describe("a shake turns the head a little, smoothly, never jolting the eye about", () => {
  const FRAME_TIME = 1 / 60, amount = 0.2, most = amount * SHAKE_RAD_PER_M;
  const turnAt = (time: number) => shakeTurn(time, amount);

  test("no shake, no turn", () => assert.deepEqual(shakeTurn(1.3, 0), { pitchRad: 0, yawRad: 0 }));

  test("it stays within its size, and comes near it", () => {
    let reached = 0;
    for (let t = 0; t < 1; t += FRAME_TIME) {
      const { pitchRad, yawRad } = turnAt(t);
      assert.ok(Math.abs(pitchRad) <= most + 1e-9 && Math.abs(yawRad) <= most + 1e-9);
      reached = Math.max(reached, Math.abs(pitchRad), Math.abs(yawRad));
    }
    assert.ok(reached > most / 2);
  });

  test("from one frame to the next it moves only part of its size", () => {
    for (let t = 0; t < 1; t += FRAME_TIME) {
      const a = turnAt(t), b = turnAt(t + FRAME_TIME);
      assert.ok(Math.abs(b.pitchRad - a.pitchRad) < most * 0.75 && Math.abs(b.yawRad - a.yawRad) < most * 0.75);
    }
  });
});

describe("a hit on you is marked on you, off the foe and off the floor", () => {
  const you = { x: 0, y: 1, z: 0 }, foeAt = { x: 0, y: 1, z: 2 };
  test("seen from behind: on your own body, between you and the camera, at chest height", () => {
    const eye = { x: -0.5, y: 1.8, z: -2.5 };
    const { at } = hurtMark(eye, foeAt, you, { x: 0, y: -1 });
    assert.ok(at.z < you.z && at.y > you.y, "on the near side, at the chest");
    assert.ok(Math.hypot(at.x - you.x, at.z - you.z) < 0.4, "on you, not out towards the foe");
  });
});
