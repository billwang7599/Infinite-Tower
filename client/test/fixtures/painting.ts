import type { TestContext } from "node:test";
import { PAINT_AHEAD_GAP_MS } from "../../src/visuals/overworld/pictures.js";

/** Pictures painted ahead wait in one queue: a test with a fake clock leaves it empty, or the next one's never move. */
export function paintAll(t: TestContext): void {
  for (let i = 0; i < 100; i++) t.mock.timers.tick(PAINT_AHEAD_GAP_MS);
}
