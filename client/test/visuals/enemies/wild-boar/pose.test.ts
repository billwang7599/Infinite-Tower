import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ChargeDef, LungeDef } from "@infinite-tower/shared";
import { boarPose } from "../../../../src/visuals/enemies/wild-boar/pose.js";

const LUNGE = { windup: 0.6, recover: 0.5 } as LungeDef;
const CHARGE = { windup: 1, recover: 0.8, lockAt: 0.3 } as ChargeDef;

describe("the boar's pose", () => {
  test("a lunge's wind-up lowers the head further the longer it winds up, then the tusks sweep up", () => {
    const early = boarPose("lungeWindup", LUNGE.windup * 0.25, LUNGE);
    const late = boarPose("lungeWindup", LUNGE.windup, LUNGE);
    assert.ok(early.headPitch > 0 && late.headPitch > early.headPitch);
    assert.ok(boarPose("lunge", 0, LUNGE).headPitch < 0);
  });

  test("a charge's wind-up paws the ground and glows brighter as it nears; no line on the ground, only the pose", () => {
    const early = boarPose("chargeWindup", 0.1, undefined, CHARGE);
    const late = boarPose("chargeWindup", 0.6, undefined, CHARGE);
    assert.notEqual(early.legs[1], null);
    assert.ok(late.glow > early.glow);
    assert.ok(!("telegraph" in late), "enemy tells are sound and animation only");
  });

  test("bristled at a masher it throws its head up and tosses it, feet planted: no pawing, no glow, no rearing", () => {
    const calm = boarPose("approach", 0.3), bristled = boarPose("approach", 0.3, LUNGE, CHARGE, false, false, true);
    assert.equal(calm.headPitch, 0);
    assert.ok(bristled.headPitch < -0.3, "head up, tusks bared");
    assert.ok(bristled.legs.every((leg) => leg !== null) && bristled.glow === 0 && bristled.lean > -0.3);
    const tosses = [0, 0.14, 0.28, 0.42].map((t) => boarPose("approach", t, LUNGE, CHARGE, false, false, true).roll);
    assert.ok(Math.max(...tosses) - Math.min(...tosses) > 0.12, "its head tosses side to side");
    const windup = boarPose("lungeWindup", 0.2, LUNGE, CHARGE, false, false, true);
    assert.ok(windup.headPitch > 0 && windup.tremble > boarPose("lungeWindup", 0.2, LUNGE).tremble, "a lunge still drops it");
  });

  test("knocked aside it rears its head back; its guard broken it's down on its side, dazed, legs kicking", () => {
    const aside = boarPose("staggered", 0.1), down = boarPose("staggered", 0.1, undefined, undefined, false, true);
    assert.ok(aside.headPitch < 0 && Math.abs(aside.roll) < 0.4);
    assert.ok(down.roll > 1 && down.stars && down.legs.every((leg) => leg !== null));
  });

  test("stunned it sees stars; dead it lies on its side, legs out", () => {
    assert.equal(boarPose("stunned", 0.2).stars, true);
    const dead = boarPose("dead", 0);
    assert.equal(dead.roll, Math.PI / 2);
    assert.ok(dead.legs.every((leg) => leg !== null));
  });

  test("its gore (the danger rush) rears up tossing its head by 0.2 s, then crashes down low; never the paw", () => {
    const GORE = { ...CHARGE, danger: { windup: 1.5, damageFactor: 1.6, missOpenTime: 0.9, chance: 1, cooldown: 9,
      firstDelay: 0 } } as ChargeDef;
    const at = (t: number) => boarPose("chargeWindup", t, undefined, GORE, true);
    const plain = boarPose("chargeWindup", 0.2, undefined, GORE, false);
    assert.ok(at(0.2).lean < -0.2 && plain.lean > 0, "front up, where the rush leans down");
    assert.ok(at(0.2).legs[0]! < -0.5 && at(0.2).legs[1]! < -0.5, "both front legs up");
    assert.ok(at(1.4).headPitch > plain.headPitch && at(1.4).lean > 0, "down low at the end");
    assert.equal(at(1.4).legs[0], at(1.4).legs[1], "on both front hooves, not pawing");
  });
});
