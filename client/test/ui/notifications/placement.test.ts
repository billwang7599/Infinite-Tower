import assert from "node:assert/strict";
import { test } from "node:test";
import { NOTICE_MIN_WIDTH_PX, placeNotices, PROMPT_CLEAR_HALF_PX } from "../../../src/ui/notifications/placement.js";

const FULL_HD = { width: 1920, height: 1080 };

test("with nothing open, the stack sits in the bottom-right corner", () => {
  const at = placeNotices({ view: FULL_HD, panelWidthPx: null, promptUp: false, talkRightPx: null });
  assert.equal(at.corner, "bottomRight");
  assert.equal(at.right, 16);
  assert.equal(at.bottom, 16);
});

test("with the Interact prompt up, the corner stack rises above it", () => {
  const at = placeNotices({ view: FULL_HD, panelWidthPx: null, promptUp: true, talkRightPx: null });
  assert.ok(at.bottom! > 16 + 46);
});

test("a narrow panel: the stack goes beside it, and never reaches the middle of the screen", () => {
  const at = placeNotices({ view: FULL_HD, panelWidthPx: 380, promptUp: true, talkRightPx: null });
  assert.equal(at.corner, "bottomRight");
  const right = at.right!, left = FULL_HD.width - right - at.widthPx;
  assert.ok(right >= 16 + 380 + 16, "clear of the panel");
  assert.ok(left >= FULL_HD.width / 2 + PROMPT_CLEAR_HALF_PX, `left edge ${left} reaches the middle`);
  assert.ok(at.widthPx >= NOTICE_MIN_WIDTH_PX);
});

test("a wide panel (the bag): the stack moves to the top-left corner, under the bars, clear of the panel", () => {
  for (const view of [FULL_HD, { width: 1280, height: 720 }]) {
    const panelWidthPx = view.width * 0.55;
    const at = placeNotices({ view, panelWidthPx, promptUp: true, talkRightPx: null });
    assert.equal(at.corner, "topLeft", `${view.width}`);
    assert.equal(at.left, 16);
    assert.ok(at.top! >= 88, "under the name and bars");
    assert.ok(16 + at.widthPx <= view.width - 16 - panelWidthPx - 16, "clear of the panel");
    assert.ok(16 + at.widthPx <= view.width / 2 - PROMPT_CLEAR_HALF_PX, "clear of the middle");
  }
});

test("never narrower than the minimum, even when no room is wide enough", () => {
  const at = placeNotices({ view: { width: 1024, height: 576 }, panelWidthPx: 880, promptUp: false, talkRightPx: null });
  assert.ok(at.widthPx >= NOTICE_MIN_WIDTH_PX);
});

test("while someone's talking: beside the conversation where there's room, else top right, under the buttons", () => {
  const roomy = placeNotices({ view: FULL_HD, panelWidthPx: null, promptUp: false, talkRightPx: 1370 });
  assert.equal(roomy.corner, "bottomRight");
  const snug = placeNotices({ view: { width: 1280, height: 720 }, panelWidthPx: null, promptUp: false, talkRightPx: 998 });
  assert.equal(snug.corner, "bottomRight");
  assert.ok(1280 - snug.right! - snug.widthPx >= 998 + 16, "clear of it");
  const tight = placeNotices({ view: { width: 900, height: 506 }, panelWidthPx: null, promptUp: false, talkRightPx: 702 });
  assert.equal(tight.corner, "topRight");
  assert.ok(tight.top! >= 48, "under the buttons");
});

test("talking with a side panel open: the top-left corner, since the conversation has the bottom", () => {
  const at = placeNotices({ view: FULL_HD, panelWidthPx: 336, promptUp: false, talkRightPx: 1370 });
  assert.equal(at.corner, "topLeft");
});
