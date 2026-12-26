import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { distXZ, inRect, isSolid, tileAt, type Vec2 } from "@infinite-tower/shared";
import { QUESTS } from "../../../../src/core/content/quests.js";
import { getRegion, WORLD } from "../../../../src/core/world/index.js";
import { walkable } from "../../game/helpers.js";

const MOOR = getRegion("cairn-moor"), { layout } = WORLD;
const MID = { x: MOOR.area.x + MOOR.area.w / 2, z: MOOR.area.z + MOOR.area.h / 2 };
/** A spot given in the land's own tiles. */
const at = (x: number, z: number): Vec2 => ({ x: MID.x + x, z: MID.z + z });
const areaOf = (quest: string, step: number) => {
  const { task } = QUESTS[quest]!.steps[step]!;
  assert.ok(task.kind === "reach" && task.region === "cairn-moor" && task.area, quest);
  return task.area;
};
const AREAS = {
  ring: areaOf("foreman-stones", 0), ruin: areaOf("scavenger-roof", 0),
  "north tarn": areaOf("herbalist-tarn", 0), "south tarn": areaOf("herbalist-tarn", 1),
};
const openIn = ({ x, z, w, h }: { x: number; z: number; w: number; h: number }): Vec2[] =>
  Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w) + 0.5, z: z + Math.floor(i / w) + 0.5 }))
    .filter((p) => !isSolid(layout, p.x, p.z));

describe("Cairn Moor", () => {
  for (const [name, area] of Object.entries(AREAS)) {
    test(`you can walk from its pad to the ${name}, without leaving the moor`, () => {
      const open = openIn(area);
      assert.ok(open.length >= 6);
      assert.ok(open.some((spot) => walkable(MOOR.spawn, spot, ["cairn-moor"])));
      assert.ok(!inRect(area, MOOR.spawn.x, MOOR.spawn.z));
    });
  }

  test("both tarns have water to look at", () => {
    for (const name of ["north tarn", "south tarn"] as const) {
      const { x, z, w, h } = AREAS[name];
      let water = 0;
      for (let i = 0; i < w * h; i++) if (tileAt(layout, x + (i % w) + 0.5, z + Math.floor(i / w) + 0.5) === "water") water++;
      assert.ok(water >= 10, name);
    }
  });

  test("the beasts its quests name stand where the quests send you", () => {
    const standing = (enemy: string) => MOOR.spawns.filter((s) => s.enemy === enemy).map((s) => s.at);
    const { x, z, w, h } = AREAS.ring, middle = { x: x + w / 2, z: z + h / 2 };
    assert.ok(standing("cairn-wolf").filter((s) => distXZ(s, middle) < 12).length >= 2, "two wolves by the ring");
    assert.ok(standing("kobold-shieldbearer").some((s) => inRect(AREAS.ruin, s.x, s.z)), "the shieldbearer in the ruin");
  });

  test("its beasts stand on open ground, off the pad and the fire", () => {
    for (const { enemy, at: spot } of MOOR.spawns) {
      assert.ok(!isSolid(layout, spot.x, spot.z), enemy);
      for (const safe of [MOOR.spawn, ...MOOR.campfires]) assert.ok(distXZ(spot, safe) > 8, enemy);
    }
  });

  test("a beast that finds somebody waiting on its spot comes back near by, on open ground, off the pad", () => {
    for (const { enemy, at: spot, away } of MOOR.spawns) {
      assert.ok(!isSolid(layout, away.x, away.z), `${enemy}'s other spot`);
      const far = distXZ(spot, away);
      assert.ok(far >= 6 && far <= 12, `${enemy}: ${far}`);
      assert.ok(distXZ(away, MOOR.spawn) > 8, enemy);
    }
  });

  test("the fold is walled but for its gap on the north, and you can walk in", () => {
    assert.ok(walkable(MOOR.spawn, at(6.5, -10.5), ["cairn-moor"]));
    for (const [x, z] of [[2.5, -10.5], [11.5, -10.5]] as const) assert.ok(!isSolid(layout, at(x, z).x, at(x, z).z), "open past the wall");
    for (const [x, z] of [[3.5, -10.5], [10.5, -10.5], [6.5, -12.5]] as const) assert.ok(isSolid(layout, at(x, z).x, at(x, z).z), `wall at ${x}, ${z}`);
  });
});
