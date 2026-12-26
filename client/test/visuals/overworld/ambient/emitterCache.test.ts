import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { emitterCache } from "../../../../src/visuals/overworld/ambient/emitters.js";
import { testMap } from "../../../fixtures/map.js";

describe("emitterCache", () => {
  test("reads the map again when chunks arrive later in the same map, so late lamps and fires get their effects", () => {
    const map = testMap(["...."], "grass-field", { campfires: [{ x: 1, z: 0 }] });
    const cache = emitterCache();
    const first = cache.get(map, 0);
    assert.equal(first.campfires.length, 1);
    assert.equal(cache.get(map, 0), first, "nothing new held: the same emitters, not read again");
    map.campfires.push({ x: 3, z: 0 });
    const later = cache.get(map, 1);
    assert.equal(later.campfires.length, 2);
    assert.equal(cache.isNewMap(), false, "a chunk arriving is not a new map (no arrival flourish)");
    cache.get(testMap(["...."], "grass-field"), 1);
    assert.equal(cache.isNewMap(), true);
  });
});
