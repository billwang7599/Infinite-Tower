import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { faceToward, headingToward, type Heading } from "@infinite-tower/shared";
import { drawingFor } from "../../../src/gfx/views.js";
import { mapMove } from "../../../src/modes/overworld/facing.js";
import {
  newTurning, seenFrom, turnTo, viewFor, type Going, type Turning,
} from "../../../src/visuals/overworld/turning.js";

const QUARTER = Math.PI / 2, DT = 1 / 60;
const STILL = { vx: 0, vz: 0 };
/** What shows of someone with the camera turned `cameraRad` right from north. */
const shown = (t: Turning, cameraRad = 0) => drawingFor(t.seen = viewFor(seenFrom(t.wayRad, cameraRad), t.seen));
const settle = (t: Turning, going: Going) => { for (let i = 0; i < 60; i++) turnTo(t, going, DT); };

describe("which way round someone is seen", () => {
  test("facing north, away from a camera looking north, shows their back; east and west, their side each way", () => {
    const seen = (["north", "east", "south", "west"] as Heading[]).map((h) => shown(newTurning(h)));
    assert.deepEqual(seen, [
      { view: "back", side: 0 }, { view: "side", side: 1 }, { view: "front", side: 0 }, { view: "side", side: -1 },
    ]);
  });

  test("the camera turned a quarter right (looking east), east is away and north is left", () => {
    const seen = (["north", "east", "south", "west"] as Heading[]).map((h) => shown(newTurning(h), QUARTER));
    assert.deepEqual(seen, [
      { view: "side", side: -1 }, { view: "back", side: 0 }, { view: "side", side: 1 }, { view: "front", side: 0 },
    ]);
  });

  test("walking slantwise shows the quarter views, turned the way they go", () => {
    const seen = ([[1, -1], [-1, -1], [1, 1], [-1, 1]] as const).map(([vx, vz]) => {
      const t = newTurning("north");
      settle(t, { vx, vz, heading: "north" });
      return shown(t);
    });
    assert.deepEqual(seen, [
      { view: "frontQuarter", side: 1 }, { view: "frontQuarter", side: -1 },
      { view: "backQuarter", side: 1 }, { view: "backQuarter", side: -1 },
    ]);
  });

  test("the camera going all the way round shows each way once, in order", () => {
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
      const now = viewFor(Math.PI / 8 + (i % 2 ? 0.05 : -0.05), view);
      if (now !== view) changes++;
      view = now;
    }
    assert.equal(changes, 0);
  });

  test("walking forward always shows the back, however the camera is turned", () => {
    for (let turns = 0; turns < 4; turns += 0.05) {
      const m = mapMove({ x: 0, z: 1 }, turns), t = newTurning("south");
      settle(t, { vx: m.x, vz: m.z, heading: faceToward("south", m.x, m.z) });
      assert.equal(shown(t, turns * QUARTER).view, "back", `turns ${turns}`);
    }
  });

  test("waking on a pad, facing out, you're seen from behind, give or take an eighth", () => {
    for (let turns = 0; turns < 4; turns += 0.05) {
      const { view } = shown(newTurning(headingToward(turns)), turns * QUARTER);
      assert.ok(view === "back" || view === "backQuarter", `turns ${turns}: ${view}`);
    }
  });
});

describe("turning round", () => {
  test("about face goes quickly through every view between", () => {
    const t = newTurning("north"), views = [shown(t).view];
    let time = 0;
    while (views.at(-1) !== "front" && time < 1) {
      turnTo(t, { vx: 0, vz: -2, heading: "south" }, DT);
      time += DT;
      const { view } = shown(t);
      if (view !== views.at(-1)) views.push(view);
    }
    assert.deepEqual(views, ["back", "backQuarter", "side", "frontQuarter", "front"]);
    assert.ok(time < 0.3, `${time} s`);
  });

  test("stopping keeps the exact way they went, though a heading is only the nearest compass way", () => {
    const t = newTurning("north");
    settle(t, { vx: 1, vz: 1, heading: "north" });
    settle(t, { ...STILL, heading: "east" });
    assert.ok(Math.abs(t.wayRad - Math.PI / 4) < 1e-9);
  });

  test("a monster that walked north keeps facing north, though the server only knows its side", () => {
    const t = newTurning("west");
    settle(t, { vx: 0, vz: 2, heading: "west" });
    settle(t, { ...STILL, heading: "west" });
    assert.equal(shown(t).view, "back");
  });

  test("standing, a changed heading turns them to it", () => {
    const t = newTurning("west");
    settle(t, { vx: 0, vz: 2, heading: "west" });
    settle(t, { ...STILL, heading: "east" });
    assert.deepEqual(shown(t), { view: "side", side: 1 });
  });
});
