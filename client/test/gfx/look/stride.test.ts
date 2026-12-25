import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LOOK_OPTIONS, PLAYER_LOOK } from "@infinite-tower/shared";
import { ink, type Art, type Picture } from "../../../src/gfx/look/art.js";
import { CHIBI_FACINGS, drawChibi } from "../../../src/gfx/look/look.js";
import { STARTER_CLOTHES } from "../../../src/gfx/look/outfit.js";
import { BASE, polygon } from "../../../src/gfx/look/pixels.js";
import { drawStep, FEET } from "../../../src/gfx/look/stride.js";
import { wornWear } from "../../../src/gfx/look/worn/index.js";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";

const HIP_Y = 26, SOLES_Y = 30;
const LOOKS = [...LOOK_OPTIONS.body.map((body) => ({ ...PLAYER_LOOK, body })), ...Object.values(NPC_LOOKS).map((n) => n.look)];
const rows = ({ width, rgba }: Picture, from: number, to: number) => [...rgba.slice(from * width * 4, (to + 1) * width * 4)];
const paintedIn = (p: Picture, y: number) => rows(p, y, y).filter((v, i) => i % 4 === 3 && v > 0).length;

describe("a chibi mid-step", () => {
  test("moves only its legs, with a foot on the ground and none under it, whatever the look and view", () => {
    for (const look of LOOKS) for (const facing of CHIBI_FACINGS) for (const foot of FEET) {
      const step = drawStep(look, facing, foot), stands = drawChibi(look, facing);
      assert.deepEqual(rows(step, 0, HIP_Y - 2), rows(stands, 0, HIP_Y - 2));
      assert.ok(paintedIn(step, SOLES_Y) > 0, `${facing} ${foot}`);
      assert.equal(paintedIn(step, SOLES_Y + 1), 0);
    }
  });

  test("the two feet and standing are three drawings in every view", () => {
    for (const facing of CHIBI_FACINGS) {
      const drawn = [drawChibi(PLAYER_LOOK, facing), ...FEET.map((foot) => drawStep(PLAYER_LOOK, facing, foot))];
      assert.equal(new Set(drawn.map((p) => p.rgba.join())).size, 3, facing);
    }
  });

  test("no bare leg shows between trousers and boots", () => {
    for (const facing of CHIBI_FACINGS) for (const foot of FEET) {
      const skins = new Set<string>();
      for (const skin of LOOK_OPTIONS.skin) skins.add(rows(drawStep({ ...PLAYER_LOOK, skin }, facing, foot), HIP_Y + 1, 31).join());
      assert.equal(skins.size, 1, `${facing} ${foot}: skin under the hips`);
    }
  });

  test("gear in the hands doesn't move", () => {
    const wear = wornWear({ rightHand: "sword", leftHand: "wooden-shield" });
    for (const foot of FEET) {
      assert.deepEqual(rows(drawStep(PLAYER_LOOK, "front", foot, wear), 0, HIP_Y - 2), rows(drawChibi(PLAYER_LOOK, "front", wear), 0, HIP_Y - 2));
    }
  });

  test("from the side, nothing but toes comes out from under a townsperson's robe", () => {
    for (const { look } of Object.values(NPC_LOOKS).filter((n) => n.look.costume?.some((c) => c.wear === "robe"))) for (const foot of FEET) {
      assert.deepEqual(rows(drawStep(look, "side", foot), 0, SOLES_Y - 3), rows(drawChibi(look, "side"), 0, SOLES_Y - 3));
    }
  });

  test("a lifted foot bares no bright spot of a cloak's hem", () => {
    const { rgba, width } = drawStep(NPC_LOOKS.corwin.look, "front", "left");
    for (let i = 28 * width * 4; i < rgba.length; i += 4) assert.ok(!rgba[i + 3] || rgba[i]! < 160 || rgba[i + 2]! < 160, `pixel ${i / 4 % width},${Math.floor(i / 4 / width)}`);
  });

  test("a robe to the ankles keeps its shape: only the boots move under it", () => {
    const hem = SOLES_Y - 1;
    const piece = { torsowear: (pen) => pen.fill(polygon([[11, 24], [21, 24], [22, hem + 1], [10, hem + 1]]), ink("cloth", BASE)) } satisfies NonNullable<Art["chibi"]>["front"];
    const robe: Art = { chibi: Object.fromEntries(CHIBI_FACINGS.map((f) => [f, piece])) };
    const wear = { ...STARTER_CLOTHES, robe };
    for (const facing of CHIBI_FACINGS) for (const foot of FEET) {
      const step = drawStep(PLAYER_LOOK, facing, foot, wear), stands = drawChibi(PLAYER_LOOK, facing, wear);
      const middle = (p: Picture) => rows(p, 24, hem - 1).filter((_, i) => (i >> 2) % 32 >= 11 && (i >> 2) % 32 <= 20);
      assert.deepEqual(middle(step), middle(stands), `${facing} ${foot}`);
      assert.ok(paintedIn(step, SOLES_Y) > 0);
    }
  });
});
