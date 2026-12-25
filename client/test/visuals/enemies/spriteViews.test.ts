import assert from "node:assert/strict";
import { test } from "node:test";
import { SPRITE_PX } from "../../../src/gfx/grid.js";
import { ENEMY_LOOKS } from "../../../src/visuals/enemies/index.js";
import type { SpriteDraw } from "../../../src/visuals/sprites.js";

const VIEWS = ["front", "frontQuarter", "backQuarter", "back"] as const;

function measured(draw: SpriteDraw) {
  const colors = new Set<string>();
  let left = Infinity, top = Infinity, right = 0, bottom = 0;
  draw((x, y, w, h, color) => {
    colors.add(color);
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + w); bottom = Math.max(bottom, y + h);
  });
  return { colors, left, top, right, bottom };
}

// The dummy looks alike all the way round, and Bram is drawn as the person he is.
for (const [id, { sprite }] of Object.entries(ENEMY_LOOKS).filter(([id]) => id !== "training-dummy" && id !== "bram")) {
  test(`${id}: every view stands as tall on the same ground as the side one, in its colours`, () => {
    const side = measured(sprite.draw);
    for (const view of VIEWS) {
      const draw = sprite.views?.[view];
      assert.ok(draw, `${view} is drawn`);
      const seen = measured(draw);
      assert.equal(seen.bottom, side.bottom, `${view}'s feet`);
      assert.equal(seen.top, side.top, `${view}'s top`);
      assert.ok(seen.left >= 0 && seen.right <= SPRITE_PX, `${view} fits its picture`);
      assert.deepEqual([...seen.colors].filter((c) => !side.colors.has(c)), [], `${view}'s colours`);
    }
  });
}
