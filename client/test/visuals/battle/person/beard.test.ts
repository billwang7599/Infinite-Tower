import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix, NullEngine, Quaternion, Scene, TransformNode, Vector3, type AbstractMesh, type Mesh } from "@babylonjs/core";
import { PLAYER_LOOK, WAYS, type PlayerAction, type SwingData, type Way } from "@infinite-tower/shared";
import { BATTLE_BUILDS } from "../../../../src/gfx/look/body.js";
import type { DrawnLook } from "../../../../src/gfx/look/look.js";
import { holdingOf } from "../../../../src/visuals/battle/blade.js";
import { reachUnder } from "../../../../src/visuals/battle/person/animation.js";
import { SHAPES, type BodyPart } from "../../../../src/visuals/battle/person/body.js";
import { ROUNDNESS, sectionAt } from "../../../../src/visuals/battle/person/loft.js";
import { buildPerson, personBuild, toMetres } from "../../../../src/visuals/battle/person/model.js";
import { personPose, POSED_JOINTS } from "../../../../src/visuals/battle/person/pose.js";
import { stretched } from "../../../../src/visuals/battle/person/skeleton.js";
import { MOTIONS, WEAPON_LOOKS } from "../../../../src/visuals/battle/weapons.js";
import { NPC_LOOKS } from "../../../../src/visuals/npcs/index.js";
import { playerDoing } from "../../../fixtures/players.js";
import { swingSteps } from "../../../fixtures/swings.js";

const sky = { castShadows: (_m: AbstractMesh) => {} } as never;
function built(look: DrawnLook) {
  const scene = new Scene(new NullEngine()), build = personBuild(look);
  const { joints } = buildPerson({ scene, sky }, 1, new TransformNode("person", scene), build);
  return { scene, build, joints, beard: scene.meshes.find((m) => m.name === "person-beard") as Mesh | undefined };
}

test("Bram fights in his beard, in his hair's colours and on his head; nobody else has one", () => {
  const { beard, joints, scene } = built(NPC_LOOKS.bram.look);
  assert.ok(beard);
  assert.equal(beard.parent, joints.head);
  assert.equal(beard.material, scene.meshes.find((m) => m.name === "person-hair")!.material);
  assert.equal(built(PLAYER_LOOK).beard, undefined);
  // The short beards are the overworld's alone.
  for (const id of ["tobin", "corwin", "foreman"] as const) {
    const { beard: worn, ...bare } = NPC_LOOKS[id].look;
    assert.equal(worn, id === "foreman" ? "short" : "shortFair");
    assert.deepEqual(built(NPC_LOOKS[id].look).scene.meshes.map((m) => m.name), built(bare).scene.meshes.map((m) => m.name), id);
  }
});

interface Doing { what: string; action: PlayerAction; t: number; way: Way | null; swing: SwingData | null; twoHanded: boolean }

function doings(): Doing[] {
  const all: Doing[] = [];
  for (const twoHanded of [true, false]) {
    const still = { swing: null, twoHanded };
    for (const way of [null, ...WAYS]) for (const action of ["none", "block"] as const) {
      all.push({ what: `${action} ${way}`, action, t: 1, way, ...still });
    }
    for (const action of ["dodge", "stagger"] as const) for (let t = 0; t <= 0.6; t += 0.05) {
      all.push({ what: `${action} at ${t.toFixed(2)}`, action, t, way: null, ...still });
    }
    for (const attack of ["light", "heavy"] as const) for (const way of WAYS) for (const swing of swingSteps(attack, way)) {
      all.push({ what: `${attack} ${way} step ${swing.step}`, action: "attack", t: 1, way, swing, twoHanded });
    }
  }
  return all;
}

test("the beard never cuts into his chest or arms: on guard, blocking, swinging, dodging or staggered", () => {
  const { build, joints, beard } = built(NPC_LOOKS.bram.look), body = BATTLE_BUILDS[build.look.body];
  const points = beard!.getVerticesData("position")!, local = new Vector3(), into = new Matrix();
  const parts = (["belly", "ribs", "shoulder", "upperArm", "forearm", "hand"] as BodyPart[]).flatMap((part) =>
    SHAPES[part].joints.map((joint) => ({ part, joint, power: SHAPES[part].roundness ?? ROUNDNESS,
      sections: stretched(joint, SHAPES[part].sections(body).map(toMetres)) })));
  const hits = new Map<string, string>();
  for (const { what, action, t, way, swing, twoHanded } of doings()) {
    const p = personPose(playerDoing(action, t, way === "stab" ? null : way), { swing }, MOTIONS.melee, {
      build, alive: true, dodge: { x: 0, z: 1 }, stagger: action === "stagger" ? { left: 0.6 - t, of: 0.6 } : { left: 0, of: 0 },
      deadTime: 0, time: 0, walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, side: 1, guard: "one", twoHanded });
    for (const name of POSED_JOINTS) joints[name].rotation.set(p.joints[name].x, p.joints[name].y, p.joints[name].z);
    joints.root.position.copyFromFloats(p.shift.x, p.rootY, p.shift.z);
    reachUnder(joints, build.look.body, 1, p.under, p.shift, p.hand, holdingOf(p.blade, p.edge, new Quaternion()),
      { hand: p.offHand, holding: Quaternion.Identity(), held: null, free: p.offFree }, WEAPON_LOOKS["wooden-sword"], p.gripped ? 1 : 0);
    const world = joints.head.computeWorldMatrix(true);
    for (const { part, joint, power, sections } of parts) {
      world.multiplyToRef(Matrix.Invert(joints[joint].computeWorldMatrix(true)), into);
      for (let i = 0; i < points.length; i += 3) {
        Vector3.TransformCoordinatesFromFloatsToRef(points[i]!, points[i + 1]!, points[i + 2]!, into, local);
        if (local.y < sections[0]!.y || local.y > sections.at(-1)!.y) continue;
        const s = sectionAt(sections, local.y);
        const inside = Math.abs((local.x - (s.dx ?? 0)) / s.x) ** power + Math.abs((local.z - (s.dz ?? 0)) / s.z) ** power < 1;
        if (inside) hits.set(`${part} (${twoHanded ? "two hands" : "one"})`, what);
      }
    }
  }
  assert.deepEqual([...hits], []);
});
