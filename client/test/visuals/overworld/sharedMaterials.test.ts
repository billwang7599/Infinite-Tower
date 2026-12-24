import assert from "node:assert/strict";
import { test } from "node:test";
import { NullEngine, Scene } from "@babylonjs/core";
import { waterMap } from "../../../src/modes/overworld/water.js";
import { buildChunk } from "../../../src/visuals/overworld/terrain.js";
import { terrainArt } from "../../../src/visuals/overworld/terrainArt.js";
import { stubCanvas } from "../../fixtures/canvas.js";
import { testMap } from "../../fixtures/map.js";

stubCanvas();

// A plugin added to a material already drawn with changes the layout of what its shader reads. Babylon then rebuilds
// the shader of the meshes in the scene only, and a chunk out of view is out of the scene: come back to, it drew by its
// old shader from the new layout, and the Hollow's ruins stood black in Zen once a statue's chunk had been built.
test("building a chunk adds nothing to a material other chunks already draw with", () => {
  const scene = new Scene(new NullEngine()), art = terrainArt(scene);
  const pluginsOf = () => new Map(scene.materials.map((m) =>
    [m, (m.pluginManager as unknown as { _plugins: { name: string }[] } | undefined)?._plugins.map((p) => p.name).join(" ") ?? ""]));
  const before = pluginsOf(), tiles = [
    "................", "..SS....FFFF....", "..SS............", "........PPPP....", ".HHHH...........", ".HHHH...AA......",
    ".HHHH...........", ".WWWW...UUUU....", ".WWWW...UUUU....", "........UUUU....", "..QQQQ..........", "..QQQQ..CCC.....",
    "...........#.#..", ".L...|||...###..", "........BBB..K..", "................",
  ];
  const map = testMap(tiles, "kingdom");
  const job = buildChunk(scene, map, waterMap(map), map.bounds, art, []);
  let step = job.next();
  while (!step.done) step = job.next();
  const now = pluginsOf(), changed = [...before].filter(([m, was]) => now.get(m) !== was).map(([m]) => m.name);
  assert.deepEqual(changed, []);
  scene.dispose();
});
