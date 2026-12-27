import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { isPainted, MODELS, modelUrl } from "../../../src/visuals/models/catalog.js";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
/** A prop is low poly and flat coloured: a big file means something went wrong in the script. */
const MAX_BYTES = 64 * 1024;
/** The smooth look's models are rounded and smooth-shaded, so they carry more corners. */
const MAX_SOFT_BYTES = 160 * 1024;

describe("the model catalog", () => {
  test("every model is a GLB in the client's public folder, and small", () => {
    for (const name of MODELS) {
      const path = `${PUBLIC}models/${name}.glb`;
      assert.ok(existsSync(path), `${name}: run art-lab/blender/scenery.py (scenery_soft.py for a painted one)`);
      assert.ok(statSync(path).size < (isPainted(name) ? MAX_SOFT_BYTES : MAX_BYTES), `${name} is ${statSync(path).size} bytes`);
    }
  });

  test("a painted model is known by its name, so a new one needs no list of its own", () => {
    for (const name of ["rock-soft-a", "rock-soft-bare-c"]) assert.ok(isPainted(name), name);
    for (const name of ["rock-c", "anvil"]) assert.ok(!isPainted(name), name);
  });

  test("models are fetched from the page's base", () => {
    assert.equal(modelUrl("/", "anvil"), "/models/anvil.glb");
    assert.equal(modelUrl("/game/", "rock-a"), "/game/models/rock-a.glb");
  });
});
