import assert from "node:assert/strict";
import { test } from "node:test";
import { BUTTON } from "../../../src/ui/components/styles.js";
import { contrast } from "../../fixtures/contrast.js";

test("a red button you can't use now still says what it does", () => {
  const off = [...BUTTON.primary.matchAll(/(?<=\s)disabled:(\S+)/g)].map(([, c]) => c).join(" ");
  assert.doesNotMatch(off, /opacity/, "fading dark words on red leaves neither");
  assert.ok(contrast(off, off, "#16171b") >= 4.5, off);
});
