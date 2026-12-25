import assert from "node:assert/strict";
import { test } from "node:test";
import { LOOK_OPTIONS, PLAYER_LOOK, type Look } from "@infinite-tower/shared";
import { EYES, SKIN } from "../../../../src/gfx/look/palette.js";
import { BASE } from "../../../../src/gfx/look/pixels.js";
import { portraitFace } from "../../../../src/visuals/battle/person/portraitFace.js";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const countOf = (look: Look, hex: string) => {
  const { rgba } = portraitFace(look), [r, g, b] = rgb(hex);
  let count = 0;
  for (let i = 0; i < rgba.length; i += 4) if (rgba[i] === r && rgba[i + 1] === g && rgba[i + 2] === b) count++;
  return count;
};

test("the face is drawn in the look's own skin and eyes, and its rim is plain skin for the sides of the head", () => {
  for (const skin of LOOK_OPTIONS.skin) assert.ok(countOf({ ...PLAYER_LOOK, skin }, SKIN[skin][BASE]) > 1000, skin);
  for (const eyeColor of LOOK_OPTIONS.eyeColor) assert.ok(countOf({ ...PLAYER_LOOK, eyeColor }, EYES[eyeColor][BASE]) > 50, eyeColor);
  const { rgba, width, height } = portraitFace(PLAYER_LOOK);
  for (let y = 0; y < height; y++) assert.deepEqual([...rgba.subarray(y * width * 4, y * width * 4 + 3)], rgb(SKIN[PLAYER_LOOK.skin][BASE]));
});

test("every eye and mouth shape is its own; the same face is drawn once", () => {
  const seen = (["eyes", "mouth"] as const).flatMap((k) => LOOK_OPTIONS[k].map((v) => portraitFace({ ...PLAYER_LOOK, [k]: v }).rgba.join()));
  assert.equal(new Set(seen).size, seen.length - 1, "the player's own is in both lists");
  assert.equal(portraitFace(PLAYER_LOOK), portraitFace({ ...PLAYER_LOOK, outfit: "moss" }));
});
