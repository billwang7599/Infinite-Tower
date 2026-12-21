import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { SPREAD_TILES, spreadApart } from "../../../src/visuals/overworld/spread.js";

const RIGHT = { x: 1, z: 0 };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

describe("spreadApart: players on one spot stand a little apart on screen", () => {
  test("two on the same spot split either side, SPREAD_TILES apart", () => {
    const out = spreadApart([{ e: 1, x: 3, z: 3 }, { e: 2, x: 3, z: 3 }], RIGHT);
    near(out.get(1)! + out.get(2)!, 0);
    near(Math.abs(out.get(1)! - out.get(2)!), SPREAD_TILES);
  });

  test("you stay where you are and the other steps aside", () => {
    const out = spreadApart([{ e: 1, x: 3, z: 3 }, { e: 2, x: 3, z: 3 }], RIGHT, 2);
    near(out.get(2) ?? 0, 0);
    near(Math.abs(out.get(1)!), SPREAD_TILES);
  });

  test("ones already apart are left alone", () => {
    const out = spreadApart([{ e: 1, x: 0, z: 0 }, { e: 2, x: SPREAD_TILES + 0.1, z: 0 }, { e: 3, x: 0, z: 5 }], RIGHT);
    assert.equal(out.size, 0);
  });

  test("the one further right stays on the right", () => {
    const out = spreadApart([{ e: 1, x: 0.2, z: 0 }, { e: 2, x: 0, z: 0 }], RIGHT);
    assert.ok(0.2 + out.get(1)! > out.get(2)!);
    near(0.2 + out.get(1)! - out.get(2)!, SPREAD_TILES);
  });

  test("three on one spot take three places in a row", () => {
    const out = spreadApart([{ e: 1, x: 0, z: 0 }, { e: 2, x: 0, z: 0 }, { e: 3, x: 0, z: 0 }], RIGHT);
    const at = [...out.values()].sort((a, b) => a - b);
    near(at[0]!, -SPREAD_TILES);
    near(at[1]!, 0);
    near(at[2]!, SPREAD_TILES);
  });

  test("the row runs along the screen however the camera's turned", () => {
    const right = { x: 0, z: -1 };
    const out = spreadApart([{ e: 1, x: 0, z: 0.1 }, { e: 2, x: 0, z: 0 }], right);
    // Along right, 1 is at -0.1 and 2 at 0: 2 stays on the right.
    near(out.get(2)! - (-0.1 + out.get(1)!), SPREAD_TILES);
  });
});
