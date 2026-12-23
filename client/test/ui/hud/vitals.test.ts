import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHAT_FADE, chatOpacity, CHIP, chipTransition, coreCardWidthPx, fillTransition, hpLow, staminaState,
} from "../../../src/ui/hud/vitals.js";

test("stamina reads full, ok, low, then empty", () => {
  assert.equal(staminaState(1), "full");
  assert.equal(staminaState(0.6), "ok");
  assert.equal(staminaState(0.2), "low");
  assert.equal(staminaState(0.001), "empty");
  assert.equal(staminaState(0), "empty");
});

test("HP is low under a third", () => {
  assert.equal(hpLow(0.5), false);
  assert.equal(hpLow(0.25), true);
  assert.equal(hpLow(0), false, "nothing left to warn about once it's gone");
});

test("the damage chunk holds at the old value, then drains at a steady rate; healing snaps it", () => {
  const hit = chipTransition(0.8, 0.4);
  assert.match(hit, new RegExp(`^width ${(0.4 / CHIP.drainPerSec).toFixed(2)}s .* ${CHIP.holdSec}s$`));
  assert.equal(chipTransition(0.4, 0.8), "none");
  assert.equal(chipTransition(0.4, 0.4), "none");
});

test("the fill eases quickly down and a little slower up, never a jump", () => {
  assert.match(fillTransition(0.8, 0.4), /^width 0\.\d+s ease-out$/);
  assert.match(fillTransition(0.4, 0.8), /^width 0\.\d+s ease-out$/);
  const down = Number(fillTransition(0.8, 0.4).split(" ")[1]!.slice(0, -1));
  const up = Number(fillTransition(0.4, 0.8).split(" ")[1]!.slice(0, -1));
  assert.ok(down < up && down <= 0.2);
});

test("the core card shrinks on short screens and stops growing at its full size", () => {
  assert.equal(coreCardWidthPx(1080), 128);
  assert.equal(coreCardWidthPx(720), 120);
  assert.equal(coreCardWidthPx(576), 96);
  assert.equal(coreCardWidthPx(300), 80);
});

test("chat stays up while read, then fades out when idle; open, it never fades", () => {
  assert.equal(chatOpacity(0, false), 1);
  assert.equal(chatOpacity(CHAT_FADE.holdSec - 0.1, false), 1);
  assert.equal(chatOpacity(CHAT_FADE.holdSec + CHAT_FADE.fadeSec, false), 0);
  assert.equal(chatOpacity(999, true), 1);
});
