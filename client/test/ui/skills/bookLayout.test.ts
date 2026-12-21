import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ELEMENTS, FORMS, MODIFIERS } from "@infinite-tower/shared";
import { BOOK_SIZES, bookFits, bookHeight, wordsHeight } from "../../../src/ui/skills/bookLayout.js";

// The game screen is at most 16:9 and the smallest one we draw for is 1024x576.
const SCREENS = [{ w: 1024, h: 576 }, { w: 1280, h: 720 }, { w: 1920, h: 1080 }, { w: 2560, h: 1440 }];

describe("the full-size skillbook", () => {
  test("fits every 16:9 screen from 1024x576 up without scrolling", () => {
    for (const { w, h } of SCREENS) {
      assert.ok(bookFits(h), `${w}x${h}: the book is ${bookHeight()} px tall, more than ${h} less its margins`);
    }
  });

  test("gives the word lists room for every word of the longest kind, its label included", () => {
    const longest = Math.max(FORMS.length, ELEMENTS.length, MODIFIERS.length);
    const { kindLabelPx, wordRowPx, wordGapPx } = BOOK_SIZES;
    assert.ok(wordsHeight() >= kindLabelPx + longest * (wordRowPx + wordGapPx));
  });

  test("keeps its carousel's tiles inside their row", () => {
    assert.ok(BOOK_SIZES.tilePx <= BOOK_SIZES.carouselPx);
  });
});
