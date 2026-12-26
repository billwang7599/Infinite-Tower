import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { wrapAngle } from "@infinite-tower/shared";
import type { ArenaThing, Placed } from "../../../src/visuals/arenas/models.js";
import { clearingLayout, OAK_ANGLE, SMITHY_ANGLE } from "../../../src/visuals/arenas/forest-clearing/layout.js";
import { GIANT_RAD, mireLayout, mirePools } from "../../../src/visuals/arenas/mire/layout.js";
import { CRANE_RAD, quarryLayout, TERRACE } from "../../../src/visuals/arenas/quarry/layout.js";
import { ARENA_PLANTS, isArenaPlant, ringSpots, type ArenaPlant } from "../../../src/visuals/arenas/plants.js";
import { ARCH_RAD, ruinsLayout } from "../../../src/visuals/arenas/stone-ruins/layout.js";
import { MODELS } from "../../../src/visuals/models/catalog.js";
import { TREES } from "../../../src/visuals/trees/treeCatalog.js";

/** A plant's own reach (m), from its form. */
const plantReach = (name: ArenaPlant) => ARENA_PLANTS[name].form().reach * ARENA_PLANTS[name].size;
const RADIUS = 16;
/** How far each model reaches from its spot toward the arena's middle at scale 1 (m), from arena_scenery.py. */
const REACH_M: Partial<Record<ArenaThing, number>> = {
  "arena-ruin-arch": 1.4, "arena-ruin-wall-a": 1.1, "arena-ruin-wall-b": 1.1, "arena-ruin-wall-c": 1.1,
  "arena-ruin-column": 0.8, "arena-ruin-column-broken": 0.8, "arena-ruin-drums": 1.1, "arena-ruin-blocks": 1.3,
  "arena-rock-a": 1.1, "arena-rock-b": 1.4, "arena-rock-c": 1.0,
  "arena-menhir": 0.7, "arena-menhir-b": 0.7, "tree-bog-stump": 1.2,
  "tree-bog-log": 1.7, "tree-log": 1.7, "tree-stump": 1.2, anvil: 0.5,
  "arena-quarry-stack-a": 0.95, "arena-quarry-stack-b": 0.95, "arena-quarry-barrels": 0.8, "arena-quarry-lantern": 0.7,
  "arena-quarry-cart": 1.0, "arena-quarry-track": 0.7, "arena-quarry-crane": 1.25,
};
const LAYOUTS: Record<string, Placed[]> = {
  ruins: ruinsLayout(RADIUS), clearing: clearingLayout(RADIUS), mire: mireLayout(RADIUS), quarry: quarryLayout(RADIUS),
};
const dist = ({ x, z }: { x: number; z: number }) => Math.hypot(x, z);
const angleOf = ({ x, z }: { x: number; z: number }) => Math.atan2(x, z);

describe("the arenas' scenery", () => {
  test("everything stands outside the ring, clear of where fighters and the camera go", () => {
    for (const [arena, layout] of Object.entries(LAYOUTS)) {
      for (const { name, spot } of layout) {
        if (name === "arena-quarry-terrace") continue;
        const reach = (isArenaPlant(name) ? plantReach(name) : REACH_M[name] ?? 1.5) * spot.scale;
        assert.ok(dist(spot) - reach >= RADIUS + 0.3, `${arena}: ${name} at ${dist(spot).toFixed(2)} reaches in`);
      }
    }
  });

  test("what grows round a fight stays in its ring, in clumps too, and grows the same every time", () => {
    for (const clumpM of [0, 1.5]) {
      const ring = { from: RADIUS + 1, to: RADIUS + 12, clumpM, seed: 5 }, spots = [...ringSpots(ring, 2)].map(({ x, z }) => ({ x, z }));
      assert.ok(spots.length > 500);
      for (const s of spots) assert.ok(dist(s) >= ring.from && dist(s) <= ring.to);
      assert.deepEqual([...ringSpots(ring, 2)].map(({ x, z }) => ({ x, z })), spots);
    }
  });

  test("the quarry's cut steps start past its shelf and ring it whole", () => {
    const steps = LAYOUTS.quarry!.filter((p) => p.name === "arena-quarry-terrace");
    assert.equal(steps.length, TERRACE.segments);
    for (const { spot } of steps) assert.deepEqual([spot.x, spot.z, spot.scale], [0, 0, RADIUS / TERRACE.modelRadius]);
    assert.ok(TERRACE.modelRadius + TERRACE.fromM > TERRACE.modelRadius + 3);
  });

  test("each has its landmark, ahead of where a fight starts (+z), so it's seen at once", () => {
    const landmark = (layout: Placed[], name: ArenaThing, rad: number) => {
      const p = layout.find((l) => l.name === name);
      assert.ok(p, name);
      assert.ok(Math.abs(wrapAngle(angleOf(p.spot) - rad)) < 0.1 && Math.abs(rad) < 0.8, name);
    };
    landmark(LAYOUTS.ruins!, "arena-ruin-arch", ARCH_RAD);
    landmark(LAYOUTS.clearing!, "tree-oak-great", OAK_ANGLE);
    landmark(LAYOUTS.clearing!, "forge", SMITHY_ANGLE);
    landmark(LAYOUTS.mire!, "tree-drowned-giant", GIANT_RAD);
    landmark(LAYOUTS.quarry!, "arena-quarry-crane", CRANE_RAD);
  });

  test("each is full round its ring, a near layer, a middle and a far one", () => {
    for (const [arena, layout] of Object.entries(LAYOUTS)) {
      for (const [from, to, least] of [[RADIUS, RADIUS + 4, 20], [RADIUS + 4, RADIUS + 25, 25], [RADIUS + 25, 99, 25]]) {
        const n = layout.filter((p) => dist(p.spot) >= from! && dist(p.spot) < to! && p.name !== "arena-quarry-terrace");
        assert.ok(n.length >= least!, `${arena}: ${n.length} between ${from} and ${to} m`);
        const quarters = new Set(n.map((p) => Math.floor(((angleOf(p.spot) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 2))));
        assert.equal(quarters.size, 4, `${arena}: a bare side between ${from} and ${to} m`);
      }
    }
  });

  test("the mire's pools lie in the bog, never in the fight", () => {
    for (const p of mirePools(RADIUS)) assert.ok(dist(p) - p.scale >= RADIUS + 1, `${dist(p)}`);
  });

  test("only models and plants there are, the same every time", () => {
    for (const layout of Object.values(LAYOUTS)) {
      for (const p of layout) assert.ok(([...MODELS, ...TREES] as string[]).includes(p.name) || isArenaPlant(p.name), p.name);
    }
    assert.deepEqual(ruinsLayout(RADIUS), LAYOUTS.ruins);
    assert.deepEqual(quarryLayout(RADIUS), LAYOUTS.quarry);
  });
});
