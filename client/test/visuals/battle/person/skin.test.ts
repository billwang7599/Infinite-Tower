import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NullEngine, Ray, Scene, TransformNode, Vector3, type AbstractMesh, type Mesh } from "@babylonjs/core";
import { LOOK_OPTIONS, PLAYER_LOOK, WAYS } from "@infinite-tower/shared";
import type { DrawnLook } from "../../../../src/gfx/look/look.js";
import { holdingOf } from "../../../../src/visuals/battle/blade.js";
import { reachUnder } from "../../../../src/visuals/battle/person/animation.js";
import { REGIONS } from "../../../../src/visuals/battle/person/mesh.js";
import { buildPerson, disposePerson, personBuild } from "../../../../src/visuals/battle/person/model.js";
import { personPose, POSED_JOINTS } from "../../../../src/visuals/battle/person/pose.js";
import { M_PER_PX } from "../../../../src/visuals/battle/person/skeleton.js";
import { posedBoxes, posedPoints, regionOf } from "../../../../src/visuals/battle/person/skin.js";
import { wearOf, type ShownGear } from "../../../../src/visuals/battle/person/worn.js";
import { lensFade } from "../../../../src/visuals/battle/lens.js";
import { headMeshes, neckMeshes } from "../../../../src/visuals/battle/selfFade.js";
import { MOTIONS, WEAPON_LOOKS } from "../../../../src/visuals/battle/weapons.js";
import { NPC_LOOKS } from "../../../../src/visuals/npcs/index.js";
import { makeToon } from "../../../../src/visuals/toon/fighters.js";
import { drawnPoints, MODELLED, posedCopy } from "../../../fixtures/modelledBody.js";
import { playerDoing } from "../../../fixtures/players.js";
import { swingSteps } from "../../../fixtures/swings.js";

/** Where a pack's strap crosses the shoulder, as a share of the way out to the arm. */
const STRAP_OUT = 0.46;
/** How far a belt may stand off the coat (m). */
const BELT_OFF_M = 0.02;
const MOST_TRIANGLES = 20_000, LEAST_TRIANGLES = 15_000;

function person(look: DrawnLook = PLAYER_LOOK, gear: ShownGear = {}, scene = new Scene(new NullEngine())) {
  const node = new TransformNode("p", scene), build = personBuild(look);
  const model = buildPerson({ scene, sky: { castShadows() {} } } as never, 1, node, build, wearOf(gear), MODELLED);
  return { scene, node, build, model, joints: model.joints };
}
type Person = ReturnType<typeof person>;
const part = (p: Person, name: string) => p.model.meshes.find((m) => m.name === `person-${name}`)!;
const triangles = (meshes: readonly AbstractMesh[]) => meshes.reduce((sum, m) => sum + m.getTotalIndices() / 3, 0);

function swing({ model, joints, build }: Person, attack: "light" | "heavy", way: (typeof WAYS)[number], share: number, twoHanded: boolean): void {
  const steps = swingSteps(attack, way), now = steps[Math.floor(share * (steps.length - 1))]!;
  const p = personPose(playerDoing("attack", 1, way === "stab" ? null : way), { swing: now }, MOTIONS.melee, {
    build, alive: true, dodge: { x: 0, z: 1 }, stagger: { left: 0, of: 0 }, deadTime: 0, time: 0,
    walk: { phase: 0, speed: 0, way: { x: 0, z: 1 } }, side: 1, guard: "one", twoHanded });
  for (const n of POSED_JOINTS) joints[n].rotation.set(p.joints[n].x, p.joints[n].y, p.joints[n].z);
  joints.root.position.copyFromFloats(p.shift.x, p.rootY, p.shift.z);
  reachUnder(joints, build.look.body, 1, p.under, p.shift, p.hand, holdingOf(p.blade, p.edge, p.joints.hips as never),
    { hand: p.offHand, holding: p.off ? holdingOf(p.off.blade, p.off.edge, p.joints.spine as never) : joints.hips.absoluteRotationQuaternion, held: null, free: p.offFree },
    WEAPON_LOOKS.sword, p.gripped ? 1 : 0);
  model.skin!.follow();
}

