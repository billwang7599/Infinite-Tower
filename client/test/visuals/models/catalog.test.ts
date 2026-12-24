import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { ARENA_MODELS } from "../../../src/visuals/models/arenaCatalog.js";
import { isPainted, MODELS, modelUrl } from "../../../src/visuals/models/catalog.js";

const PUBLIC = fileURLToPath(new URL("../../../public/", import.meta.url));
/** A prop is low poly and flat coloured: a big file means something went wrong in the script. */
const MAX_BYTES = 64 * 1024;
/** The smooth look's models are rounded and smooth-shaded, so they carry more corners. */
const MAX_SOFT_BYTES = 160 * 1024;
/**
 * The arenas' models are bevelled and smooth-shaded, and a few are big one-off landmarks (a crane, a terrace, a great
 * oak); an arena fetches only its own. Still capped, each and all together, so a runaway bevel shows.
 */
const ARENA_MAX_BYTES = 640 * 1024, ARENA_ALL_BYTES = 3.5 * 1024 * 1024;
const isArena = (name: string) => (ARENA_MODELS as readonly string[]).includes(name);

describe("the model catalog", () => {
  test("every model is a GLB in the client's public folder, and small", () => {
    for (const name of MODELS) {
      const path = `${PUBLIC}models/${name}.glb`;
      assert.ok(existsSync(path), `${name}: run art-lab/blender/scenery.py (scenery_soft.py for a painted one)`);
      assert.ok(statSync(path).size < (isArena(name) ? ARENA_MAX_BYTES : isPainted(name) ? MAX_SOFT_BYTES : MAX_BYTES), `${name} is ${statSync(path).size} bytes`);
    }
    const arenaBytes = ARENA_MODELS.reduce((sum, name) => sum + statSync(`${PUBLIC}models/${name}.glb`).size, 0);
    assert.ok(arenaBytes < ARENA_ALL_BYTES, `the arenas' models are ${arenaBytes} bytes`);
  });

  test("a painted model is known by its name, so a new one needs no list of its own", () => {
    for (const name of ["round-oak-a", "round-pine-b", "rock-soft-a", "rock-soft-bare-c"]) assert.ok(isPainted(name), name);
    for (const name of ["oak-a", "pine-a", "rock-c", "anvil", "arena-pine-a"]) assert.ok(!isPainted(name), name);
  });

  test("models are fetched from the page's base", () => {
    assert.equal(modelUrl("/", "anvil"), "/models/anvil.glb");
    assert.equal(modelUrl("/game/", "pine-a"), "/game/models/pine-a.glb");
  });
});
