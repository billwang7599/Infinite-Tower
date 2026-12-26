import assert from "node:assert/strict";
import { test } from "node:test";
import { BUST_SIZE } from "../../../src/gfx/portraits/busts.js";
import { PORTRAIT_SIZE } from "../../../src/gfx/portraits/pictures.js";
import { BETWEEN_SHARE, BUST_INSET_PX, fitDialogue, type BustsFit } from "../../../src/ui/dialogue/fit.js";
import { CORE_CARD_LEFT_PX, MARGIN_PX, type Size } from "../../../src/ui/hud/layout.js";
import { coreCardWidthPx } from "../../../src/ui/hud/vitals.js";

const SCREENS: Size[] = [
  { width: 800, height: 450 }, { width: 800, height: 500 }, { width: 1110, height: 846 }, { width: 1280, height: 720 },
  { width: 1600, height: 900 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 },
];
const TALL: Size = { width: 900, height: 1200 };
const RATIOS = [1, 1.25, 1.5, 2, 3];
const pastCard = (view: Size) => CORE_CARD_LEFT_PX + coreCardWidthPx(view.height) + MARGIN_PX;
const alone = (view: Size, pixelRatio = 1) => {
  const { busts, ...box } = fitDialogue({ view, pixelRatio, panelWidthPx: null });
  assert.ok(busts, `${view.width}x${view.height}`);
  return { ...box, busts };
};
const every = (check: (busts: BustsFit, pixelRatio: number, where: string) => void) => {
  for (const view of [...SCREENS, TALL]) for (const pixelRatio of RATIOS) {
    check(alone(view, pixelRatio).busts, pixelRatio, `${view.width}x${view.height} at ${pixelRatio}`);
  }
};
const whole = (n: number) => Math.abs(n - Math.round(n)) < 1e-9;

test("each bust's pixels are a whole number of the screen's own, and sit on them", () => {
  every(({ them, you }, pixelRatio, where) => {
    assert.ok(whole((them.sizePx * pixelRatio) / PORTRAIT_SIZE), where);
    assert.ok(whole((you.sizePx * pixelRatio) / BUST_SIZE), where);
    for (const { leftPx, topPx } of [them, you]) assert.ok(whole(leftPx * pixelRatio) && whole(topPx * pixelRatio), where);
  });
});

/** Eyes to chin, in each one's own pixels, and the eyes' row (measured on Wenna's picture and your drawing). */
const THEIRS = { face: 24, eyes: 52 }, YOURS = { face: 13.5, eyes: 29.5 };

test("your heads are nearly the same size and your eyes nearly level", () => {
  every(({ framePx, them, you }, _, where) => {
    const a = them.sizePx / PORTRAIT_SIZE, b = you.sizePx / BUST_SIZE, ratio = (YOURS.face * b) / (THEIRS.face * a);
    assert.ok(ratio > 0.9 && ratio < 1.15, `${where}: ${ratio}`);
    const off = (you.topPx + YOURS.eyes * b - (them.topPx + THEIRS.eyes * a)) / framePx;
    assert.ok(Math.abs(off) < 0.05, `${where}: ${off}`);
  });
});

test("your bust moves to meet eyes that are higher or lower than usual, but keeps its hair and never floats", () => {
  for (const view of SCREENS) for (const pixelRatio of RATIOS) {
    const at = (eyeRow: number) => fitDialogue({ view, pixelRatio, panelWidthPx: null, eyeRow }).busts!;
    const tops = [30, 45, 52, 60, 73, 90].map((row) => at(row).you.topPx);
    tops.slice(1).forEach((top, i) => assert.ok(top >= tops[i]!, `${tops}`));
    for (const row of [30, 90]) {
      const { you, framePx } = at(row);
      assert.ok(you.topPx + you.sizePx >= framePx - 1e-9 && you.topPx + 6 * (you.sizePx / BUST_SIZE) >= -1e-9, `${row}`);
    }
  }
  const { you, framePx } = fitDialogue({ view: { width: 1280, height: 720 }, pixelRatio: 1, panelWidthPx: null, eyeRow: 73 }).busts!;
  assert.ok(Math.abs(you.topPx + YOURS.eyes * 4 - 73 * 2) <= 1, `${you.topPx} of ${framePx}`);
});

test("neither floats over the box, nor loses the top of its hair", () => {
  every(({ framePx, you }, _, where) => {
    assert.ok(you.topPx + you.sizePx >= framePx - 1e-9, where);
    // Your hair starts on the seventh row.
    assert.ok(you.topPx + 6 * (you.sizePx / BUST_SIZE) >= 0, where);
  });
});

test("your shoulders stand in the middle of your end of the box, and never hang over it", () => {
  every(({ framePx, you }, _, where) => {
    // Your drawing's shoulders fill columns 6 to 70.
    const each = you.sizePx / BUST_SIZE, from = you.leftPx + 6 * each, to = you.leftPx + 71 * each;
    assert.ok(Math.abs(from - (framePx - to)) <= 1 + 1e-9, `${where}: ${from} and ${framePx - to}`);
    assert.ok(from > -BUST_INSET_PX / 2 && to < framePx + BUST_INSET_PX / 2, where);
  });
});

test("big on a normal window, and smaller on a small one", () => {
  const at = (width: number, height: number) => alone({ width, height }).busts.framePx;
  assert.equal(at(1280, 720), 256);
  assert.equal(at(1920, 1080), 384);
  assert.equal(at(800, 500), 128);
});

test("there's the promised room between the busts for the two of you, and it all stays clear of the core card", () => {
  for (const view of SCREENS) for (const pixelRatio of RATIOS) {
    const { left, widthPx, busts } = alone(view, pixelRatio), where = `${view.width}x${view.height} at ${pixelRatio}`;
    assert.ok(widthPx - 2 * (busts.framePx + BUST_INSET_PX) >= view.height * BETWEEN_SHARE - 1, where);
    assert.ok(left >= pastCard(view), where);
    assert.ok(Math.abs(left + widthPx / 2 - view.width / 2) <= 1, `${where}: in the middle`);
  }
});

test("with a panel open nothing of it goes under the panel: the busts shrink, then go", () => {
  for (const view of SCREENS.filter((v) => v.width >= 1110)) for (const panelWidthPx of [336, 560, 700]) {
    const { left, widthPx, busts } = fitDialogue({ view, pixelRatio: 1, panelWidthPx }), where = `${view.width}, ${panelWidthPx}`;
    assert.ok(left + widthPx <= view.width - panelWidthPx - 2 * MARGIN_PX, where);
    assert.ok(left >= CORE_CARD_LEFT_PX && widthPx >= 260, where);
    if (busts) assert.ok(left >= pastCard(view) && widthPx - 2 * (busts.framePx + BUST_INSET_PX) >= 91, where);
  }
  assert.equal(fitDialogue({ view: { width: 1280, height: 720 }, pixelRatio: 1, panelWidthPx: 336 }).busts?.framePx, 256);
  assert.equal(fitDialogue({ view: { width: 1110, height: 846 }, pixelRatio: 1, panelWidthPx: 700 }).busts, null);
});