describe("the fighters' body as modelled", () => {
  test("is whole: every region is there, on bones the game has, and each hair style is one", () => {
    for (const region of REGIONS) assert.ok(MODELLED.parts.some((p) => p.region === region), region);
    for (const style of LOOK_OPTIONS.hair) assert.ok(MODELLED.parts.some((p) => p.name === `${style}-still`), style);
    for (const { name, positions, normals, indices, joints, weights } of MODELLED.parts) {
      const count = positions.length / 3;
      assert.equal(normals.length, positions.length, name);
      assert.ok(indices.every((i) => i < count), name);
      if (!joints) continue;
      assert.ok(joints.every((j) => j < MODELLED.bones.length), name);
      for (let v = 0; v < count; v++) assert.ok(Math.abs(weights!.slice(v * 4, v * 4 + 4).reduce((a, b) => a + b) - 1) < 1e-4, name);
    }
  });

  /** From least to most along an axis (0 across, 1 up, 2 ahead) of a part's points, m. */
  const span = (name: string, axis: number, of = (_y: number) => true): [number, number] => {
    const at = MODELLED.parts.filter((p) => p.name === name).flatMap(({ positions: v }) =>
      Array.from({ length: v.length / 3 }, (_, i) => i * 3).filter((i) => of(v[i + 1]!)).map((i) => v[i + axis]!));
    return [Math.min(...at), Math.max(...at)];
  };

  test("hair stays close to the head, whatever the cut", () => {
    const [left, right] = span("head", 0);
    for (const style of LOOK_OPTIONS.hair) {
      const [from, to] = span(`${style}-still`, 0);
      assert.ok(to - from < (right - left) * 1.2, `${style}: ${((to - from) / (right - left)).toFixed(2)}`);
    }
  });

  test("the face narrows from the cheekbones to a small chin in one soft slant, with no corner at the jaw", () => {
    const [chin, crown] = span("head", 1), high = crown - chin;
    const wide = [0.04, 0.12, 0.2, 0.28, 0.36, 0.44].map((up) => {
      const y = chin + up * high, [from, to] = span("head", 0, (at) => Math.abs(at - y) < 0.05 * high);
      return to - from;
    });
    const steps = wide.slice(1).map((w, i) => (w - wide[i]!) / wide.at(-1)!);
    assert.ok(wide[1]! < 0.62 * wide.at(-1)!, `at the chin ${(wide[1]! / wide.at(-1)!).toFixed(2)}`);
    assert.ok(steps.every((s) => s > 0 && s < 0.3), steps.map((s) => s.toFixed(2)).join(" "));
  });

  test("the light takes the nose, the mouth and the skin between as one, so its edge never crosses them", () => {
    const { positions, normals, uvs } = MODELLED.parts.find((p) => p.material === "face")!, front: Vector3[] = [];
    // Across the face's picture, then down it; not the jaw's underside.
    for (let i = 0; i < uvs!.length / 2; i++) {
      const [u, v] = [uvs![i * 2]!, uvs![i * 2 + 1]!];
      if (Math.abs(u - 0.5) < 0.12 && v > 0.62 && v < 0.86 && positions[i * 3 + 2]! > 0.06) front.push(Vector3.FromArray(normals, i * 3));
    }
    assert.ok(front.length > 40);
    const middle = front.reduce((a, b) => a.add(b)).normalize();
    const most = Math.max(...front.map((n) => (Math.acos(Math.min(1, Vector3.Dot(n, middle))) * 180) / Math.PI));
    assert.ok(most < 12, `${most.toFixed(0)} degrees apart`);
  });

  test("the hair over the crown is one surface: separate locks there outline each other in dots", () => {
    for (const style of LOOK_OPTIONS.hair) {
      const { positions: v, indices } = MODELLED.parts.find((p) => p.name === `${style}-still`)!;
      const ids = new Map<string, number>(), at = Array.from({ length: v.length / 3 }, (_, i) => {
        const key = [0, 1, 2].map((k) => Math.round(v[i * 3 + k]! * 1e5)).join();
        return ids.get(key) ?? (ids.set(key, ids.size), ids.size - 1);
      });
      const of = Array.from({ length: ids.size }, (_, i) => i);
      const root = (i: number): number => (of[i] === i ? i : (of[i] = root(of[i]!)));
      for (let i = 0; i < indices.length; i += 3) for (const k of [1, 2]) of[root(at[indices[i + k]!]!)] = root(at[indices[i]!]!);
      const ys = Array.from({ length: at.length }, (_, i) => v[i * 3 + 1]!), low = Math.min(...ys), high = Math.max(...ys);
      const crowning = new Set(at.filter((_, i) => ys[i]! > high - 0.08 * (high - low)).map(root));
      // The dark inside, and the hair; a ponytail's fringe lies over what's drawn back.
      assert.ok(crowning.size <= (style === "ponytail" ? 3 : 2), `${style}: ${crowning.size}`);
    }
  });

  test("a bob and long hair cover the ears: straight out from each of an ear's points there's hair", () => {
    const { positions: ear } = MODELLED.parts.find((p) => p.name === "ears")!;
    for (const style of ["bob", "long"]) {
      const { positions: v, indices } = MODELLED.parts.find((p) => p.name === `${style}-still`)!;
      const corner = (i: number) => Vector3.FromArray(v, indices[i]! * 3);
      const hair = Array.from({ length: indices.length / 3 }, (_, i) => [corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)] as const);
      for (let i = 0; i < ear.length; i += 3) {
        const at = Vector3.FromArray(ear, i), out = new Ray(at, new Vector3(Math.sign(at.x), 0, 0), 1);
        assert.ok(hair.some(([a, b, c]) => out.intersectsTriangle(a, b, c)), `${style}: bare at ${at}`);
      }
    }
  });

  test("a ponytail has a tie at its root and is a thick tail below it", () => {
    const tie = span("ponytail-tie", 1), tail = span("ponytail-sway", 1);
    assert.ok(tie[1] > tail[1], "the tie shows over the tail, from behind");
    const below = (y: number) => y < tie[0] && y > tie[0] - 0.1;
    for (const axis of [0, 2]) {
      const [from, to] = span("ponytail-sway", axis, below);
      assert.ok(to - from > 0.1, `${axis}: ${(to - from).toFixed(3)} m`);
    }
  });

  test("the coat's vent is a plain lap behind: its piping keeps to the hem there", () => {
    const hem = MODELLED.parts.filter((p) => p.material === "accent" && p.region === "torso");
    let behind = 0;
    for (const { positions: v } of hem) for (let i = 0; i < v.length; i += 3) {
      if (v[i + 2]! > -0.08) continue;
      behind++;
      assert.ok(v[i + 1]! < 0.46, `piping ${v[i + 1]!.toFixed(2)} m up the back`);
    }
    assert.ok(behind > 20);
  });

  test("a fighter is within its triangles, in every hair style", () => {
    for (const hair of LOOK_OPTIONS.hair) {
      const { model } = person({ ...PLAYER_LOOK, hair }), count = triangles(model.meshes);
      assert.ok(count >= LEAST_TRIANGLES && count <= MOST_TRIANGLES, `${hair}: ${count}`);
    }
  });

  test("its faces look outward: they wind the way their normals point", () => {
    for (const { name, positions, normals, indices } of MODELLED.parts) {
      let wrong = 0;
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => Vector3.FromArray(positions, indices[i + k]! * 3)) as [Vector3, Vector3, Vector3];
        // Babylon's fronts are clockwise in its left-handed axes.
        const face = Vector3.Cross(b.subtract(a), c.subtract(a));
        const n = [0, 1, 2].reduce((sum, k) => sum.add(Vector3.FromArray(normals, indices[i + k]! * 3)), Vector3.Zero());
        if (Vector3.Dot(face, n) > 0) wrong++;
      }
      assert.ok(wrong / (indices.length / 3) < 0.03, `${name}: ${wrong} of ${indices.length / 3}`);
    }
  });
});

