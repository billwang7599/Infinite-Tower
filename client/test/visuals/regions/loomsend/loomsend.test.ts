import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { inRect, tileAt } from "@infinite-tower/shared";
import { WORLD } from "../../../../../server/src/core/world/index.js";
import { LOOMSEND_LANDMARKS } from "../../../../src/visuals/regions/loomsend/landmarks.js";
import { LOOMSEND_TREES } from "../../../../src/visuals/regions/loomsend/nature.js";
import { paleTree } from "../../../../src/visuals/regions/loomsend/paleTree.js";
import { BOOT_TRAIL, printAt } from "../../../../src/visuals/regions/loomsend/prints.js";
import { carvedAt, SLAB } from "../../../../src/visuals/regions/loomsend/slab.js";
import { COLD_STAIR, coldStair } from "../../../../src/visuals/regions/loomsend/stair.js";

describe("the Cold Stair", () => {
  const { pos } = coldStair(), corners = Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!] as const);
  const { steps, rise, deep, built } = COLD_STAIR, southOf = (step: number) => deep / 2 - step * (deep / steps) - 1e-6;

  test("climbs the whole way and ends in air: nothing under the last steps reaches the ground", () => {
    assert.ok(Math.max(...corners.map(([, y]) => y)) >= steps * rise - 1e-6);
    const hanging = corners.filter(([, , z]) => z < southOf(built + 1));
    assert.ok(hanging.length > 0 && hanging.every(([, y]) => y > built * rise - 0.5));
  });
  test("nothing stands past its last step or over it", () => {
    for (const [, y, z] of corners) assert.ok(z >= -deep / 2 - 1e-6 && y <= steps * rise + 1e-6);
  });
});

describe("the unfinished pad", () => {
  const ringAt = (turn: number, r = 2.9) => carvedAt(SLAB.x + Math.sin(turn * Math.PI * 2) * r, SLAB.z + Math.cos(turn * Math.PI * 2) * r);

  test("its ring is cut on the east side, scratched on after that, and never closed", () => {
    assert.ok(ringAt(0.2).cut > 0.9);
    let scratched = 0;
    for (let t = 0.5; t < 0.7; t += 0.002) { assert.equal(ringAt(t).cut, 0); scratched = Math.max(scratched, ringAt(t).scratch); }
    assert.ok(scratched > 0.5);
    for (let t = 0.75; t < 0.99; t += 0.01) assert.deepEqual(ringAt(t), { cut: 0, scratch: 0 });
  });
});

describe("the boot prints", () => {
  test("run down the way to the stair's foot, on dust all along, and stop there", () => {
    const { x, fromZ, toZ, apartTiles } = BOOT_TRAIL;
    let most = 0;
    for (let z = fromZ; z > toZ; z -= 0.02) {
      assert.equal(tileAt(WORLD.layout, x, z), "path");
      most = Math.max(most, printAt(x - apartTiles, z), printAt(x + apartTiles, z));
    }
    assert.ok(most > 0.9);
    assert.equal(printAt(x, fromZ + 1), 0);
  });
});

describe("Loomsend's trees", () => {
  const { area } = WORLD.regions.find((r) => r.id === "loomsend")!, east = area.x + area.w / 2, north = area.z + area.h / 2;

  test("stand in columns five apart in the open, each a copy of the same one", () => {
    const columns = [...new Set(LOOMSEND_LANDMARKS.filter((l) => l.shape === paleTree).map((l) => l.rect.x))].sort((a, b) => a - b);
    assert.ok(columns.length >= 5);
    for (let i = 1; i < columns.length; i++) assert.equal(columns[i]! - columns[i - 1]!, 5);
    assert.deepEqual(paleTree().pos, paleTree().pos);
  });

  test("every stone-solid tile carries something of the land's own: no bare brick stub is left", () => {
    for (let x = area.x + 0.5; x < area.x + area.w; x++) {
      for (let z = area.z + 0.5; z < area.z + area.h; z++) {
        if (tileAt(WORLD.layout, x, z) !== "ruinWall") continue;
        assert.ok(LOOMSEND_LANDMARKS.some((l) => inRect(l.rect, x - east, z - north)), `${x - east}, ${z - north}`);
      }
    }
  });

  test("the woods past them are of one kind too", () => {
    assert.equal(new Set(Object.values(LOOMSEND_TREES).flat()).size, 1);
  });
});
