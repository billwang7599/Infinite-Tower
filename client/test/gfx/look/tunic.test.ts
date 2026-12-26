import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DEFAULT_HAIR, LOOK_OPTIONS, PLAYER_LOOK, isPlayerLook, playerLook, type Look } from "@infinite-tower/shared";
import { SPRITE_PX } from "../../../src/gfx/grid.js";
import { VIEWS } from "../../../src/gfx/look/art.js";
import { CHIBI_FACINGS, type ChibiFacing } from "../../../src/gfx/look/look.js";
import { DYES, EYES, PLAYER_HAIRS, PLAYER_WEAR } from "../../../src/gfx/look/palette.js";
import { FEET, type Foot } from "../../../src/gfx/look/stride.js";
import { chibiDraw, chibiDrawLeft } from "../../../src/visuals/characters.js";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";
import type { SpriteDraw } from "../../../src/visuals/sprites.js";

type Dot = { x: number; y: number; color: string };
const SCALE = SPRITE_PX / VIEWS.chibi.width;
const dots = (draw: SpriteDraw): Dot[] => {
  const out: Dot[] = [];
  draw((x, y, _w, _h, color) => { out.push({ x: x / SCALE, y: y / SCALE, color }); });
  return out;
};
const count = (drawn: Dot[], ramp: readonly string[]) => drawn.filter((d) => ramp.includes(d.color)).length;
const STEPS: (Foot | undefined)[] = [undefined, ...FEET];
/** Its colours without the outline, which it shares with the shirt under it. */
const STRAP: readonly string[] = PLAYER_WEAR.strap.slice(2);
/** Which way the strap runs down on screen: over the shoulder on our left, or on our right. */
const shoulder = (drawn: Dot[]): "left" | "right" => {
  const strap = drawn.filter((d) => STRAP.includes(d.color)).sort((a, b) => a.y - b.y);
  return strap[0]!.x < strap.at(-1)!.x ? "left" : "right";
};

describe("what every player wears", () => {
  test("linen, brown and dark red eyes, in every view and step, whichever hair", () => {
    for (const hair of LOOK_OPTIONS.hair) for (const hairColor of LOOK_OPTIONS.hairColor) for (const facing of CHIBI_FACINGS) {
      for (const foot of STEPS) {
        const drawn = dots(chibiDraw({ ...PLAYER_LOOK, hair, hairColor }, facing, {}, foot)), at = `${hair} ${hairColor} ${facing} ${foot}`;
        assert.ok(count(drawn, DYES.linen) >= 4, `${at}: tunic`);
        assert.ok(count(drawn, PLAYER_WEAR.trousers) >= 1, `${at}: trousers`);
        assert.ok(count(drawn, PLAYER_HAIRS[hairColor]) >= 40, `${at}: hair`);
        assert.equal(count(drawn, DYES.slate.slice(1)), 0, `${at}: the old coat`);
        if (!facing.startsWith("back")) assert.ok(count(drawn, EYES.garnet) >= 2, `${at}: eyes`);
      }
    }
  });

  test("the strap is over their right shoulder, whichever way they're turned", () => {
    for (const foot of STEPS) {
      const right = (facing: ChibiFacing) => dots(chibiDraw(PLAYER_LOOK, facing, {}, foot));
      const left = (facing: "frontQuarter" | "side" | "backQuarter") => dots(chibiDrawLeft(PLAYER_LOOK, facing, {}, foot));
      for (const drawn of [right("front"), right("frontQuarter"), left("frontQuarter")]) assert.equal(shoulder(drawn), "left");
      for (const drawn of [right("back"), right("backQuarter"), left("backQuarter")]) assert.equal(shoulder(drawn), "right");
      // From the side it's over the near shoulder turned to our right, and only at the hip turned to our left.
      const top = (drawn: Dot[]) => Math.min(...drawn.filter((d) => STRAP.includes(d.color)).map((d) => d.y));
      assert.ok(top(right("side")) < top(left("side")));
    }
  });

  test("a boy and a girl wear the same, and nobody else is taken for a player", () => {
    const as = (gender: "boy" | "girl") => playerLook({ name: "A", gender, hair: DEFAULT_HAIR });
    assert.deepEqual(as("boy"), as("girl"));
    assert.ok(isPlayerLook(as("boy")));
    for (const [id, { look }] of Object.entries(NPC_LOOKS)) assert.ok(!isPlayerLook(look as Look), id);
  });
});
