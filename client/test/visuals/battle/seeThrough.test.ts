import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FreeCamera, MeshBuilder, NullEngine, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { seeThrough } from "../../../src/visuals/battle/seeThrough.js";
import { BLENDED } from "../../../src/visuals/toon/dither.js";

// Your own head seen through: blended as one surface, by a draw of its own (its depth first, then its colour).

function head() {
  const scene = new Scene(new NullEngine()), camera = new FreeCamera("eye", new Vector3(0, 0, -5), scene);
  camera.setTarget(Vector3.Zero());
  const mesh = MeshBuilder.CreateBox("head", {}, scene), material = new StandardMaterial("skin", scene);
  mesh.material = material;
  const drawn: number[] = [];
  for (const sub of mesh.subMeshes) {
    const render = sub.render.bind(sub);
    sub.render = (alpha) => { drawn.push(mesh.visibility); return render(alpha); };
  }
  return { scene, mesh, drawn };
}

describe("parts seen through", () => {
  test("are drawn by hand each frame, all their depth before any colour, and left at their share for the shadows", () => {
    const { scene, mesh, drawn } = head(), glass = seeThrough(scene);
    glass.show([{ mesh, seen: 0.4 }]);
    scene.render();
    assert.deepEqual(drawn, [BLENDED, BLENDED + 0.4]);
    assert.equal(mesh.visibility, 0.4);
    scene.render();
    assert.equal(drawn.length, 4, "once a frame");
  });

  test("whole again, or let go of, they're drawn as before", () => {
    const { scene, mesh, drawn } = head(), layer = mesh.layerMask, glass = seeThrough(scene);
    glass.show([{ mesh, seen: 0.4 }]);
    glass.show(null);
    assert.equal(mesh.layerMask, layer);
    assert.equal(mesh.visibility, 1);
    scene.render();
    assert.ok(drawn.every((v) => v === 1), `${drawn}`);
    glass.show([{ mesh, seen: 0.4 }]);
    glass.dispose();
    assert.equal(mesh.layerMask, layer);
    assert.equal(mesh.visibility, 1);
  });

  test("a hidden part stays hidden", () => {
    const { scene, mesh, drawn } = head(), glass = seeThrough(scene);
    mesh.setEnabled(false);
    glass.show([{ mesh, seen: 0.4 }]);
    scene.render();
    assert.deepEqual(drawn, []);
  });
});
