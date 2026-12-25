import assert from "node:assert/strict";
import { test } from "node:test";
import { BUST_SIZE } from "../../../src/gfx/portraits/busts.js";
import { BUST_INSET_PX, fitDialogue } from "../../../src/ui/dialogue/fit.js";
import { CORE_CARD_LEFT_PX, CORE_CARD_WIDTH_PX, MARGIN_PX, type Size } from "../../../src/ui/hud/layout.js";

const SCREENS: Size[] = [
  { width: 800, height: 450 }, { width: 1110, height: 846 }, { width: 1280, height: 720 }, { width: 1600, height: 900 },
  { width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 900, height: 1200 },
];
const RATIOS = [1, 1.25, 1.5, 2, 3];
const CARD_RIGHT = CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX;

test("a bust's pixels are always a whole number of the screen's own", () => {
  for (const view of SCREENS) for (const pixelRatio of RATIOS) {
    const { bustPx } = fitDialogue({ view, pixelRatio, panelWidthPx: null });
    const each = (bustPx * pixelRatio) / BUST_SIZE;
    assert.ok(each >= 1 && Math.abs(each - Math.round(each)) < 1e-9, `${each} at ${view.width} x ${pixelRatio}`);
  }
});

test("big on a normal window, and smaller on a small one", () => {
  const at = (view: Size) => fitDialogue({ view, pixelRatio: 1, panelWidthPx: null }).bustPx;
  assert.ok(at({ width: 1280, height: 720 }) >= 216);
  assert.ok(at({ width: 1600, height: 900 }) >= 216);
  assert.ok(at({ width: 1920, height: 1080 }) > at({ width: 1600, height: 900 }));
  assert.ok(at({ width: 800, height: 450 }) < 216);
});

test("both busts fit on the box with room between them, and it stays clear of the core card", () => {
  for (const view of SCREENS) for (const pixelRatio of RATIOS) {
    const { left, widthPx, bustPx } = fitDialogue({ view, pixelRatio, panelWidthPx: null });
    const where = `${view.width}x${view.height} at ${pixelRatio}`;
    assert.ok(widthPx - 2 * (bustPx + BUST_INSET_PX) >= 32, where);
    assert.ok(left >= CARD_RIGHT + MARGIN_PX, where);
    assert.ok(Math.abs(left + widthPx / 2 - view.width / 2) <= 1, `${where}: in the middle`);
  }
});

test("on a normal window you both show between the busts, wherever round you they stand", () => {
  for (const view of SCREENS.filter((v) => v.width >= 1280)) {
    const { widthPx, bustPx } = fitDialogue({ view, pixelRatio: 1, panelWidthPx: null });
    // At the overworld's starting zoom: a tile is about 0.107 of the height, they stand up to 1.5 off, and half of
    // them is about 0.06 more.
    assert.ok(widthPx - 2 * (bustPx + BUST_INSET_PX) >= view.height * 2 * (1.5 * 0.107 + 0.055), `${view.width}`);
  }
});

test("with the character panel open it moves over, clear of the panel and still clear of the core card", () => {
  for (const view of SCREENS.filter((v) => v.width >= 1280)) {
    const { left, widthPx } = fitDialogue({ view, pixelRatio: 1, panelWidthPx: 336 });
    assert.ok(left + widthPx <= view.width - 336 - 2 * MARGIN_PX, `${view.width}`);
    assert.ok(left >= CARD_RIGHT + MARGIN_PX, `${view.width}`);
  }
});
