import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GENDERS, LOOK_OPTIONS } from "@infinite-tower/shared";
import {
  characterOf, FIRST_CHOICES, hairOf, rowsFor, stepped, swatchOf, valueOf, type Choices, type Row,
} from "../../../../src/ui/screens/creation/options.js";

const rowOf = (key: Row["key"]): Row => rowsFor("character").find((r) => r.key === key)!;
const walked = (row: Row, by: 1 | -1, from: Choices) => {
  const seen: string[] = [];
  for (let c = from, i = 0; i < row.options.length; i++) seen.push(valueOf(c = stepped(c, row, by), row.key));
  return seen;
};

test("besides the name you choose boy or girl and your hair, every style and colour open to both", () => {
  assert.deepEqual(rowsFor("character").map((r) => [r.label, r.options]), [
    ["Boy or girl", GENDERS], ["Hair", LOOK_OPTIONS.hair], ["Hair colour", LOOK_OPTIONS.hairColor],
  ]);
});

test("an older character is asked only for its hair", () => {
  assert.deepEqual(rowsFor("hair").map((r) => r.key), ["style", "color"]);
});

test("it starts short and black", () => {
  assert.deepEqual(hairOf(FIRST_CHOICES), { style: "short", color: "black" });
});

describe("stepping", () => {
  test("goes through every option both ways, wrapping around, and changes nothing else", () => {
    for (const row of rowsFor("character")) {
      for (const by of [1, -1] as const) {
        const seen = walked(row, by, FIRST_CHOICES);
        assert.deepEqual(new Set(seen), new Set(row.options));
        assert.equal(seen.at(-1), valueOf(FIRST_CHOICES, row.key), "all the way round");
      }
    }
    assert.deepEqual(stepped(FIRST_CHOICES, rowOf("color"), 1), { ...FIRST_CHOICES, color: "brown" });
  });
});

test("what's sent is the name, trimmed, and what was chosen", () => {
  assert.deepEqual(characterOf(" Asuna ", { gender: "girl", style: "long", color: "red" }),
    { name: "Asuna", gender: "girl", hair: { style: "long", color: "red" } });
});

test("every hair colour has a swatch of its own; the other rows have none", () => {
  const swatches = LOOK_OPTIONS.hairColor.map((color) => swatchOf("color", color));
  for (const swatch of swatches) assert.match(swatch!, /^#[0-9a-f]{6}$/);
  assert.equal(new Set(swatches).size, swatches.length);
  assert.equal(swatchOf("style", "bob"), null);
});
