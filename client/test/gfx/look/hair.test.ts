/** The chibi's hair: close to the head, no scalp, a clean outline, its tie in one place, under either hat. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LOOK_OPTIONS, PLAYER_LOOK, type Look } from "@infinite-tower/shared";
import { VIEWS, type ChibiFacing, type Picture } from "../../../src/gfx/look/art.js";
import { HAIR_STYLES } from "../../../src/gfx/look/hair/index.js";
import { CHIBI_FACINGS, drawChibi } from "../../../src/gfx/look/look.js";
import { ACCENTS, HAIR, SKIN } from "../../../src/gfx/look/palette.js";
import { Pen, Pixels } from "../../../src/gfx/look/pixels.js";
import { wornWear } from "../../../src/gfx/look/worn/index.js";

type Cut = Look["hair"];
const SIZE = VIEWS.chibi.width;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const GREEN = { ...PLAYER_LOOK, hairColor: "green", skin: "porcelain", accent: "crimson" } as const;
const hexAt = (pic: Picture, x: number, y: number) =>
  `#${[0, 1, 2].map((c) => pic.rgba[(y * SIZE + x) * 4 + c]!.toString(16).padStart(2, "0")).join("")}`;
const columns = (pic: Picture, y: number, colors: readonly string[]) =>
  range(0, SIZE - 1).filter((x) => pic.rgba[(y * SIZE + x) * 4 + 3] && colors.includes(hexAt(pic, x, y)));
const each = (run: (hair: Cut, facing: ChibiFacing, name: string) => void) => {
  for (const hair of LOOK_OPTIONS.hair) for (const facing of CHIBI_FACINGS) run(hair, facing, `${hair} ${facing}`);
};

/** The columns a cut's hair takes in each row, the layer over the head only (no tail behind it from the front). */
const overHead = (hair: Cut, facing: ChibiFacing): number[][] => {
  const px = new Pixels(SIZE, SIZE);
  // Hair needs no body to be drawn against.
  HAIR_STYLES[hair].chibi![facing]!.hair!(new Pen(px, 0), undefined as never);
  return range(0, SIZE - 1).map((y) => range(0, SIZE - 1).filter((x) => px.materialAt(x, y)));
};
const lastRow = (rows: number[][]) => Math.max(...rows.map((r, y) => (r.length ? y : 0)));
/** Without the tail, which may reach further. */
const cap = (rows: number[][], hair: Cut) => (hair === "ponytail" ? rows.map((r) => r.filter((x) => x <= 24)) : rows);

