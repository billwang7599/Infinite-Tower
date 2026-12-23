import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { GraphicsSettings } from "../../src/settings/graphics.js";

describe("GraphicsSettings", () => {
  test("starts at auto, saved as nothing", () => {
    const g = new GraphicsSettings();
    assert.equal(g.get().quality, "auto");
    assert.deepEqual(g.toSaved(), {});
  });

  test("restore(toSaved()) gives back the choice", () => {
    for (const quality of ["low", "medium", "high", "ultra"] as const) {
      const g = new GraphicsSettings();
      g.setQuality(quality);
      assert.deepEqual(g.toSaved(), { quality });
      const copy = new GraphicsSettings();
      copy.restore(g.toSaved());
      assert.equal(copy.get().quality, quality);
    }
  });

  test("restore falls back to auto for anything missing or unknown", () => {
    for (const saved of [undefined, {}, { quality: "max" }] as never[]) {
      const g = new GraphicsSettings();
      g.setQuality("low");
      g.restore(saved);
      assert.equal(g.get().quality, "auto");
    }
  });
});
