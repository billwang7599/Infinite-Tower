import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Scene, type AbstractMesh, type Mesh } from "@babylonjs/core";
import { inDepthPass } from "../../../src/visuals/battle/pixel.js";
import { holeOpenOf } from "../../../src/visuals/overworld/holePlugin.js";
import { quality } from "../../../src/visuals/quality.js";
import type { MapLight } from "../../../src/visuals/sky/sky.js";
import { reaches } from "../../../src/visuals/trees/detail.js";
import { createForest } from "../../../src/visuals/trees/forest.js";
import { treeOf } from "../../fixtures/trees.js";

const at = (x: number, z: number) => ({ name: "tree-oak-a" as const, spot: { x, y: 0, z, scale: 0.5, yaw: 0 } });

async function wood(lights: MapLight[] = []) {
  quality.choose("high");
  const scene = new Scene(new NullEngine()), casts: AbstractMesh[] = [];
  const forest = createForest(scene, new Map([["tree-oak-a", await treeOf(scene, "tree-oak-a")]]), { castShadows: (m) => { casts.push(m as AbstractMesh); } }, lights);
  /** How many trees each kind of draw shows. */
  const shown = (start: string) => (scene.meshes as Mesh[]).filter((m) => m.name.startsWith(start) && m.name.endsWith("bark") && m.isEnabled())
    .reduce((n, m) => n + m.thinInstanceCount, 0);
  return { scene, forest, casts, shown };
}
const eye = { x: 0, y: 4, z: 0 }, feet = { x: 0, y: 0, z: -5 };

describe("the forest", () => {
  test("draws each tree at its distance's detail, in one draw however many chunks they're in", async () => {
    const { scene, forest, shown } = await wood(), { mid, far } = reaches();
    forest.hold("a", [at(2, 0), at(mid + 4, 0)]);
    forest.hold("b", [at(-2, 0), at(0, far + 9)]);
    forest.frame(1 / 60, eye, feet);
    assert.deepEqual([shown("trees-full"), shown("trees-mid")], [2, 1], "the furthest is a far tree's picture");
    assert.equal((scene.meshes as Mesh[]).filter((m) => m.name.startsWith("trees-full") && m.name.endsWith("bark")).length, 1);
    scene.dispose();
  });

  test("a released chunk's trees go, and none is left at the world's middle", async () => {
    const { scene, forest, shown } = await wood();
    forest.hold("a", [at(2, 0)]);
    forest.frame(1 / 60, eye, feet);
    forest.release("a");
    forest.frame(1 / 60, eye, feet);
    assert.deepEqual([shown("trees-full"), shown("trees-mid"), shown("trees-cast")], [0, 0, 0]);
    scene.dispose();
  });

  test("a tree between the camera and the walker opens round them, the far ones with it, and shuts once they're clear", async () => {
    const { scene, forest } = await wood();
    const pictures = forest.parts()[0]!.clone("far-trees");
    forest.hold("a", [at(0, 0)]);
    const from = { x: 0, y: 8, z: 10 }, run = (to: typeof feet) => { for (let t = 0; t < 1.5; t += 1 / 60) forest.frame(1 / 60, from, to, [pictures]); };
    run({ x: 0, y: 0, z: -2.5 });
    for (const m of [...forest.parts(), pictures]) assert.equal(holeOpenOf(m), 1, `${m.name} shut with the walker behind it`);
    run({ x: 0, y: 0, z: 4 });
    for (const m of [...forest.parts(), pictures]) assert.equal(holeOpenOf(m), 0, `${m.name} left open`);
    scene.dispose();
  });

  test("shadows come from shapes no camera draws and no depth pass counts, by the trees near the walker and near a fire", async () => {
    const { scene, forest, casts, shown } = await wood([{ at: { x: 60, y: 1, z: 0 }, rangeM: 5 } as unknown as MapLight]);
    forest.hold("a", [at(2, 0), at(62, 0)]);
    forest.frame(1 / 60, eye, feet);
    assert.equal(shown("trees-cast"), 1);
    assert.equal(shown("trees-lamp"), 1);
    assert.ok(casts.length >= 4);
    for (const m of casts) assert.equal(inDepthPass(m), false, m.name);
    for (const m of forest.parts()) assert.equal(inDepthPass(m), true, m.name);
    scene.dispose();
  });

  test("leaves nothing behind", async () => {
    const { scene, forest } = await wood();
    forest.hold("a", [at(2, 0)]);
    forest.frame(1 / 60, eye, feet);
    // The kept models' own go with the scene.
    const own = scene.materials.filter((m) => !/-(full|mid)(-depth)?$/.test(m.name));
    assert.equal(scene.materials.length - own.length, 8);
    forest.dispose();
    assert.equal(scene.meshes.length, 0);
    assert.deepEqual(scene.materials, own, scene.materials.map((m) => m.name).join(" "));
    scene.dispose();
  });
});
