import assert from "node:assert/strict";
import { test } from "node:test";
import { hob, hobHead } from "../../../src/gfx/portraits/busts/hob.js";
import { nim, nimHead } from "../../../src/gfx/portraits/busts/nim.js";
import { player } from "../../../src/gfx/portraits/busts/player.js";
import { ysolde, ysoldeHead } from "../../../src/gfx/portraits/busts/ysolde.js";
import type { Canvas } from "../../../src/gfx/portraits/canvas.js";
import { PLAYER_FACE, rowSpans } from "../../../src/gfx/portraits/head.js";

/** Over the ears, where nothing but the head is drawn (Nim's tail starts further back). */
const ROW = 19, BACK = 55;

function headWidth(c: Canvas): number {
  const xs = [...Array(BACK).keys()].filter((x) => c.pixels[ROW * c.width + x] !== null);
  return xs.at(-1)! - xs[0]! + 1;
}

const width = ([from, to]: readonly [number, number]) => to - from + 1;
const yours = rowSpans(PLAYER_FACE), yourHead = headWidth(player({ hair: "short", hairColor: "black" }));

for (const [name, draw, head] of [["Nim", nim, nimHead], ["Hob", hob, hobHead], ["Ysolde", ysolde, ysoldeHead]] as const) {
  test(`${name}'s head is as big as the player's, hair and all`, () => {
    assert.ok(headWidth(draw()) >= yourHead - 2, `${headWidth(draw())} wide, the player's ${yourHead}`);
  });

  test(`${name}'s face and chin are no smaller than the player's`, () => {
    const rows = rowSpans(head.face);
    assert.ok(Math.max(...rows.map(width)) >= Math.max(...yours.map(width)));
    assert.ok(width(rows.at(-1)!) >= width(yours.at(-1)!));
    assert.equal(head.face.top + rows.length, PLAYER_FACE.top + yours.length);
  });
}
