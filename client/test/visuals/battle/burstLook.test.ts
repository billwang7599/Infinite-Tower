import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FIXED_DT, toSteps, type SwingData } from "@infinite-tower/shared";
import { BURST_LOOK, burstLook } from "../../../src/visuals/battle/burstLook.js";

const swing = (burst: SwingData["burst"]): SwingData => ({
  attack: "light", way: "lr", dir: { x: 0, z: 1 }, step: 0, driveAt: 20, liveAt: 42, liveUntil: 50, endAt: 70,
  damage: { slash: 8, stab: 0, blunt: 0 }, poiseDamage: 10, whiffed: false, hand: "rightHand", move: null, charge: 0, danger: false,
  ...(burst && { burst }),
});

describe("how a burst swing looks", () => {
  test("a plain swing has none of it", () => {
    assert.deepEqual(burstLook(swing(undefined), 10), { lean: 0, crouch: 0, leapM: 0 });
  });

  test("a running strike stays on the ground as it gathers, leaps from 0.2 s and is down as the blade goes live", () => {
    const s = swing({ kind: "run", slide: false, speed: 9, x: 0, z: 1 });
    assert.equal(burstLook(s, toSteps(BURST_LOOK.leap.fromTime) - 1).leapM, 0);
    const mid = (toSteps(BURST_LOOK.leap.fromTime) + s.liveAt) / 2;
    assert.ok(burstLook(s, mid).leapM > BURST_LOOK.leap.heightM * 0.9);
    assert.ok(burstLook(s, s.liveAt - 0.01).leapM < 0.01);
    assert.ok(burstLook(s, s.liveAt).lean > burstLook(s, 1).lean, "comes down leaning into the blow");
  });

  test("a dash strike leans low into it, and is back up by the end", () => {
    const s = swing({ kind: "dash", slide: false, speed: 8, x: 0, z: 1 });
    assert.ok(burstLook(s, 10).lean > 0.3 && burstLook(s, 10).crouch > 0.3);
    assert.equal(burstLook(s, s.endAt).lean, 0);
    assert.ok(FIXED_DT > 0);
  });
});
