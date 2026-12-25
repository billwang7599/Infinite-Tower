import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DEFAULT_HAIR, LOOK_OPTIONS, LOOK_PARTS, PLAYER_LOOK, playerLook, savedCharacter } from "@infinite-tower/shared";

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

const PINK_BOB = { style: "bob", color: "pink" } as const;

test("a saved character keeps its hair; one from before hair was a choice has none, whatever its old look was", () => {
  const old = { name: "Asuna", gender: "girl", look: { ...PLAYER_LOOK, hairColor: "pink" } } as const;
  assert.deepEqual(savedCharacter(old), { name: "Asuna", gender: "girl" });
  assert.deepEqual(savedCharacter({ name: "Kirito", gender: "boy", hair: PINK_BOB }), { name: "Kirito", gender: "boy", hair: PINK_BOB });
});

test("saved hair the game no longer has is dropped, so it's asked for again", () => {
  for (const hair of [{ style: "mohawk", color: "pink" }, { style: "bob", color: "plaid" }, "bob", null]) {
    assert.deepEqual(savedCharacter({ name: "Asuna", gender: "girl", hair } as never), { name: "Asuna", gender: "girl" });
  }
});

describe("a player's look", () => {
  test("is the one look with their hair over it; short and black until they've picked", () => {
    assert.deepEqual(playerLook({ name: "A", gender: "girl", hair: PINK_BOB }), { ...PLAYER_LOOK, hair: "bob", hairColor: "pink" });
    assert.deepEqual(playerLook({ name: "A", gender: "boy" }), { ...PLAYER_LOOK, hair: "short", hairColor: "black" });
    assert.deepEqual(playerLook(null), playerLook({ name: "A", gender: "boy", hair: DEFAULT_HAIR }));
  });

  test("is the same object for the same hair, so a drawing knows nothing changed", () => {
    assert.equal(
      playerLook({ name: "A", gender: "girl", hair: PINK_BOB }), playerLook({ name: "B", gender: "boy", hair: { ...PINK_BOB } }));
  });
});
