import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ELEMENTS, FORMS, MODIFIERS } from "@infinite-tower/shared";
import {
  CHANT_LAYOUT, CHANT_SIZES, chantBox, chantHeight, chipRows, columnWidths,
} from "../../../src/ui/skills/chantLayout.js";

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
      // The foe's name tops its bar at a fixed height (BattleHud's bottom-12, the bar, the name's line).
      assert.ok(h - (box.top + box.height) >= 48 + 7 + 6 + 22.5, `${w}x${h}: covers the foe's name`);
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

// Every word you could know, by kind: the most the panel ever lists.
const ALL_WORDS = [FORMS.length, ELEMENTS.length, MODIFIERS.length];

describe("the chant panel's words all fit", () => {
  test("every row of words, with the carousel, cost and Release, fits in the panel on every screen", () => {
    for (const { w, h } of SCREENS) {
      const box = chantBox(w, h);
      const needed = chantHeight(box.width, ALL_WORDS);
      assert.ok(needed <= box.height, `${w}x${h}: needs ${needed.toFixed(1)} px, has ${box.height.toFixed(1)}`);
    }
  });

  test("a kind's label leads its first row, and its words wrap onto rows below", () => {
    const { labelWidthPx: label, chipWidthPx: chip, chipGapPx: gap } = CHANT_SIZES;
    assert.equal(chipRows(label + gap + chip, 1), 1);
    assert.equal(chipRows(label + gap + chip, 2), 2);
    assert.equal(chipRows(label + 2 * (gap + chip), 4), 2);
    assert.equal(chipRows(label, 0), 1);
  });

  test("the kinds' columns share the width by what each holds, and fill it", () => {
    const widths = columnWidths(700, ALL_WORDS);
    const { columnGapPx } = CHANT_SIZES;
    assert.ok(Math.abs(widths.reduce((a, b) => a + b, 0) + 2 * columnGapPx - 700) < 1e-6);
    assert.ok(widths[0]! < widths[1]! && widths[1]! < widths[2]!);
  });
});
