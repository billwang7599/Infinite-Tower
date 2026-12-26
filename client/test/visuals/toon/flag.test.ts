import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { toonIn } from "../../../src/visuals/toon/flag.js";

describe("toonIn", () => {
  test("on by default; ?toon=0 draws the fighters the old way, for comparing", () => {
    assert.equal(toonIn(""), true);
    assert.equal(toonIn("?debug"), true);
    assert.equal(toonIn("?toon=1"), true);
    assert.equal(toonIn("?toon=0"), false);
    assert.equal(toonIn("?debug&toon=0&cam=shoulder"), false);
  });
});
