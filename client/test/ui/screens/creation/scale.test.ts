import assert from "node:assert/strict";
import { test } from "node:test";
import { creationScale } from "../../../../src/ui/screens/creation/styles.js";

const PADDING_PX = 64;
/** The soul, its name and the two sheets, as designed (px); at 820 and taller, the taller soul. */
const DESIGNED = { width: 960, height: 660 };

test("the creation screen stays as designed up to 1920 × 1080, then grows with the window and still fits it", () => {
  for (const [width, height] of [[1280, 720], [1600, 900], [1920, 1080]] as const) {
    assert.equal(creationScale({ width, height }), 1, `${width} × ${height}`);
  }
  for (const [width, height] of [[2560, 1080], [2560, 1440], [3440, 1440], [3840, 2160]] as const) {
    const scale = creationScale({ width, height });
    assert.ok(scale >= 1.3, `${width} × ${height}: ${scale.toFixed(2)}`);
    assert.ok(scale * DESIGNED.height <= height && scale * DESIGNED.width + PADDING_PX <= width, `${width} × ${height} doesn't fit`);
  }
});

test("in a window too small for it, the creation screen shrinks to fit", () => {
  for (const [width, height] of [[1280, 600], [1024, 576], [800, 600], [640, 900]] as const) {
    const scale = creationScale({ width, height });
    assert.ok(scale < 1 && scale > 0.5, `${width} × ${height}: ${scale.toFixed(2)}`);
    assert.ok(scale * DESIGNED.height <= height && scale * DESIGNED.width + PADDING_PX <= width, `${width} × ${height} doesn't fit`);
  }
});
