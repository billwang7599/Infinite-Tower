/** Paints people's sheets away from the game's own thread, so nobody's coming into view or change of gear stalls it. */
import { paintSheet, type Sheet } from "../../../gfx/people/sheet.js";
import type { PaintAsked, PaintDone } from "./sheets.js";

self.onmessage = ({ data: { key, id, gear } }: MessageEvent<PaintAsked>) => {
  let sheet: Sheet | null = null;
  try {
    sheet = paintSheet(id, gear);
  } catch (e) {
    console.error(`couldn't paint ${key}`, e);
  }
  self.postMessage({ key, sheet } satisfies PaintDone, { transfer: sheet ? [sheet.rgba.buffer, sheet.facing.buffer] : [] });
};
