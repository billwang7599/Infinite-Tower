import assert from "node:assert/strict";
import { test } from "node:test";
import type { Sheet } from "../../../../src/gfx/people/sheet.js";
import { paintersOf, type Painter } from "../../../../src/visuals/overworld/people/painters.js";
import type { PaintAsked } from "../../../../src/visuals/overworld/people/sheets.js";

class FakePainter implements Painter {
  onmessage: Painter["onmessage"] = null;
  onerror: Painter["onerror"] = null;
  asked: PaintAsked[] = [];
  stopped = false;
  postMessage(asked: PaintAsked): void { this.asked.push(asked); }
  terminate(): void { this.stopped = true; }
  answer(key: string, sheet: Sheet | null): void { this.onmessage?.({ data: { key, sheet } }); }
}

function studio(count: number) {
  const made: FakePainter[] = [], got: Record<string, Sheet | null> = {};
  const paint = paintersOf(() => { const p = new FakePainter(); made.push(p); return p; }, count);
  return { made, got, ask: (key: string) => paint({ key, id: "player", gear: {} }, (sheet) => { got[key] = sheet; }) };
}
const SHEET = {} as Sheet;

test("sheets are shared out between the painters, each going back to who asked", () => {
  const { made, got, ask } = studio(2);
  for (const key of ["a", "b", "c"]) ask(key);
  assert.deepEqual(made.map((p) => p.asked.length), [2, 1]);
  made[1]!.answer("b", SHEET);
  assert.deepEqual(got, { b: SHEET });
});

test("a sheet the painter couldn't paint comes back as none", () => {
  const { made, got, ask } = studio(1);
  ask("a");
  made[0]!.answer("a", null);
  assert.deepEqual(got, { a: null });
});

test("a painter that breaks down gives up all it had, and another takes its place", () => {
  const { made, got, ask } = studio(1);
  ask("a");
  ask("b");
  made[0]!.onerror?.();
  assert.deepEqual(got, { a: null, b: null });
  assert.ok(made[0]!.stopped);
  ask("c");
  made[1]!.answer("c", SHEET);
  assert.deepEqual(got, { a: null, b: null, c: SHEET });
});

test("a painter is only hired for work, so one that can't be loaded isn't replaced over and over", () => {
  const { made, got, ask } = studio(1);
  assert.equal(made.length, 0);
  ask("a");
  made[0]!.onerror?.();
  assert.deepEqual(got, { a: null });
  assert.equal(made.length, 1);
});
