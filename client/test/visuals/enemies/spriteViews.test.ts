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

/** Which colour each pixel ends up. */
function painted(draw: SpriteDraw): string[] {
  const out = new Array<string>(SPRITE_PX * SPRITE_PX).fill("");
  draw((x, y, w, h, color) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) out[j * SPRITE_PX + i] = color;
  });
  return out;
}

test("the Quarry Warden's views are clearly different: a tenth of the picture or more changes from each to the next", () => {
  const { draw, views } = ENEMY_LOOKS["quarry-warden"].sprite;
  const round = [views!.front!, views!.frontQuarter!, draw, views!.backQuarter!, views!.back!].map(painted);
  round.slice(1).forEach((view, i) => {
    const changed = view.filter((c, p) => c !== round[i]![p]).length;
    assert.ok(changed >= view.length / 10, `${i} to ${i + 1}: ${changed} pixels`);
  });
});

// What it holds up (a sword, a staff) is out at the picture's sides.
const HEAD_COLUMNS = { from: 6, to: 18 };
for (const [id, { sprite }] of Object.entries(ENEMY_LOOKS)) {
  test(`${id}: its head's top row is the topmost drawn in every view, weapons aside`, () => {
    for (const [view, draw] of Object.entries({ side: sprite.draw, ...sprite.views })) {
      const at = painted(draw).findIndex((c, p) => c && p % SPRITE_PX >= HEAD_COLUMNS.from && p % SPRITE_PX < HEAD_COLUMNS.to);
      assert.equal(Math.floor(at / SPRITE_PX), sprite.headTopPx, view);
    }
  });
}
