import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { VIEWS } from "../../../src/gfx/look/art.js";
import { PERSON_FOOT_SHARE } from "../../../src/visuals/overworld/figure.js";
import { ENEMY_LOOKS } from "../../../src/visuals/enemies/index.js";
import type { EnemyId } from "@infinite-tower/shared";
import { FRAME_TIME, someone } from "../../fixtures/walkers.js";

const SIZE = 1.6, PIXEL = SIZE / VIEWS.chibi.height, WALK = 5;
const frames = (seconds: number) => Math.round(seconds / FRAME_TIME);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

describe("a person's feet", () => {
  test("stand on the ground: their soles never go under it or leave it, breathing, walking or stopping", () => {
    const who = someone("player");
    const soles = () => who.heights().at(-1)! + PERSON_FOOT_SHARE * SIZE;
    const tops = new Set<number>();
    for (const [seconds, speed] of [[3, 0], [2, WALK], [1, 0]] as const) {
      for (let i = 0; i < frames(seconds); i++) {
        who.frame(speed);
        assert.ok(near(soles(), 0), `soles at ${soles()}`);
        tops.add(Math.round((who.heights()[0]! / PIXEL) * 1000) / 1000);
      }
    }
    assert.equal(tops.size, 2, "the rest of them rises one whole pixel and no more");
  });

  test("their name and what they say stay clear of the tallest cap", () => {
    const who = someone("player", { cap: "wool-cap" });
    who.say("Hello");
    for (let i = 0; i < frames(4); i++) {
      who.frame(i < frames(2) ? WALK : 0);
      assert.ok(who.scene.getMeshByName("overworld-bubble")!.position.y >= who.heights()[0]!);
    }
  });
});

describe("monsters", () => {
  for (const [id, { sprite: { sizeTiles } }] of Object.entries(ENEMY_LOOKS)) {
    test(`${id} stands, breathes and hops as it always did`, () => {
      const it = someone(id as EnemyId), foot = -0.1 * sizeTiles;
      it.frame();
      const lifts = new Set<number>();
      for (let i = 0; i < frames(3); i++) { it.frame(); lifts.add(Math.abs(Math.round((it.heights().at(-1)! - foot) * 1e5))); }
      assert.deepEqual([...lifts].sort((a, b) => a - b), [0, Math.round((sizeTiles / 32) * 1e5)]);
      let highest = 0;
      for (let i = 1; i <= frames(1); i++) {
        it.frame(2);
        assert.ok(near(it.heights().at(-1)! - foot, Math.abs(Math.sin(12 * i * FRAME_TIME)) * 0.12));
        highest = Math.max(highest, it.heights().at(-1)! - foot);
      }
      assert.ok(highest > 0.11);
      assert.equal(it.heights().length, 2);
      assert.ok(near(it.heights()[0]! - it.heights()[1]!, sizeTiles));
    });
  }
});
