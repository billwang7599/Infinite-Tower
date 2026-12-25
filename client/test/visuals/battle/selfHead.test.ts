import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Mesh, NullEngine, Scene, TransformNode } from "@babylonjs/core";
import { PLAYER_LOOK } from "@infinite-tower/shared";
import { buildPerson, personBuild } from "../../../src/visuals/battle/person/model.js";
import { wearOf } from "../../../src/visuals/battle/person/worn.js";
import { headBall, headMeshes } from "../../../src/visuals/battle/selfFade.js";
import { MODELLED } from "../../fixtures/modelledBody.js";
import type { PersonMesh } from "../../../src/visuals/battle/person/mesh.js";
import { selfHead } from "../../../src/visuals/battle/selfHead.js";

// Your head for the head fade, found once per model: its ball follows the head wherever the body puts it, and an
// outline hull made later (as the part is first drawn) joins what fades, without searching the head every frame.

function person(body: PersonMesh | null = null) {
  const scene = new Scene(new NullEngine()), node = new TransformNode("me", scene);
  const model = buildPerson({ scene, sky: { castShadows: () => {} } } as never, 2, node, personBuild(PLAYER_LOOK), wearOf({} as never), body);
  return { scene, node, model };
}

for (const [name, body] of [["lofted", null], ["modelled", MODELLED]] as const) describe(`selfHead, a ${name} body`, () => {
  test("its ball is where the head's parts are, after the body moves and the neck turns", () => {
    const { node, model } = person(body), head = selfHead(model);
    head.ball();
    node.position.set(3, 0.7, -2);
    model.joints.neck.rotation.set(0.4, 0.6, 0);
    const now = head.ball()!, truth = headBall(headMeshes(model.meshes, model.joints))!;
    for (const axis of ["x", "y", "z"] as const) assert.ok(Math.abs(now.at[axis] - truth.at[axis]) < 0.02, `${axis}: ${now.at[axis]} vs ${truth.at[axis]}`);
  });

  test("a hull made later under a head part joins what fades, once; others don't", async () => {
    const { scene, model } = person(body), head = selfHead(model), before = head.drawn.length;
    const part = head.parts[0]!;
    const hull = new Mesh(`${part.name}-outline`, scene, part);
    new Mesh("sword-outline", scene, null);
    // The scene tells of a new mesh a moment later (a frame, in the game).
    await new Promise((done) => setImmediate(done));
    assert.equal(head.drawn.length, before + 1);
    assert.ok(head.drawn.includes(hull));
    assert.equal(head.bands.length, head.drawn.length);
    assert.equal(head.drawn.length, before + 1, "not twice");
    head.dispose();
  });
});