describe("a bent person", () => {
  test("at rest stands on the floor, as tall as the lofted one, its hands at its hand joints", () => {
    for (const body of LOOK_OPTIONS.body) {
      const p = person({ ...PLAYER_LOOK, body });
      const ys = p.model.meshes.flatMap((m) => drawnPoints(m).map((v) => v.y)), floor = p.model.holder.getAbsolutePosition().y;
      assert.ok(Math.abs(Math.min(...ys.slice(0, 50_000)) - floor) < 0.02, `${body}: feet ${Math.min(...ys) - floor}`);
      for (const side of ["R", "L"] as const) {
        const fist = drawnPoints(p.model.meshes.find((m) => regionOf(m) === `arm.${side}` && m.material!.name === "person-skin")!);
        const hand = p.joints[`hand.${side}`].getAbsolutePosition();
        assert.ok(Math.min(...fist.map((v) => Vector3.Distance(v, hand))) < 0.06, `${body} ${side}`);
      }
    }
  });

  test("no triangle is stretched out of shape in any swing, with one hand or two", () => {
    const p = person(), cloth = p.model.meshes.filter((m) => m.skeleton);
    const rest = new Map(cloth.map((m) => [m, drawnPoints(m)]));
    for (const two of [false, true]) for (const way of WAYS) for (const share of [0.2, 0.45, 0.6, 0.9]) {
      swing(p, "heavy", way, share, two);
      for (const m of cloth) {
        const now = drawnPoints(m), was = rest.get(m)!, idx = m.getIndices()!;
        for (let i = 0; i < idx.length; i += 3) {
          const [a, b] = [idx[i]!, idx[i + 1]!], long = Vector3.Distance(now[a]!, now[b]!);
          assert.ok(long < 0.12 || long < 2.5 * Vector3.Distance(was[a]!, was[b]!), `${m.name} ${way} ${share}: an edge ${long.toFixed(2)} m long`);
        }
      }
    }
  });

  test("its boxes and outermost points are where it's drawn, not where it was modelled", () => {
    const p = person();
    swing(p, "heavy", "tb", 0.45, false);
    for (const m of p.model.meshes.filter((x) => regionOf(x)?.startsWith("arm"))) {
      const points = drawnPoints(m), least = Math.min(...points.map((v) => v.y));
      const inHolder = p.model.holder.getAbsolutePosition().y;
      assert.ok(Math.abs(Math.min(...posedPoints(m)!.map((v) => v.y)) + inHolder - least) < 0.02, m.name);
      const boxes = posedBoxes(m)!;
      const inside = points.filter((v) => boxes.some((b) => {
        const d = v.subtract(b.centerWorld);
        return b.directions.every((way, i) => Math.abs(Vector3.Dot(d, way.normalizeToNew())) <= b.extendSize.asArray()[i]! * way.length() + 0.02);
      }));
      assert.ok(inside.length > 0.97 * points.length, `${m.name}: ${inside.length} of ${points.length}`);
    }
  });

  test("two people share its buffers; disposing one leaves the other, and nothing of its own behind", () => {
    const a = person(), before = a.scene.meshes.length, b = person(NPC_LOOKS.bram.look, {}, a.scene);
    assert.equal(part(a, "torso").geometry, part(b, "torso").geometry);
    assert.notEqual(part(a, "torso").skeleton, part(b, "torso").skeleton);
    disposePerson(b.model);
    assert.equal(a.scene.meshes.length, before);
    assert.equal(a.scene.skeletons.length, 1);
    assert.ok(part(a, "torso").getVerticesData("position"));
  });

  test("an outline hull bends with its part", () => {
    const p = person(), toon = makeToon(p.scene, () => 1);
    for (const m of [...p.model.meshes]) toon(m);
    swing(p, "heavy", "rl", 0.45, true);
    for (const m of p.model.meshes.filter((x) => x.skeleton)) {
      const hull = m.getChildMeshes(true).find((h) => h.name === `${m.name}-outline`) as Mesh;
      assert.equal(hull.skeleton, m.skeleton, m.name);
      const at = drawnPoints(m), round = drawnPoints(hull);
      at.forEach((v, i) => assert.ok(Vector3.Distance(v, round[i]!) < 1e-5, m.name));
    }
  });

  test("the eye at its sword hand fades that arm, not the other, its legs or its head", () => {
    const p = person();
    swing(p, "heavy", "tb", 0.45, false);
    const hand = p.joints["hand.R"].getAbsolutePosition(), shown = lensFade(p.node, { x: hand.x, y: hand.y, z: hand.z });
    for (const m of p.model.meshes) {
      const region = regionOf(m);
      if (region === "arm.R") assert.ok((shown.get(m) ?? 1) < 0.05, m.name);
      if (region?.startsWith("leg") || region === "arm.L") assert.ok((shown.get(m) ?? 1) > 0.9, m.name);
    }
  });

  test("your head's fade takes its head, hair and collar, and leaves the coat", () => {
    for (const hair of LOOK_OPTIONS.hair) {
      const { model, joints } = person({ ...PLAYER_LOOK, hair }), head = headMeshes(model.meshes, joints), neck = neckMeshes(model.meshes, joints);
      assert.ok(head.some((m) => m.name === "person-head") && head.some((m) => m.name === `person-${hair}-still`), hair);
      assert.ok(neck.length >= 2 && neck.every((m) => !head.includes(m)));
      assert.ok(![...head, ...neck].some((m) => regionOf(m) === "torso"));
    }
  });

  test("what's worn is drawn over it, bending with the coat at the waist", () => {
    const plain = person().model.meshes.length;
    for (const gear of [{ cap: "wool-cap" }, { cap: "feathered-hat" }, { back: "canvas-backpack" }, { leftWrist: "braided-bracelet" }] as ShownGear[]) {
      assert.ok(person(PLAYER_LOOK, gear).model.meshes.length > plain, JSON.stringify(gear));
    }
    const p = person(PLAYER_LOOK, { belt: "leather-belt" }), belts = p.model.meshes.slice(plain);
    assert.equal(belts.length, 2);
    for (const belt of belts) assert.equal(belt.skeleton, p.model.skin);
  });

  test("a belt lies close round the coat, over the coat's own, in every body type", () => {
    for (const body of LOOK_OPTIONS.body) {
      const p = person({ ...PLAYER_LOOK, body }, { belt: "leather-belt" }), { model, joints } = p;
      model.skin!.follow();
      const isBelt = (m: AbstractMesh) => m.name === "person-belly-trim" && m.material?.name === "person-leather", at = joints.spine.getAbsolutePosition();
      const belt = model.meshes.filter(isBelt).map(posedCopy), coat = model.meshes.filter((m) => regionOf(m) === "torso" && m.name !== "person-belly-trim").map(posedCopy);
      for (const up of [-3, -2.2, -1.6]) for (let i = 2; i < 23; i++) { // all round but behind the buckle
        const a = (i / 24) * 2 * Math.PI, out = new Vector3(Math.sin(a), 0, Math.cos(a));
        const inward = new Ray(at.add(out).add(new Vector3(0, up * M_PER_PX, 0)), out.scale(-1), 1);
        const near = (on: readonly Mesh[]) => Math.min(...on.map((m) => inward.intersectsMesh(m)).map((h) => h.hit ? h.distance : Infinity));
        const over = near(coat) - near(belt);
        assert.ok(over > 0 && over < BELT_OFF_M, `${body} at ${i * 15} degrees, ${up} px: ${over} m over the coat`);
      }
      p.scene.dispose();
    }
  });

  test("a pack hangs from a strap over each shoulder, lying on the coat's cloth, in every body type", () => {
    for (const body of LOOK_OPTIONS.body) {
      const p = person({ ...PLAYER_LOOK, body }, { back: "canvas-backpack" }), { model, joints } = p;
      model.skin!.follow();
      const chest = joints.chest.getAbsolutePosition(), out = Math.abs(joints["upper_arm.R"].getAbsolutePosition().x - chest.x) * STRAP_OUT;
      const coat = model.meshes.filter((m) => regionOf(m) === "torso" && m.material?.name === "person-cloth").map(posedCopy);
      const straps = model.meshes.filter((m) => m.name === "person-ribs-trim").map(posedCopy);
      for (const side of [-1, 1]) for (const up of [-0.04, 0, 0.04, 0.08]) {
        const from = new Ray(new Vector3(chest.x + side * out, chest.y + up, chest.z + 1), new Vector3(0, 0, -1), 1);
        const near = (on: readonly Mesh[]) => Math.min(...on.map((m) => from.intersectsMesh(m)).map((h) => h.hit ? h.distance : Infinity));
        const over = near(coat) - near(straps);
        assert.ok(over > 0 && over < 0.03, `${body} ${side} ${up}: ${over} m over the coat`);
      }
      // And under the arm, back to the pack: never a loose end on the chest.
      const pack = model.meshes.filter((m) => m.name === "person-back-trim").flatMap(drawnPoints), packFront = Math.max(...pack.map((q) => q.z));
      for (const strap of model.meshes.filter((m) => m.name === "person-ribs-trim")) {
        const points = drawnPoints(strap), low = Math.min(...points.map((q) => q.y));
        const end = Math.min(...points.filter((q) => q.y < low + 0.02).map((q) => q.z));
        assert.ok(end < packFront + 0.01 && low > Math.min(...pack.map((q) => q.y)), `${body}: its low end ${end}, the pack's front ${packFront}`);
      }
      p.scene.dispose();
    }
  });

  test("Bram fights in it too: his own hair, colours and beard", () => {
    const { model, joints } = person(NPC_LOOKS.bram.look);
    assert.ok(model.meshes.some((m) => m.name === "person-beard" && m.parent === joints.head));
    assert.ok(model.meshes.some((m) => m.name === `person-${NPC_LOOKS.bram.look.hair}-still`));
  });
});
