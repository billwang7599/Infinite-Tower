import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { MODELS, modelUrl } from "../../../src/visuals/models/catalog.js";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
/** A prop is low poly and flat coloured: a big file means something went wrong in the script. */
const MAX_BYTES = 64 * 1024;
/** The smooth look's models are rounded and smooth-shaded, so they carry more corners. */
const MAX_SOFT_BYTES = 160 * 1024;

describe("the model catalog", () => {
  test("every model is a GLB in the client's public folder, and small", () => {
    for (const name of MODELS) {
      const path = `${PUBLIC}models/${name}.glb`;
      assert.ok(existsSync(path), `${name}: run art-lab/blender/scenery.py`);
      assert.ok(statSync(path).size < (name.includes("-soft-") ? MAX_SOFT_BYTES : MAX_BYTES), `${name} is ${statSync(path).size} bytes`);
    }
  });

  test("models are fetched from the page's base", () => {
    assert.equal(modelUrl("/", "anvil"), "/models/anvil.glb");
    assert.equal(modelUrl("/game/", "pine-a"), "/game/models/pine-a.glb");
  });
});
