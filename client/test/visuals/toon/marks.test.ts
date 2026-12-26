import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { nameMark } from "../../../src/visuals/toon/marks.js";

describe("a material's mark from its name", () => {
  test("enemy metals read as worn metal, whatever the model", () => {
    for (const name of ["kobold-iron", "kobold-brass", "kobold-steel", "shield-iron"]) {
      assert.equal(nameMark(name).metal, "worn", name);
    }
  });

  test("hides, fur, cloth and bone are matte, not metal", () => {
    for (const name of ["wolf-fur", "boar-hide", "kobold-scales", "goblin-robe", "lurker-teeth", "kobold-bone"]) {
      assert.equal(nameMark(name).metal ?? null, null, name);
    }
  });

  test("eyes, stun stars and the warlock's orb stay as drawn: no toon light and no outline", () => {
    for (const name of ["kobold-eyes", "kobold-slit", "wolf-eyes", "boar-star", "kobold-star", "goblin-orb",
      "goblin-star", "chicken-eye"]) {
      assert.deepEqual(nameMark(name), { shade: false, outline: false }, name);
    }
  });

  test("a name it doesn't know says nothing", () => {
    assert.deepEqual(nameMark("person-skin"), {});
    assert.deepEqual(nameMark("dummy-straw"), {});
  });
});
