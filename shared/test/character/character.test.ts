import assert from "node:assert/strict";
import { test } from "node:test";
import { LOOK_OPTIONS, LOOK_PARTS, PLAYER_LOOK, savedCharacter } from "@infinite-tower/shared";

test("the player look is made of real options", () => {
  for (const part of LOOK_PARTS) {
    assert.ok((LOOK_OPTIONS[part] as readonly string[]).includes(PLAYER_LOOK[part]), part);
  }
});

test("option ids are unique within each part, and every part has a choice", () => {
  for (const part of LOOK_PARTS) {
    const ids = LOOK_OPTIONS[part];
    assert.equal(new Set(ids).size, ids.length, part);
    assert.ok(ids.length >= 2, part);
  }
});

test("a saved character is its name and boy or girl: an old save's own look is dropped", () => {
  const old = { name: "Asuna", gender: "girl", look: { ...PLAYER_LOOK, hairColor: "pink" } } as const;
  assert.deepEqual(savedCharacter(old), { name: "Asuna", gender: "girl" });
  assert.deepEqual(savedCharacter({ name: "Kirito", gender: "boy" }), { name: "Kirito", gender: "boy" });
});
