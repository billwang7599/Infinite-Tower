import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { contrast } from "../../fixtures/contrast.js";

/** WCAG AA for small text: on a 1280 × 720 window the panels are drawn smaller still. */
const READABLE = 4.5;
const HUD = new URL("../../../src/ui/hud/", import.meta.url);

test("the bag's and the character panel's quietest text reads on their stone", () => {
  let found = 0;
  for (const folder of ["inventory/", "character/"]) for (const file of readdirSync(new URL(folder, HUD))) {
    const code = readFileSync(new URL(folder + file, HUD), "utf8");
    for (const [text] of code.matchAll(/(?<![:\w-])text-bone\/\d+/g)) {
      if (text === "text-bone/15") continue; // an empty slot's picture, its name written under it
      const c = contrast(text, "bg-stone", "#16171b");
      assert.ok(c >= READABLE, `${file}: ${text} is ${c.toFixed(1)}`);
      found++;
    }
  }
  assert.ok(found > 5, "the panels' text was looked at");
});
