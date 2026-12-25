import assert from "node:assert/strict";
import { test } from "node:test";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";

test("the barber wears a hair colour nobody else in the world has, so it marks the trade", () => {
  const { barber, ...others } = NPC_LOOKS;
  for (const [id, { look }] of Object.entries(others)) assert.notEqual(look.hairColor, barber.look.hairColor, id);
});
