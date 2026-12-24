import assert from "node:assert/strict";
import { test } from "node:test";
import { TOOLTIP_ROOM_PX, tooltipSpot } from "../../../../src/ui/hud/inventory/tooltipSpot.js";

const PANEL = { width: 800, height: 640 };

test("the tooltip hangs under the pointer, toward the panel's middle", () => {
  assert.deepEqual(tooltipSpot({ x: 100, y: 50 }, PANEL, 600), { left: 100, top: 70 });
  assert.deepEqual(tooltipSpot({ x: 700, y: 50 }, PANEL, 600), { right: 100, top: 70 });
});

test("low on the screen it stands over the pointer, so its last lines aren't cut off", () => {
  assert.deepEqual(tooltipSpot({ x: 100, y: 600 }, PANEL, TOOLTIP_ROOM_PX - 1), { left: 100, bottom: 52 });
});
