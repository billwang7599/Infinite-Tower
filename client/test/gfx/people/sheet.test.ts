import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CAST, inCast, type CastId } from "../../../src/gfx/people/cast.js";
import { SHOWN_ITEMS } from "../../../src/gfx/people/gear.js";
import { GAITS, type Gait } from "../../../src/gfx/people/pose.js";
import { PEOPLE_RAMPS } from "../../../src/gfx/people/ramps.js";
import { cellOf, drawPerson, paintSheet, VIEWS } from "../../../src/gfx/people/sheet.js";
import { BASE, OUTLINE, type Picture } from "../../../src/gfx/people/render.js";
import { CLOTHES, HELD } from "../../../src/gfx/look/worn/index.js";

const ids = Object.keys(CAST) as CastId[];
const EIGHTH = Math.PI / 4;
const count = (pic: Picture, keep: (ink: string, tone: number) => boolean): number =>
  pic.ink.reduce((n, ink, i) => n + (ink && keep(pic.inks[ink - 1]!, pic.tone[i]!) ? 1 : 0), 0);

describe("a person's sheet", () => {
  test("holds every view of every drawing of each gait, and nothing outside its ramps", () => {
    for (const id of ["hollis", "herald", "bram"] as const) {
      const { plan, rgba, facing } = paintSheet(id), { person } = CAST[id];
      const known = new Set(Object.values({ ...PEOPLE_RAMPS, ...person.colours }).flat());
      assert.equal(facing.length, plan.width * plan.height * 2);
      for (let frame = 0; frame < GAITS.stand.frames; frame++) for (let v = 0; v < VIEWS; v++) {
        const cell = cellOf(plan, "stand", frame, v);
        const x0 = (cell % plan.columns) * plan.cellWidth, y0 = Math.floor(cell / plan.columns) * plan.cellHeight;
        let drawn = 0;
        for (let y = 0; y < plan.cellHeight; y++) for (let x = 0; x < plan.cellWidth; x++) {
          const i = ((y0 + y) * plan.width + x0 + x) * 4;
          if (rgba[i + 3] === 0) continue;
          drawn++;
          assert.equal(rgba[i + 3], 255, "no half-clear pixels");
          const edge = x === 0 || y === 0 || x === plan.cellWidth - 1 || y === plan.cellHeight - 1;
          assert.ok(!edge, `${id} runs out of its cell`);
          assert.ok(known.has(`#${[0, 1, 2].map((c) => rgba[i + c]!.toString(16).padStart(2, "0")).join("")}`));
        }
        assert.ok(drawn > 800, `${id} is missing view ${v}`);
      }
    }
  });

  test("gives every drawing a cell of its own", () => {
    const gaits: Gait[] = ["stand", "walk", "run"], cells = new Set<number>();
    for (const gait of gaits) for (let f = 0; f < GAITS[gait].frames; f++) for (let v = 0; v < VIEWS; v++) cells.add(cellOf({ gaits }, gait, f, v));
    assert.equal(cells.size, (GAITS.stand.frames + GAITS.walk.frames + GAITS.run.frames) * VIEWS);
    assert.throws(() => cellOf({ gaits: ["stand"] }, "walk", 0, 0));
  });
});

describe("the cast's drawings", () => {
  test("are outlined all round, and whole", () => {
    for (const id of ids) for (let v = 0; v < VIEWS; v++) {
      const pic = drawPerson(CAST[id].person, {}, "stand", 0, v * EIGHTH), { width: w, ink, tone } = pic;
      ink.forEach((on, i) => {
        if (on && tone[i] !== OUTLINE) for (const next of [i - 1, i + 1, i - w, i + w]) assert.ok(ink[next], `${id}'s view ${v} is open at ${i % w}, ${(i / w) | 0}`);
      });
    }
  });

  test("show both eyes from the front, one from the side and none from behind", () => {
    const whites = (v: number) => count(drawPerson(CAST.player.person, {}, "stand", 0, v * EIGHTH), (ink) => ink === "iris");
    assert.ok(whites(0) > whites(2) && whites(2) > 4);
    assert.equal(whites(4), 0);
    // The fringe is parted to one side, so it may hide a pixel or two more of the eye from there.
    assert.ok(Math.abs(whites(2) - whites(6)) <= 2, "the same face each side");
  });

  test("shut their eyes to blink", () => {
    const iris = (frame: number) => count(drawPerson(CAST.player.person, {}, "stand", frame, 0), (ink) => ink === "iris");
    assert.ok(iris(0) > 0);
    assert.equal(iris(2), 0);
  });

  test("keep their feet on the ground standing, and one foot or none lifted going", () => {
    const lowest = (gait: Gait, frame: number) => {
      const { ink, width } = drawPerson(CAST.player.person, {}, gait, frame, Math.PI / 2);
      return Math.floor([...ink].reduce((last, on, i) => (on ? i : last), 0) / width);
    };
    const ground = lowest("stand", 0);
    for (let f = 0; f < GAITS.walk.frames; f++) assert.ok(Math.abs(lowest("walk", f) - ground) <= 2, `walk ${f}`);
    for (let f = 0; f < GAITS.run.frames; f++) assert.ok(lowest("run", f) <= ground + 2, `run ${f}`);
  });
});

describe("what a player wears", () => {
  test("every item the old sprite shows, the new one shows too", () => {
    for (const item of [...Object.keys(HELD), ...Object.keys(CLOTHES)]) assert.ok((SHOWN_ITEMS as string[]).includes(item), item);
  });

  test("a sword, a shield and a pack each change the picture where they are", () => {
    const { person } = CAST.player, bare = drawPerson(person, {}, "stand", 0, 0), behind = drawPerson(person, {}, "stand", 0, Math.PI);
    const steel = (pic: Picture) => count(pic, (ink, tone) => ink === "blade" && tone >= BASE);
    assert.equal(steel(bare), 0);
    assert.ok(steel(drawPerson(person, { rightHand: "sword" }, "stand", 0, 0)) > 15);
    assert.ok(count(drawPerson(person, { leftHand: "wooden-shield" }, "stand", 0, 0), (ink) => ink === "oak") > 25);
    const canvas = (pic: Picture) => count(pic, (ink) => ink === "sack");
    assert.equal(canvas(behind), 0);
    assert.ok(canvas(drawPerson(person, { back: "canvas-backpack" }, "stand", 0, Math.PI)) > 60);
  });
});

test("who's in the cast", () => {
  assert.ok(inCast("hollis") && inCast("kobold-swordsman"));
  assert.ok(!inCast("wild-boar") && !inCast("toString"));
});
