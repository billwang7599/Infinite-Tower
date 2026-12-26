import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { describe, test } from "node:test";
import { hasFar } from "../../../src/visuals/trees/farTrees.js";
import { isTreeKind, SPECIES, treeAt, type TreeKind } from "../../../src/visuals/trees/species.js";
import { TREES, treeUrl } from "../../../src/visuals/trees/treeCatalog.js";
import { TREE_FILES } from "../../fixtures/trees.js";

const KINDS = Object.keys(SPECIES) as TreeKind[];
const spot = (x: number, z: number) => ({ x: x + 0.5, y: 0, z: z + 0.5, scale: 0.6 });

describe("which tree grows where", () => {
  test("a tile's tree is the same one however often it's asked, so near and far agree", () => {
    for (const kind of KINDS) assert.deepEqual(treeAt(kind, spot(3, 9), "grass-field"), treeAt(kind, spot(3, 9), "grass-field"));
  });

  test("a wood is of many trees, sizes and turns, each on its own tile", () => {
    const wood = Array.from({ length: 200 }, (_, i) => treeAt("tree", spot(i % 20, Math.floor(i / 20)), "grass-field")!);
    assert.equal(new Set(wood.map((t) => t.name)).size, new Set(SPECIES.tree.names).size);
    const scales = wood.map((t) => t.spot.scale);
    assert.ok(Math.max(...scales) / Math.min(...scales) > 1.5);
    assert.ok(new Set(wood.map((t) => t.spot.yaw.toFixed(1))).size > 30);
    wood.forEach((t, i) => assert.deepEqual([Math.floor(t.spot.x), Math.floor(t.spot.z)], [i % 20, Math.floor(i / 20)]));
  });

  test("Mistwood has its own firs and mossy dead trees; one autumn crown in eight stands among the oaks", () => {
    for (const kind of ["pine", "deadTree"] as const) assert.ok(SPECIES[kind].byTheme!.mistwood!.some((n) => !SPECIES[kind].names.includes(n)));
    assert.equal(SPECIES.tree.names.filter((n) => n.includes("autumn")).length * 8, SPECIES.tree.names.length);
  });

  test("a tree that didn't load is stood in for by one that did, and there's none where none did", () => {
    assert.equal(treeAt("pine", spot(1, 1), "grass-field", (n) => n === "tree-pine-c")!.name, "tree-pine-c");
    assert.equal(treeAt("pine", spot(1, 1), "grass-field", () => false), null);
  });

  test("every one of them is a tree there is, with a picture for far off", () => {
    for (const kind of KINDS) {
      for (const n of [...SPECIES[kind].names, ...Object.values(SPECIES[kind].byTheme ?? {}).flat()]) assert.ok(TREES.includes(n) && hasFar(n), n);
    }
    assert.ok(isTreeKind("pine") && !isTreeKind("rock"));
  });
});

describe("the trees' files", () => {
  test("every tree is a GLB in the public folder, and with their pictures they stay a small download", () => {
    const pictures = ["tree-leaves.webp", "tree-bark.webp", "tree-bark-relief.webp", "tree-far.webp"];
    const files = [...TREES.map((n) => `${n}.glb`), ...pictures];
    for (const f of files) assert.ok(existsSync(`${TREE_FILES}${f}`), `${f}: run art-lab/blender/trees/trees.py`);
    const bytes = files.reduce((n, f) => n + statSync(`${TREE_FILES}${f}`).size, 0);
    assert.ok(bytes < 4 * 1024 * 1024, `${bytes} bytes`);
    assert.equal(treeUrl("/game/", "tree-far.webp"), "/game/trees/tree-far.webp");
  });
});
