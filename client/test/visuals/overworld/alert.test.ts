import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { SPRITE_PX } from "../../../src/gfx/grid.js";
import { drawAlert } from "../../../src/visuals/characters.js";
import { ENEMY_LOOKS } from "../../../src/visuals/enemies/index.js";
import { ALERT_TILES, alertSpot } from "../../../src/visuals/overworld/alert.js";
import { FOOT_SHARE } from "../../../src/visuals/overworld/scene.js";

let tailPx = 0;
drawAlert((_x, y, _w, h) => { tailPx = Math.max(tailPx, y + h); });

describe('the "!" over a monster that has seen you', () => {
  for (const [id, { sprite: { sizeTiles, headTopPx } }] of Object.entries(ENEMY_LOOKS)) {
    test(`${id}: its tail ends just above the head, however far they lean`, () => {
      for (const leanRad of [0, 0.3, 0.7]) {
        const { back, up } = alertSpot(sizeTiles, headTopPx, leanRad);
        const alongPicture = Math.hypot(back, up);
        assert.ok(Math.abs(Math.atan2(back, up) - leanRad) < 1e-9, "goes along their picture");
        const head = sizeTiles * (1 - FOOT_SHARE - headTopPx / SPRITE_PX);
        const tail = alongPicture + ALERT_TILES * (1 - tailPx / SPRITE_PX);
        assert.ok(tail - head > 0.02 && tail - head < 0.12, `${tail - head} tiles over it at lean ${leanRad}`);
      }
    });
  }
});
