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
  interface Seat { painter: Painter | null; waiting: Map<string, (sheet: Sheet | null) => void> }
  const seats: Seat[] = Array.from({ length: count }, () => ({ painter: null, waiting: new Map() }));
  // Hired only once there's work: one whose file can't be loaded would otherwise be replaced without end.
  const hired = (at: Seat): Painter => {
    const painter = hire();
    painter.onmessage = ({ data: { key, sheet } }) => {
      const done = at.waiting.get(key);
      at.waiting.delete(key);
      done?.(sheet);
    };
    // It couldn't be loaded, or fell over: all it had is given back, to be asked for again.
    painter.onerror = () => {
      painter.terminate();
      const given = [...at.waiting.values()];
      at.painter = null;
      at.waiting.clear();
      for (const done of given) done(null);
    };
    return painter;
  };
  return (asked, done) => {
    const at = seats.reduce((a, b) => (b.waiting.size < a.waiting.size ? b : a));
    at.waiting.set(asked.key, done);
    (at.painter ??= hired(at)).postMessage(asked);
  };
}
