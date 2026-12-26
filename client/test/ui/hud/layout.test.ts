import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { COMPASS } from "../../../src/ui/hud/compassMarks.js";
import {
  CORE_CARD_LEFT_PX, CORE_CARD_WIDTH_PX, fitCompass, fitFoeBar, fitPanel, FOE_BAR_WIDTH_PX, MARGIN_PX, stacksGrids, statusOf, TOP_RIGHT,
  vitalsWidthPx,
  type Size,
} from "../../../src/ui/hud/layout.js";

const SCREENS: Size[] = [
  { width: 1280, height: 720 }, { width: 1366, height: 768 }, { width: 1440, height: 810 },
  { width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 900, height: 1200 },
  { width: 1110, height: 846 }, { width: 800, height: 450 },
];
const PANELS: Size[] = [{ width: 336, height: 520 }, { width: 1078, height: 540 }, { width: 1078, height: 760 }];

describe("fitPanel", () => {
  test("a panel with room keeps its size", () => {
    assert.equal(fitPanel({ width: 336, height: 520 }, { width: 1920, height: 1080 }).scale, 1);
    assert.equal(fitPanel({ width: 1078, height: 540 }, { width: 1280, height: 720 }).scale, 1);
  });

  test("a panel too big for the view shrinks, never grows", () => {
    const fit = fitPanel({ width: 1078, height: 540 }, { width: 1110, height: 846 });
    assert.ok(fit.scale < 1 && fit.scale > 0.75);
  });

  test("on every screen, every panel stays on it and clear of the status block and the core card", () => {
    for (const view of SCREENS) {
      for (const panel of PANELS) {
        const { top, right, scale } = fitPanel(panel, view);
        const left = view.width - right - panel.width * scale, bottom = top + panel.height * scale;
        const where = `${panel.width}x${panel.height} on ${view.width}x${view.height}`;
        assert.ok(right >= MARGIN_PX && bottom <= view.height - MARGIN_PX + 1e-9, where);
        assert.ok(left >= CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX, where);
        const status = statusOf(view);
        assert.ok(left >= status.right || top >= status.bottom, where);
      }
    }
  });
});

describe("fitFoeBar", () => {
  // The bag as a fight shows it (no pile, no shop): 708 px measured at 1280 x 720.
  const BAG_PX = 708;

  test("with no side panel open it keeps its own place, bottom centre", () => {
    assert.equal(fitFoeBar({ width: 1280, height: 720 }, null), null);
  });

  test("with the bag open it moves into the room left of it, clear of the core card, as wide as fits", () => {
    for (const view of SCREENS.filter((v) => v.width >= 1280 && v.width >= v.height)) {
      const fit = fitFoeBar(view, BAG_PX)!;
      const where = `${view.width}x${view.height}`;
      assert.ok(fit, where);
      assert.ok(fit.left >= CORE_CARD_LEFT_PX + CORE_CARD_WIDTH_PX + MARGIN_PX, where);
      assert.ok(fit.left + fit.widthPx <= view.width - MARGIN_PX - BAG_PX - MARGIN_PX, where);
      assert.ok(fit.widthPx >= 300 && fit.widthPx <= FOE_BAR_WIDTH_PX, where);
    }
  });

  test("with no room beside the panel it keeps its own place", () => {
    assert.equal(fitFoeBar({ width: 1280, height: 720 }, 1078), null);
  });
});

describe("stacksGrids", () => {
  test("only in a window taller than it's wide", () => {
    assert.equal(stacksGrids({ width: 900, height: 1200 }), true);
    assert.equal(stacksGrids({ width: 1280, height: 720 }), false);
  });
});

describe("fitCompass", () => {
  test("in the top row, centred, when it fits between the status block and the top-right buttons", () => {
    assert.ok(fitCompass({ width: 1920, height: 1080 }).top < TOP_RIGHT.bottom);
    assert.ok(fitCompass({ width: 1366, height: 768 }).top < TOP_RIGHT.bottom);
  });

  test("a 1366 x 657 window's 16:9 view keeps it just under the top row, not under the status block", () => {
    assert.equal(fitCompass({ width: 1168, height: 657 }).top, TOP_RIGHT.bottom + MARGIN_PX / 2);
  });

  test("on every screen, it's on it and clear of the status block and the top-right buttons", () => {
    for (const view of SCREENS) {
      const { top } = fitCompass(view);
      const left = (view.width - COMPASS.widthPx) / 2, right = left + COMPASS.widthPx;
      const where = `${view.width}x${view.height}`;
      assert.ok(left >= MARGIN_PX && top + COMPASS.heightPx <= view.height, where);
      const status = statusOf(view);
      assert.ok(left >= status.right + MARGIN_PX || top >= status.bottom, where);
      assert.ok(right <= view.width - MARGIN_PX - TOP_RIGHT.widthPx - MARGIN_PX || top >= TOP_RIGHT.bottom, where);
    }
  });
});

describe("vitalsWidthPx", () => {
  test("the bars widen on wide screens", () => {
    assert.equal(vitalsWidthPx(1280), 300);
    assert.ok(vitalsWidthPx(1920) > vitalsWidthPx(1280));
  });
});
