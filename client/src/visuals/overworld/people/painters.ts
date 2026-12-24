/** The workers that paint people's sheets, and what each still has to do; one that breaks down is replaced. */
import type { Paint, PaintAsked, PaintDone } from "./sheets.js";
import type { Sheet } from "../../../gfx/people/sheet.js";

/** What's used of a Worker. */
export interface Painter {
  onmessage: ((e: { data: PaintDone }) => void) | null;
  onerror: (() => void) | null;
  postMessage(asked: PaintAsked): void;
  terminate(): void;
}

/** Two, so a crowd coming into view is dressed sooner without taking the whole machine. */
const PAINTERS = 2;

export const newPainter = (): Painter =>
  new Worker(new URL("./painter.worker.ts", import.meta.url), { type: "module" }) as Painter;

export function paintersOf(hire: () => Painter, count = PAINTERS): Paint {
  interface Seat { painter: Painter; waiting: Map<string, (sheet: Sheet | null) => void> }
  const seat = (): Seat => {
    const at: Seat = { painter: hire(), waiting: new Map() };
    at.painter.onmessage = ({ data: { key, sheet } }) => {
      const done = at.waiting.get(key);
      at.waiting.delete(key);
      done?.(sheet);
    };
    // It couldn't be loaded, or fell over: all it had is given back, to be asked for again.
    at.painter.onerror = () => {
      at.painter.terminate();
      seats[seats.indexOf(at)] = seat();
      for (const done of at.waiting.values()) done(null);
    };
    return at;
  };
  const seats: Seat[] = [];
  for (let i = 0; i < count; i++) seats.push(seat());
  return (asked, done) => {
    const { painter, waiting } = seats.reduce((a, b) => (b.waiting.size < a.waiting.size ? b : a));
    waiting.set(asked.key, done);
    painter.postMessage(asked);
  };
}
