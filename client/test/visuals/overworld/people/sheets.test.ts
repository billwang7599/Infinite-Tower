import assert from "node:assert/strict";
import { test } from "node:test";
import type { Sheet } from "../../../../src/gfx/people/sheet.js";
import { SheetShelf, type PaintAsked } from "../../../../src/visuals/overworld/people/sheets.js";

function shelf() {
  const asked: PaintAsked[] = [], dropped: string[] = [], finish: (() => void)[] = [];
  const s = new SheetShelf<string>((a, done) => {
    asked.push(a);
    finish.push(() => done({} as Sheet));
  }, (key) => key, (made) => dropped.push(made));
  return { s, asked, dropped, finish };
}

test("everyone in the same look and gear shares one sheet, painted once", () => {
  const { s, asked, finish } = shelf(), a = s.take("player", { rightHand: "sword" }), b = s.take("player", { rightHand: "sword" });
  assert.equal(a, b);
  assert.equal(asked.length, 1);
  assert.equal(s.get(a), null, "not painted yet");
  finish[0]!();
  assert.equal(s.get(a), a);
  s.take("player", { rightHand: "sword" });
  assert.equal(asked.length, 1);
});

test("a sheet someone has on is never dropped; of the rest only the last few are kept", () => {
  const { s, dropped, finish } = shelf(), worn = s.take("player", {});
  const hands = ["sword", "longsword", "greatsword", "wooden-sword", "kobold-blade", "kobold-greatsword", "training-bow", "skillbook"] as const;
  for (const item of hands) s.let(s.take("player", { rightHand: item }));
  for (const done of finish) done();
  assert.equal(dropped.length, 2);
  assert.ok(s.get(worn) && !dropped.includes(worn));
});