describe("the chibi's hair", () => {
  test("sits close to the head: at most 18 pixels wide, its top no higher than row 3", () => {
    each((hair, facing, name) => {
      const rows = cap(overHead(hair, facing), hair).filter((r) => r.length);
      const width = Math.max(...rows.map((r) => r.at(-1)! - r[0]! + 1));
      assert.ok(width >= 16 && width <= 18, `${name}: ${width} wide`);
      assert.deepEqual(overHead(hair, facing).slice(0, 3).flat(), [], name);
    });
  });

  test("ends at its own length: short at the nape, the bob at the jaw, long past the shoulders", () => {
    const ends = { short: [15, 18], bob: [18, 19], long: [23, 25] } as const;
    for (const [hair, [least, most]] of Object.entries(ends)) for (const facing of CHIBI_FACINGS) {
      const bottom = lastRow(overHead(hair as Cut, facing));
      assert.ok(bottom >= least && bottom <= most, `${hair} ${facing} ends on row ${bottom}`);
    }
  });

  test("long hair falls past both shoulders from the front, and never narrows into a bulb from behind", () => {
    const front = overHead("long", "front");
    for (const y of range(20, 23)) assert.ok(front[y]!.some((x) => x < 11) && front[y]!.some((x) => x > 20), `row ${y}`);
    const widths = overHead("long", "back").slice(9, 22).map((r) => r.length);
    assert.ok(Math.min(...widths) >= 14, `${widths}`);
  });

  test("no scalp shows above the brow, and none at all from behind, on any face or body", () => {
    for (const face of LOOK_OPTIONS.face) for (const body of LOOK_OPTIONS.body) each((hair, facing, name) => {
      const pic = drawChibi({ ...GREEN, hair, face, body }, facing), behind = facing === "back";
      for (const y of range(0, behind ? 16 : 8)) {
        const skin = columns(pic, y, SKIN.porcelain).filter((x) => !(behind && (x < 8 || x > 23))); // the ears
        assert.deepEqual(skin, [], `${name} ${face} ${body}, row ${y}`);
      }
    });
  });

  test("the bob and long hair cover the near cheek from a quarter behind", () => {
    for (const hair of ["bob", "long"] as const) for (const y of range(3, 18)) {
      assert.deepEqual(columns(drawChibi({ ...GREEN, hair }, "backQuarter"), y, SKIN.porcelain), [], `${hair}, row ${y}`);
    }
  });

  // One row or column sticking out alone past both neighbours is a bump.
  test("its outline has no one-pixel bumps or dents down either side", () => {
    each((hair, facing, name) => {
      const rows = cap(overHead(hair, facing), hair);
      const last = lastRow(rows) - 1;
      for (const [side, edge] of [["left", 0], ["right", -1]] as const) {
        // A side ends where the hair stops being one with it (a fringe's tip, bare cheek): a jump, not a bump.
        for (let y = 4; y < last; y++) {
          const [above, here, below] = [rows[y - 1]!.at(edge)!, rows[y]!.at(edge)!, rows[y + 1]!.at(edge)!];
          if (Math.abs(here - above) > 2 || Math.abs(below - here) > 2) continue;
          assert.ok((here - above) * (below - here) >= 0, `${name}, ${side}, row ${y}: ${above} ${here} ${below}`);
        }
      }
    });
  });

  test("the ponytail's tie sits on rows 9 and 10 wherever it shows, on the back of the head", () => {
    const middle = { back: 15.5, backQuarter: 21, side: 24, frontQuarter: 25.5 } as const;
    for (const [facing, x] of Object.entries(middle)) {
      const pic = drawChibi({ ...GREEN, hair: "ponytail" }, facing as ChibiFacing);
      const rows = range(0, 14).filter((y) => columns(pic, y, ACCENTS.crimson).length);
      assert.deepEqual(rows, [9, 10], facing);
      const xs = rows.flatMap((y) => columns(pic, y, ACCENTS.crimson));
      assert.equal(xs.reduce((a, b) => a + b) / xs.length, x, facing);
    }
  });

  test("the ponytail falls close behind the head: nothing see-through between them but a sliver at the nape", () => {
    for (const facing of ["front", "frontQuarter", "side", "backQuarter"] as const) {
      const pic = drawChibi({ ...GREEN, hair: "ponytail" }, facing);
      for (const y of range(9, 17)) {
        const xs = range(0, SIZE - 1).filter((x) => pic.rgba[(y * SIZE + x) * 4 + 3]);
        const gap = xs.at(-1)! - xs[0]! + 1 - xs.length;
        assert.ok(gap <= (y > 15 ? 2 : 0), `${facing}, row ${y}: ${xs}`);
      }
    }
  });

  test("the shine is one band, not two squares: no wider gap than its own length", () => {
    each((hair, facing, name) => {
      const pic = drawChibi({ ...GREEN, hair }, facing);
      const xs = [...new Set(range(3, 9).flatMap((y) => columns(pic, y, [HAIR.green[5]])))].sort((a, b) => a - b);
      const gaps = xs.slice(1).filter((x, i) => x - xs[i]! > 1).length;
      assert.ok(xs.length >= 5 && gaps <= 1, `${name}: ${xs}`);
    });
  });

  test("either hat covers the crown of every cut, and a tail comes out from under it", () => {
    for (const cap of ["wool-cap", "feathered-hat"] as const) each((hair, facing, name) => {
      const pic = drawChibi({ ...GREEN, hair }, facing, wornWear({ cap }));
      for (const y of range(0, 7)) {
        assert.deepEqual(columns(pic, y, [...HAIR.green, ...ACCENTS.crimson]), [], `${cap}, ${name}, row ${y}`);
      }
    });
  });

  test("every color draws the same shape in its own tones", () => {
    each((hair, facing, name) => {
      const alpha = (hairColor: Look["hairColor"]) => drawChibi({ ...GREEN, hair, hairColor }, facing).rgba.filter((_, i) => i % 4 === 3);
      for (const color of LOOK_OPTIONS.hairColor) {
        assert.deepEqual(alpha(color), alpha("green"), `${name} ${color}`);
        assert.ok(columns(drawChibi({ ...GREEN, hair, hairColor: color }, facing), 6, HAIR[color]).length >= 10, `${name} ${color}`);
      }
    });
  });
});
