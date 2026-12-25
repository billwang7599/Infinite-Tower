import assert from "node:assert/strict";
import { describe, mock, test } from "node:test";
import { VIEWS } from "../../../src/gfx/look/art.js";
import { PERSON_FOOT_SHARE } from "../../../src/visuals/overworld/figure.js";
import { ENEMY_LOOKS } from "../../../src/visuals/enemies/index.js";
import type { EnemyId } from "@infinite-tower/shared";
import { FRAME_TIME, someone } from "../../fixtures/walkers.js";

const SIZE = 1.6, PIXEL = SIZE / VIEWS.chibi.height, WALK = 5;
const frames = (seconds: number) => Math.round(seconds / FRAME_TIME);
// One fake clock for them all: pictures painted ahead wait in a queue that outlives a test.
mock.timers.enable({ apis: ["setTimeout"] });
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

describe("a walking person's pictures", () => {
  const shown = (who: ReturnType<typeof someone>) => who.mesh.material!.name;
  const run = (who: ReturnType<typeof someone>, seconds: number, vx = 0, vz = 0) => {
    const names: string[] = [];
    for (let i = 0; i < frames(seconds); i++) { who.frame(vx, vz); mock.timers.tick(FRAME_TIME * 1000); names.push(shown(who)); }
    return names;
  };
  const stepsHeld = (who: ReturnType<typeof someone>) => who.scene.materials.filter((m) => m.name.startsWith("overworld-step")).length;

  test("standing never paints a step; walking one way paints two pictures", () => {
    const who = someone("player");
    assert.ok(run(who, 5).every((n) => n === "overworld-look-front"));
    assert.equal(stepsHeld(who), 0);
    const names = run(who, 2, WALK);
    assert.ok(names.includes("overworld-step-side") && names.includes("overworld-look-side"));
    assert.equal(stepsHeld(who), 2);
  });

  test("both feet go ahead in turn, whichever of the eight ways they walk and turned from", () => {
    const who = someone("player");
    for (const turn of [1, -1, 3, -3]) for (let i = 1; i <= 8; i++) {
      const way = (i * turn * Math.PI) / 4, vx = WALK * Math.sin(way), vz = WALK * Math.cos(way), pictures = new Set<unknown>();
      run(who, 0.5, vx, vz);
      for (let f = 0; f < frames(0.5); f++) {
        run(who, FRAME_TIME, vx, vz);
        if (shown(who).startsWith("overworld-step")) pictures.add(who.mesh.material);
      }
      assert.equal(pictures.size, 2, `walking ${i * turn * 45} degrees round from north`);
    }
  });

  test("stopping at any moment shows them standing on both feet in that very frame", () => {
    const who = someone("player");
    for (let after = 0.05; after < 0.6; after += 0.05) {
      run(who, 1 + after, WALK);
      who.frame(0);
      assert.equal(shown(who), "overworld-look-side");
    }
  });

  test("turning mid-step keeps the foot that's ahead", () => {
    const who = someone("player");
    run(who, 1, WALK); run(who, 1, 0, WALK); run(who, 1, WALK, WALK); run(who, 1, WALK); // every view on the way painted
    for (let i = 0; i < frames(1) && !shown(who).startsWith("overworld-step"); i++) run(who, FRAME_TIME, WALK);
    assert.ok(shown(who).startsWith("overworld-step"));
    const names = run(who, 0.09, WALK / Math.SQRT2, WALK / Math.SQRT2);
    assert.ok(new Set(names.map((n) => n.split("-")[1])).size <= 2);
    assert.ok(names.filter((n, i) => i > 0 && n.split("-")[1] !== names[i - 1]!.split("-")[1]).length <= 1, names.join());
  });

  test("everyone alike shares them, and they're let go once nobody walks", () => {
    const who = someone("player");
    run(who, 1, WALK);
    assert.ok(stepsHeld(who) > 0);
    run(who, 1);
    assert.equal(who.dropped.length, 0, "kept while they only pause");
    run(who, 4);
    assert.equal(stepsHeld(who), 0);
    run(who, 1, WALK);
    who.dispose();
    assert.equal(stepsHeld(who), 0);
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
