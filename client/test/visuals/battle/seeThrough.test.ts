import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { FreeCamera, MeshBuilder, NullEngine, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { seeThrough } from "../../../src/visuals/battle/seeThrough.js";
import { BLENDED, BLENDED_EVENLY } from "../../../src/visuals/toon/dither.js";

// Your own head seen through: blended as one surface, by a draw of its own (its depth first, then its colour).

function eyed(): Scene {
  const scene = new Scene(new NullEngine()), camera = new FreeCamera("eye", new Vector3(0, 0, -5), scene);
  camera.setTarget(Vector3.Zero());
  return scene;
}

function box(scene: Scene, name: string, z: number, log: string[]) {
  const mesh = MeshBuilder.CreateBox(name, {}, scene);
  mesh.position.z = z;
  mesh.material = new StandardMaterial(name, scene);
  for (const sub of mesh.subMeshes) {
    const render = sub.render.bind(sub);
    sub.render = (alpha) => {
      log.push(`${name} ${mesh.visibility}`);
      if (mesh.visibility === BLENDED) assert.ok(scene.getEngine().getDepthWrite(), `${name}'s depth is written`);
      return render(alpha);
    };
  }
  return mesh;
}

function head() {
  const scene = eyed();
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

  test("two at once: the farther first, whole, so it shows through the nearer; one let go leaves the other drawn", () => {
    const scene = eyed(), log: string[] = [], far = box(scene, "far", 3, log), near = box(scene, "near", 0, log);
    const foe = seeThrough(scene, { evenly: true }), head = seeThrough(scene);
    foe.show([{ mesh: near, seen: 0.5 }]);
    head.show([{ mesh: far, seen: 0.25 }]);
    scene.render();
    assert.deepEqual(log, [`far ${BLENDED}`, `far ${BLENDED + 0.25}`, `near ${BLENDED}`, `near ${BLENDED_EVENLY + 0.5}`]);
    foe.dispose();
    log.length = 0;
    scene.render();
    assert.deepEqual(log.sort(), [`far ${BLENDED}`, `far ${BLENDED + 0.25}`, "near 1"]);
  });

  test("a part at the lens is laid over the body it's on; one gone altogether leaves no hole in it", () => {
    const scene = eyed(), log: string[] = [], body = box(scene, "body", 1, log), snout = box(scene, "snout", 0, log);
    const glass = seeThrough(scene, { evenly: true });
    glass.show([{ mesh: snout, seen: 0.25, atLens: true }, { mesh: body, seen: 0.5 }]);
    scene.render();
    assert.deepEqual(log, [`body ${BLENDED}`, `body ${BLENDED_EVENLY + 0.5}`, `snout ${BLENDED}`, `snout ${BLENDED_EVENLY + 0.25}`]);
    log.length = 0;
    glass.show([{ mesh: snout, seen: 0, atLens: true }, { mesh: body, seen: 0.5 }]);
    scene.render();
    assert.deepEqual(log, [`body ${BLENDED}`, `body ${BLENDED_EVENLY + 0.5}`]);
    log.length = 0;
    glass.show([{ mesh: snout, seen: 0.5 }]);
    scene.render();
    assert.ok(log.includes("body 1"), "a part clear again is drawn as usual, the rest still seen through");
  });

  test("a hidden part stays hidden", () => {
    const { scene, mesh, drawn } = head(), glass = seeThrough(scene);
    mesh.setEnabled(false);
    glass.show([{ mesh, seen: 0.4 }]);
    scene.render();
    assert.deepEqual(drawn, []);
  });
});
