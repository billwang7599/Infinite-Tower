import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { PERSON } from "../../../../src/gfx/people/body.js";
import { GAITS, strideOf } from "../../../../src/gfx/people/pose.js";
import { newPeopleIn } from "../../../../src/visuals/overworld/people/flag.js";
import { frameAt, gaitFor, PX_PER_TILE, seenFrom, standFrame, stepShare, viewFor } from "../../../../src/visuals/overworld/people/stepping.js";

const QUARTER = Math.PI / 2, ALL = ["stand", "walk", "run"] as const;

describe("which way round someone's seen", () => {
  test("walking north, away from a camera looking north, shows their back; east, their right side to the right", () => {
    assert.equal(viewFor(seenFrom(0, 0), null), 4);
    assert.equal(viewFor(seenFrom(Math.PI, 0), null), 0);
    assert.equal(viewFor(seenFrom(QUARTER, 0), null), 2);
    assert.equal(viewFor(seenFrom(-QUARTER, 0), null), 6);
  });

  test("the camera going all the way round shows each view once, in order", () => {
    const seen: number[] = [];
    let view: number | null = null;
    for (let i = 0; i < 720; i++) {
      view = viewFor(seenFrom(0, (i / 720) * 2 * Math.PI), view);
      if (seen.at(-1) !== view) seen.push(view);
    }
    assert.equal(new Set(seen).size, 8);
    assert.ok(seen.length <= 9, seen.join());
  });

  test("wavering on the line between two views never flickers", () => {
    let view = viewFor(0.38, null), changes = 0;
    for (let i = 0; i < 100; i++) {
      const next = viewFor(Math.PI / 8 + (i % 2 ? 0.05 : -0.05), view);
      if (next !== view) changes++;
      view = next;
    }
    assert.equal(changes, 0);
  });
});

describe("steps", () => {
  test("a round of steps takes the same ground at any speed", () => {
    for (const gait of ["walk", "run"] as const) {
      const round = strideOf(gait, PERSON) / PX_PER_TILE;
      assert.ok(Math.abs(stepShare(round / 7, gait, PERSON) * 7 - 1) < 1e-9);
    }
    assert.equal(stepShare(3, "stand", PERSON), 0);
  });

  test("standing, walking and running by speed, with no flitting at the line", () => {
    assert.equal(gaitFor(0, "run", ALL), "stand");
    assert.equal(gaitFor(1.2, "stand", ALL), "walk");
    assert.equal(gaitFor(5, "walk", ALL), "run");
    assert.equal(gaitFor(1.95, "walk", ALL), "walk");
    assert.equal(gaitFor(1.95, "run", ALL), "run");
    assert.equal(gaitFor(5, "stand", ["stand"]), "stand", "someone only ever drawn standing");
  });

  test("every phase has its drawing", () => {
    for (let p = 0; p < 2; p += 0.01) assert.ok(frameAt("walk", p) < GAITS.walk.frames);
    assert.equal(frameAt("run", 0.999), GAITS.run.frames - 1);
  });

  test("someone standing breathes and now and then blinks", () => {
    const frames = Array.from({ length: 2000 }, (_, i) => standFrame(i * 0.01, 3)), share = (f: number) => frames.filter((x) => x === f).length / 2000;
    assert.ok(share(2) > 0.01 && share(2) < 0.08);
    assert.ok(share(0) > 0.3 && share(1) > 0.3);
  });
});

test("the new people are off unless asked for", () => {
  assert.ok(!newPeopleIn("") && !newPeopleIn("?people=old") && newPeopleIn("?debug&people=new"));
});
