import assert from "node:assert/strict";
import { test } from "node:test";
import { wholePixels } from "../../../src/ui/components/wholePixels.js";

test("a drawing's pixels are always a whole number of the screen's, as near the wanted size as that allows", () => {
  assert.equal(wholePixels(128, 256, 1), 256);
  assert.equal(wholePixels(128, 240, 1), 256);
  for (const ratio of [1, 1.25, 1.5, 2, 3]) for (const zoom of [0.4, 0.62, 1, 1.31, 2]) {
    const size = wholePixels(128, 256, ratio, zoom), each = (size * ratio * zoom) / 128;
    assert.ok(Math.abs(each - Math.round(each)) < 1e-9 && each >= 1 - 1e-9, `${ratio} ${zoom}: ${each}`);
    assert.ok(Math.abs(size - 256) <= 64 / (ratio * zoom) + 1e-9 || each < 1.01, `${ratio} ${zoom}: ${size}`);
  }
});
