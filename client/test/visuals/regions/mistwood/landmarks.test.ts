import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { MISTWOOD } from "../../../../../server/src/core/world/regions/mistwood.js";
import { MISTWOOD_LANDMARKS } from "../../../../src/visuals/regions/mistwood/landmarks.js";

const { tiles } = MISTWOOD, WIDE = tiles[0]!.length, HIGH = tiles.length;

describe("the Mistwood's landmarks", () => {
  test("each takes the place of a rock or a ruined wall already on the map, so no way through changes", () => {
    for (const { rect } of MISTWOOD_LANDMARKS) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        for (let z = rect.z; z < rect.z + rect.h; z++) assert.match(tiles[HIGH / 2 - 1 - z]![x + WIDE / 2]!, rect.w === 3 ? /#/ : /o/, `${x}, ${z}`);
      }
    }
  });
});
