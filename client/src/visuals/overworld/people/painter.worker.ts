/** Paints people's sheets away from the game's own thread, so nobody's coming into view or change of gear stalls it. */
import { paintSheet } from "../../../gfx/people/sheet.js";
import type { PaintAsked, PaintDone } from "./sheets.js";

self.onmessage = ({ data }: MessageEvent<PaintAsked>) => {
  const sheet = paintSheet(data.id, data.gear), done: PaintDone = { key: data.key, sheet };
  self.postMessage(done, { transfer: [sheet.rgba.buffer, sheet.facing.buffer] });
};
