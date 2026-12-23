import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { EnemyState, PounceDef } from "@infinite-tower/shared";
import { wolfPose, type WolfPose } from "../../../../src/visuals/enemies/grey-wolf/pose.js";

const POUNCE = { windup: 0.6, lockAt: 0.2, active: 0.35, hopTime: 0.3, recover: 0.45, missRecover: 1.1 } as PounceDef;
const DT = 1 / 60;
/** Its outline from the front: how low and how wide (forelegs splayed). */
const lowWide = (p: WolfPose) => p.crouch + p.headDrop + p.splay[0];

describe("the wolf's pose", () => {
  test("its wind-up drops it low and wide, hackles up and ears pinned, then holds dead still once it locks", () => {
    const early = wolfPose("pounceWindup", 0.05, POUNCE), late = wolfPose("pounceWindup", 0.38, POUNCE);
    assert.ok(lowWide(late) > lowWide(early) && early.crouch > 0);
    assert.ok(late.splay[0] > 0.3 && late.hackles > 0.9 && late.earsBack > 0.5);
    assert.ok(wolfPose("pounceWindup", 0.2, POUNCE).tremble > 0);
    assert.equal(wolfPose("pounceWindup", POUNCE.windup - 0.05, POUNCE).tremble, 0);
  });

  test("the coiled shape is its own: nothing else it does is as low and wide with its hackles up", () => {
    const coiled = wolfPose("pounceWindup", POUNCE.windup - POUNCE.lockAt, POUNCE);
    const others: [EnemyState, number][] = [["approach", 0], ["pounce", 0.1], ["pounceRecover", 0.3], ["pounceHop", 0.1],
      ["staggered", 0.3]];
    for (const [state, t] of others) {
      const p = wolfPose(state, t, POUNCE, state === "staggered" ? 0.7 : POUNCE.recover);
      assert.ok(lowWide(p) < lowWide(coiled) * 0.75 || p.hackles < 0.7, state);
    }
  });

  test("it leaps in an arc with its jaws open and forelegs reaching, and hops back out low", () => {
    const mid = wolfPose("pounce", POUNCE.active / 2, POUNCE);
    assert.ok(mid.lift > wolfPose("pounce", 0, POUNCE).lift && mid.jaw > 0);
    assert.ok(mid.legs[0]! < 0 && mid.legs[2]! > 0);
    const hop = wolfPose("pounceHop", POUNCE.hopTime / 2, POUNCE);
    assert.ok(hop.lift > 0 && hop.lift < mid.lift);
  });

  test("after a miss it stands open, head low and panting, far longer than after a bite", () => {
    const bite = wolfPose("pounceRecover", 0.35, POUNCE, POUNCE.recover);
    const miss = wolfPose("pounceRecover", 0.6, POUNCE, POUNCE.missRecover);
    assert.ok(miss.headDrop > bite.headDrop + 0.05 && miss.jaw > 0.1 && miss.splay[0] > 0.1);
    // It gathers itself at the end of the miss: back near standing.
    const end = wolfPose("pounceRecover", POUNCE.missRecover, POUNCE, POUNCE.missRecover);
    assert.ok(end.headDrop < 0.02 && end.roll < 0.01);
  });

  test("knocked aside its head snaps up and to the side, short; worn down it lies flat on its side", () => {
    const met = wolfPose("staggered", 0.1, POUNCE, 0.4);
    assert.ok(met.headPitch < -0.5 && Math.abs(met.headYaw) > 0.5 && met.jaw > 0.5);
    const reel = wolfPose("staggered", 0.1, POUNCE, 0.7);
    assert.ok(reel.headPitch > -0.3, "a plain stagger isn't a knock aside");
    const down = wolfPose("staggered", 0.5, POUNCE, 1.2, true);
    assert.ok(down.roll > 1 && down.headDrop > 0.15);
  });

  test("dying its legs give, then it falls onto its side", () => {
    assert.ok(wolfPose("dead", 0.05).roll < 0.2);
    assert.ok(Math.abs(wolfPose("dead", 1).roll - Math.PI / 2) < 1e-9);
    assert.ok(wolfPose("dead", 1).legs.every((leg) => leg !== null));
  });

  test("within each move its pose flows: no jumps from one frame to the next", () => {
    const keys = ["headPitch", "headYaw", "headDrop", "crouch", "lift", "lean", "roll", "zOff", "jaw"] as const;
    const runs: [EnemyState, number, number, boolean][] = [
      ["pounceWindup", POUNCE.windup, 0, false], ["pounce", POUNCE.active, 0, false],
      ["pounceRecover", POUNCE.recover, POUNCE.recover, false],
      ["pounceRecover", POUNCE.missRecover, POUNCE.missRecover, false],
      ["staggered", 0.4, 0.4, false], ["staggered", 1.2, 1.2, true], ["dead", 1, 0, false],
    ];
    for (const [state, length, duration, down] of runs) {
      let last = wolfPose(state, 0, POUNCE, duration, down);
      for (let t = DT; t <= length; t += DT) {
        const p = wolfPose(state, t, POUNCE, duration, down);
        for (const k of keys) assert.ok(Math.abs(p[k] - last[k]) < 0.16, `${state} ${k} at ${t.toFixed(2)}`);
        last = p;
      }
    }
  });
});
