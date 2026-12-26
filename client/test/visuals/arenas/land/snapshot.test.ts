import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DirectionalLight, MeshBuilder, NullEngine, PointLight, Scene, TransformNode, UniversalCamera, Vector3 } from "@babylonjs/core";
import { inArena, tileAt, type FightPlace } from "@infinite-tower/shared";
import { WORLD } from "../../../../../server/src/core/world/index.js";
import { arenaSky } from "../../../../src/visuals/arenas/land/sky.js";
import { landArena, lightsNear } from "../../../../src/visuals/arenas/land/snapshot.js";
import { smoothCanvas } from "../../../../src/visuals/overworld/paint/texture.js";
import { smoothGround } from "../../../../src/visuals/overworld/smooth.js";
import { terrainArt } from "../../../../src/visuals/overworld/terrainArt.js";
import { createSky, SHADOW_ANCHOR } from "../../../../src/visuals/sky/sky.js";
import { stubCanvas } from "../../../fixtures/canvas.js";

stubCanvas();
const { layout } = WORLD, RADIUS_M = 16;
const ORCHARD: FightPlace = { x: -66.5, z: -30.5, turnRad: 0 }, SHORE: FightPlace = { x: -16.5, z: -31.5, turnRad: Math.PI / 2 };

function stage() {
  const scene = new Scene(new NullEngine()), camera = new UniversalCamera("eye", Vector3.Zero(), scene);
  const sky = createSky(scene), ctx = { scene, camera, sky } as never, own = { art: terrainArt(scene), models: () => null };
  // As if the overworld had painted its ground already, so only what the ring changes is painted here.
  const { pxPerTile } = smoothGround()!, picture = smoothCanvas(scene, "ground", 16 * pxPerTile, 16 * pxPerTile, () => {});
  return {
    scene,
    build(place: FightPlace) {
      const root = new TransformNode("arena", scene), lights = lightsNear(layout, place, 20, RADIUS_M);
      sky.look(arenaSky("grass-field"), lights);
      const job = landArena(ctx, own, { map: layout, flow: new Map(), ground: () => picture }, place, RADIUS_M, root, lights);
      while (!job.next().done);
      return root;
    },
  };
}

describe("a fight's piece of the land", () => {
  test("the same spot is built the same, another spot otherwise", () => {
    const { build, scene } = stage();
    const drawn = (place: FightPlace) => {
      const root = build(place), all = root.getChildMeshes().map((m) => `${m.name} ${m.getTotalVertices()} ${m.absolutePosition}`);
      root.dispose();
      return all;
    };
    const first = drawn(ORCHARD);
    assert.deepEqual(drawn(ORCHARD), first);
    assert.notDeepEqual(drawn(SHORE), first);
    scene.dispose();
  });

  test("fight after fight in other places leaves nothing behind", () => {
    const { build, scene } = stage();
    const held = () => [scene.meshes.length, scene.materials.length, scene.textures.length, scene.geometries.length, scene.transformNodes.length];
    for (const place of [ORCHARD, SHORE]) build(place).dispose();
    const before = held();
    for (const place of [ORCHARD, SHORE, ORCHARD, SHORE]) build(place).dispose();
    assert.deepEqual(held(), before);
    scene.dispose();
  });

  test("what grows is culled by where it's drawn, not by where it grows on the map", () => {
    const { build, scene } = stage(), turf = build(ORCHARD).getChildMeshes().find((m) => m.name === "grass-ring")!;
    const { minimumWorld: low, maximumWorld: high } = turf.getBoundingInfo().boundingBox;
    assert.ok(low.x < 0 && high.x > 0 && low.z < 0 && high.z > 0 && high.x - low.x < 45, `${low} to ${high}`);
    scene.dispose();
  });

  test("the lake is on its true side, turned with the fight", () => {
    const { build, scene } = stage();
    const water = [...Array(41)].flatMap((_, i) => [...Array(41)].map((_, k) => ({ x: SHORE.x + i - 20, z: SHORE.z + k - 20 })))
      .filter((p) => tileAt(layout, p.x, p.z) === "water").map((p) => inArena(SHORE, p));
    const mean = { x: water.reduce((n, p) => n + p.x, 0) / water.length, z: water.reduce((n, p) => n + p.z, 0) / water.length };
    const surfaces = build(SHORE).getChildMeshes().filter((m) => /water/i.test(m.name));
    assert.ok(surfaces.length > 0);
    const weight = (m: (typeof surfaces)[number]) => m.getTotalVertices(), all = surfaces.reduce((n, m) => n + weight(m), 0);
    const at = surfaces.reduce((v, m) => v.add(m.getBoundingInfo().boundingSphere.centerWorld.scale(weight(m) / all)), Vector3.Zero());
    assert.ok(at.x * mean.x + at.z * mean.z > 0.7 * Math.hypot(at.x, at.z) * Math.hypot(mean.x, mean.z), `drawn towards ${at}, is towards ${mean.x},${mean.z}`);
    scene.dispose();
  });

  test("a campfire near by lights the fight from where it burns", () => {
    const fire = layout.campfires[0]!, place = { x: fire.x + 10, z: fire.z, turnRad: 0 };
    const [light] = lightsNear(layout, place, 20, RADIUS_M);
    assert.ok(light);
    assert.ok(Math.abs(light.at.x + 20) < 1 && Math.abs(light.at.z) < 1);
  });

  test("by a fire the land throws no shadows from it, only from the sun (six drawings of everything)", () => {
    const { build, scene } = stage(), fire = layout.campfires[0]!, casts = (type: typeof PointLight | typeof DirectionalLight) =>
      scene.lights.filter((l) => l instanceof type && l.getShadowGenerator()).flatMap((l) => l.getShadowGenerator()!.getShadowMap()!.renderList!)
        .filter((m) => m.name !== SHADOW_ANCHOR).length;
    build({ x: fire.x + 8, z: fire.z, turnRad: 0 });
    assert.equal(casts(PointLight), 0);
    assert.ok(casts(DirectionalLight) > 0);
    scene.dispose();
  });

  test("only a fire right by the ring throws shadows", () => {
    const fire = layout.campfires[0]!, off = (tiles: number) =>
      lightsNear(layout, { x: fire.x + tiles, z: fire.z, turnRad: 0 }, 20, RADIUS_M)[0]?.unshadowed;
    assert.deepEqual([off(8), off(18)], [false, true]);
    const scene = new Scene(new NullEngine()), sky = createSky(scene), box = MeshBuilder.CreateBox("wolf", {}, scene);
    sky.look(arenaSky("grass-field"), lightsNear(layout, { x: fire.x + 18, z: fire.z, turnRad: 0 }, 20, RADIUS_M));
    sky.castShadows(box);
    const casts = scene.lights.filter((l) => l instanceof PointLight)
      .some((l) => l.getShadowGenerator()!.getShadowMap()!.renderList!.includes(box));
    assert.equal(casts, false);
    scene.dispose();
  });
});
