import assert from "node:assert/strict";
import { test } from "node:test";
import type { Character } from "@infinite-tower/shared";
import { playerBust } from "../../../src/gfx/portraits/busts.js";
import { player } from "../../../src/gfx/portraits/busts/player.js";

const YOU: Character = { name: "You", gender: "girl" };

test("yours wears the hair you picked, or the first one until you have", () => {
  const bob = playerBust({ ...YOU, hair: { style: "bob", color: "red" } });
  assert.deepEqual(bob.pixels, player({ hair: "bob", hairColor: "red" }).pixels);
  assert.equal(playerBust({ ...YOU, name: "Else", hair: { style: "bob", color: "red" } }), bob, "drawn once");
  assert.deepEqual(playerBust(YOU).pixels, player().pixels);
  assert.deepEqual(playerBust(null).pixels, player().pixels);
});
