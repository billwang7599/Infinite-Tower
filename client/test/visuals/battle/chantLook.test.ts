import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { chantSpots, CHANT_NEAR } from "../../../src/visuals/battle/chantLook.js";
import type { CardSpawn } from "../../../src/visuals/battle/fx/cards.js";
import { createSkillFx, GATHER } from "../../../src/visuals/battle/fx/skillFx.js";
import { setFx } from "../../../src/visuals/battle/fx/tier.js";

const node = { x: 2, y: 0.9, z: -8 };
const dist = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("where a chant's light is drawn", () => {
  test("seen from outside (from behind you, or anyone else's chant), it gathers at the chest with the wisps on", () => {
    const s = chantSpots(node, null);
    assert.deepEqual(s.gatherTo, { x: 2, y: 0.9 + 0.25, z: -8 });
    assert.equal(s.gatherNear, false);
    assert.equal(s.wisps, true);
  });

  test("your own chant with the eye in your head (backed to a wall) gathers at your hands, ahead of and well below the eye, with no wisps", () => {
    for (const ahead of [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: -0.6, z: -0.8 }]) {
      const eye = { x: node.x, y: node.y + 0.4, z: node.z };
      const s = chantSpots(node, { eye, ahead });
      assert.equal(s.wisps, false);
      assert.equal(s.gatherNear, true);
      const to = s.gatherTo;
      assert.ok(eye.y - to.y >= CHANT_NEAR.downM - 1e-9, "below the eye");
      assert.ok((to.x - eye.x) * ahead.x + (to.z - eye.z) * ahead.z > 0.3, "out in front");
      // Nothing it draws comes nearer the eye than this, even at the edge of its spread.
      assert.ok(dist(eye, to) - CHANT_NEAR.spreadM >= CHANT_NEAR.clearM);
    }
  });

  test("near the hands, the gathering motes stay in a small cloud round them, never flying over the view", () => {
    setFx({ tier: "high", pin: true });
    const spawned: CardSpawn[] = [];
    const cards = { spawn: (c: CardSpawn) => spawned.push(c), hold: () => null, live: () => 0, tick() {}, clear() {}, warm() {} };
    let seed = 0;
    const fx = createSkillFx(cards, () => (seed = (seed * 9301 + 49297) % 233280) / 233280);
    const to = { x: 0, y: 1, z: 0 };
    for (let i = 0; i < 200; i++) fx.gather("fire", to, true);
    assert.equal(spawned.length, 200);
    for (const c of spawned) {
      assert.equal(c.home ?? null, null, "no homing arc (it rises 0.6 m)");
      const speed = Math.hypot(c.vel?.x ?? 0, c.vel?.y ?? 0, c.vel?.z ?? 0);
      // Where it starts, plus as far as it can drift in its life.
      assert.ok(dist(c.at, to) + speed * c.lifeS <= CHANT_NEAR.spreadM + 1e-9);
      assert.ok(c.toM <= GATHER.sizeM * 1.4);
    }
    spawned.length = 0;
    fx.gather("fire", to);
    assert.deepEqual(spawned[0]!.home, to, "from outside it still homes in on the chest");
  });
});
