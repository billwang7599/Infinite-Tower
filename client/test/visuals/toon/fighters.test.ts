import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  Color3, MeshBuilder, NullEngine, Scene, StandardMaterial, TransformNode, type Mesh,
} from "@babylonjs/core";
import type { Entity } from "@infinite-tower/shared";
import { buildSkeleton } from "../../../src/visuals/battle/person/skeleton.js";
import { makeToon, toonFighters } from "../../../src/visuals/toon/fighters.js";
import { markToon } from "../../../src/visuals/toon/marks.js";
import { ToonPlugin } from "../../../src/visuals/toon/plugin.js";

function arena() {
  const scene = new Scene(new NullEngine());
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.03;
  const nodes = new Map<Entity, TransformNode>(), root = new TransformNode("fighter", scene);
  nodes.set(1 as Entity, root);
  toonFighters(scene, nodes, makeToon(scene, () => 1));
  const add = (name: string, hex = "#7a6a5a") => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.05, 0.05, 0.05); // as enemy models make theirs
    const mesh = MeshBuilder.CreateBox(`${name}-mesh`, { size: 0.2 }, scene);
    mesh.material = m;
    mesh.parent = root;
    return { m, mesh };
  };
  // Babylon tells of a new mesh on the next tick.
  const draw = async () => {
    await new Promise((done) => setTimeout(done, 0));
    scene.onBeforeRenderObservable.notifyObservers(scene);
  };
  const hullOf = (mesh: Mesh) => mesh.getChildMeshes(true).find((c) => c.name.endsWith("-outline")) ?? null;
  const toonOf = (m: StandardMaterial) => m.pluginManager?.getPlugin<ToonPlugin>(ToonPlugin.NAME) ?? null;
  return { scene, root, add, draw, hullOf, toonOf };
}

describe("the toon look on fighters", () => {
  test("outlines fade with the scene's fog like the fighter they draw round", async () => {
    const { add, draw, hullOf } = arena();
    const { mesh } = add("kobold-scales");
    await draw();
    const hull = hullOf(mesh)!;
    assert.ok(hull);
    assert.equal(hull.applyFog, true);
    assert.equal((hull.material as StandardMaterial).fogEnabled, true);
  });

  test("eyes, stars and orbs, known by name, get neither toon light nor an outline", async () => {
    const { add, draw, hullOf, toonOf } = arena();
    const eye = add("wolf-eyes", "#f2c84a"), orb = add("goblin-orb", "#ff8a3a");
    await draw();
    for (const { m, mesh } of [eye, orb]) {
      assert.equal(toonOf(m), null, m.name);
      assert.equal(hullOf(mesh), null, m.name);
    }
  });

  test("an enemy's metal, known by name, shines as worn metal and mirrors", async () => {
    const { add, draw, toonOf } = arena();
    const iron = add("kobold-iron", "#6b6f75"), fur = add("wolf-fur", "#6b6f75");
    await draw();
    assert.ok(toonOf(iron.m)!.mirror > 0);
    assert.equal(toonOf(fur.m)!.mirror, 0);
    assert.ok(iron.m.specularColor.r > fur.m.specularColor.r);
  });

  test("a palette's shadow tone tints the shade side; without one the shade is untinted", async () => {
    const { add, draw, toonOf } = arena();
    const skin = add("person-skin", "#e8b89a"), cloth = add("person-cloth");
    markToon(skin.m, { base: { r: 0.91, g: 0.72, b: 0.6 }, shadow: { r: 0.78, g: 0.5, b: 0.45 } });
    await draw();
    const s = toonOf(skin.m)!.shade, c = toonOf(cloth.m)!.shade;
    assert.ok(s.r > s.b);
    assert.deepEqual([c.r, c.g, c.b], [1, 1, 1]);
  });

  test("a builder's own mark beats the name", async () => {
    const { add, draw, toonOf } = arena();
    const steel = add("kobold-steel", "#9b7a52");
    markToon(steel.m, { metal: null });
    await draw();
    assert.equal(toonOf(steel.m)!.mirror, 0);
  });

  test("only a person, their blade and their gear take the person's cap; a monster and its blade don't", async () => {
    const { scene, root, add, draw, toonOf } = arena();
    const holder = new TransformNode("holder", scene);
    holder.parent = root;
    const joints = buildSkeleton(scene, holder, "medium");
    const under = (name: string, parent: TransformNode) => {
      const made = add(name);
      made.mesh.parent = parent;
      return made;
    };
    const skin = under("person-skin", joints.head), steel = under("blade-steel", joints["grip.R"]);
    const scales = add("kobold-scales"), theirs = add("blade-steel");
    await draw();
    assert.deepEqual([skin, steel, scales, theirs].map(({ m }) => toonOf(m)!.person), [true, true, false, false]);
    assert.ok([skin, steel, scales, theirs].every(({ m }) => toonOf(m)!.fighter));
  });
});
