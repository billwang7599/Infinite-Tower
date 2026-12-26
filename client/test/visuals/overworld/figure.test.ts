import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import { LOOK_OPTIONS, PLAYER_LOOK } from "@infinite-tower/shared";
import { VIEWS, type Picture } from "../../../src/gfx/look/art.js";
import { CHIBI_FACINGS, drawChibi } from "../../../src/gfx/look/look.js";
import { NPC_LOOKS } from "../../../src/visuals/npcs/index.js";
import {
  FIGURE_VERTICES, figurePositions, figureQuad, PERSON_FOOT_SHARE, raiseFigure, STRETCHED_ROW,
} from "../../../src/visuals/overworld/figure.js";
import { standingQuad } from "../../../src/visuals/overworld/scene.js";

const SIZE = 1.6, PIXEL = SIZE / VIEWS.chibi.height;
const lowestRow = ({ width, rgba }: Picture) => {
  let last = -1;
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]) last = Math.floor(i / 4 / width);
  return last;
};
/** The height of the top edge of a row of the picture, over the ground. */
const heightOf = (row: number, riseTiles: number) => {
  const at = figurePositions(SIZE, riseTiles), cuts = [0, STRETCHED_ROW, STRETCHED_ROW + 1, VIEWS.chibi.height];
  const i = Math.max(1, cuts.findIndex((cut) => row <= cut)), y = (cut: number) => at[cut * 6 + 1]!;
  return y(i - 1) + ((y(i) - y(i - 1)) * (row - cuts[i - 1]!)) / (cuts[i]! - cuts[i - 1]!);
};

describe("people stand on the ground", () => {
  test("everyone's soles are drawn just at it, none of a boot under it", () => {
    const looks = [...LOOK_OPTIONS.body.map((body) => ({ ...PLAYER_LOOK, body })), ...Object.values(NPC_LOOKS).map((n) => n.look)];
    for (const look of looks) for (const facing of CHIBI_FACINGS) {
      const under = VIEWS.chibi.height - 1 - lowestRow(drawChibi(look, facing));
      assert.equal(under / VIEWS.chibi.height, PERSON_FOOT_SHARE, `${JSON.stringify(look)} ${facing}`);
    }
    assert.ok(Math.abs(heightOf(VIEWS.chibi.height - 1, 0)) < 1e-9);
  });

  test("rising a pixel takes up all but their boots, which stay where they are", () => {
    for (const row of [0, 10, STRETCHED_ROW]) assert.ok(Math.abs(heightOf(row, PIXEL) - heightOf(row, 0) - PIXEL) < 1e-9);
    for (const row of [STRETCHED_ROW + 1, 29, 31]) assert.equal(heightOf(row, PIXEL), heightOf(row, 0));
  });

  test("at rest the picture is drawn as on a plain quad", () => {
    const scene = new Scene(new NullEngine());
    const mesh = figureQuad(scene, "figure", SIZE), plain = standingQuad(scene, "plain", SIZE, SIZE, PERSON_FOOT_SHARE);
    // The corners' place and what of the picture is there; between them both are even.
    const corners = (m: typeof mesh) => {
      const p = m.getVerticesData(VertexBuffer.PositionKind)!, uv = m.getVerticesData(VertexBuffer.UVKind)!;
      return Array.from({ length: p.length / 3 }, (_, i) =>
        ({ x: p[i * 3]!, y: p[i * 3 + 1]!, u: uv[i * 2]!, v: uv[i * 2 + 1]! }));
    };
    assert.equal(corners(mesh).length, FIGURE_VERTICES);
    const low = corners(plain).find((c) => c.u === 0 && c.v === 0)!, high = corners(plain).find((c) => c.u === 1 && c.v === 1)!;
    for (const c of corners(mesh)) {
      assert.ok(Math.abs(c.x - (low.x + (high.x - low.x) * c.u)) < 1e-6);
      assert.ok(Math.abs(c.y - (low.y + (high.y - low.y) * c.v)) < 1e-6);
    }
    raiseFigure(mesh, SIZE, PIXEL);
    assert.ok(Math.abs(corners(mesh)[0]!.y - high.y - PIXEL) < 1e-6);
  });
});
