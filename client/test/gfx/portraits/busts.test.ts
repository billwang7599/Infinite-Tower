import assert from "node:assert/strict";
import { test } from "node:test";
import { NPC_IDS, type Character } from "@infinite-tower/shared";
import { BUST_SIZE, NPC_BUSTS, npcBust, playerBust } from "../../../src/gfx/portraits/busts.js";
import { player } from "../../../src/gfx/portraits/busts/player.js";

const YOU: Character = { name: "You", gender: "girl" };

test("every bust in the table is full size, stands on its bottom edge and is drawn once", () => {
  for (const npc of NPC_IDS) {
    const bust = npcBust(npc);
    if (!NPC_BUSTS[npc]) {
      assert.equal(bust, null, npc);
      continue;
    }
    assert.deepEqual([bust!.width, bust!.height], [BUST_SIZE, BUST_SIZE], npc);
    const feet = bust!.pixels.slice(-BUST_SIZE).filter(Boolean).length;
    assert.ok(feet > BUST_SIZE / 2, `${npc} floats: ${feet} pixels along the bottom`);
    assert.equal(npcBust(npc), bust, `${npc} drawn again`);
  }
});

test("only the finished faces are shown: the other townspeople's wait to be redrawn", () => {
  assert.deepEqual(NPC_IDS.filter((npc) => npcBust(npc)).sort(), ["bram", "butcher", "carver", "herald", "hollis", "ilse", "maren", "scavenger"]);
});

test("yours wears the hair you picked, or the first one until you have", () => {
  const bob = playerBust({ ...YOU, hair: { style: "bob", color: "red" } });
  assert.deepEqual(bob.pixels, player({ hair: "bob", hairColor: "red" }).pixels);
  assert.equal(playerBust({ ...YOU, name: "Else", hair: { style: "bob", color: "red" } }), bob, "drawn once");
  assert.deepEqual(playerBust(YOU).pixels, player().pixels);
  assert.deepEqual(playerBust(null).pixels, player().pixels);
});
