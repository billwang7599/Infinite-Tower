import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CHANT_LAYOUT, chantBox } from "../../../src/ui/skills/chantLayout.js";

// The crosshair sits at the screen's centre and the locked foe just beyond it: the middle third, side to side and up
// and down, is theirs while you chant.
const SCREENS = [{ w: 1280, h: 720 }, { w: 1920, h: 1080 }, { w: 1024, h: 576 }, { w: 2560, h: 1440 }];

describe("the chant panel while you aim", () => {
  test("lies wholly in the lower third, clear of the crosshair and the foe", () => {
    for (const { w, h } of SCREENS) {
      const box = chantBox(w, h);
      assert.ok(box.top >= (2 * h) / 3 - 0.5, `${w}x${h}: top ${box.top} reaches above the lower third`);
      assert.ok(box.top + box.height <= h, `${w}x${h}: runs off the bottom`);
      assert.ok(box.height > 0 && box.width > 0, `${w}x${h}: has a size`);
    }
  });

  test("leaves the foe's bar along the bottom edge uncovered", () => {
    for (const { w, h } of SCREENS) {
      const box = chantBox(w, h);
      assert.ok(h - (box.top + box.height) >= CHANT_LAYOUT.bottomShare * h - 0.5, `${w}x${h}`);
    }
  });

  test("is centred and stays narrower than the screen", () => {
    for (const { w, h } of SCREENS) {
      const box = chantBox(w, h);
      assert.ok(Math.abs(box.left + box.width / 2 - w / 2) < 0.5, `${w}x${h}: centred`);
      assert.ok(box.width <= w * CHANT_LAYOUT.widthShare + 0.5 && box.width <= CHANT_LAYOUT.maxWidthPx, `${w}x${h}`);
    }
  });
});
