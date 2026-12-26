import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Matrix, NullEngine, Scene, UniversalCamera, Vector3 } from "@babylonjs/core";
import { CHUNK_SEND_TILES, CHUNK_DROP_TILES, CHUNK_TILES, VIEW } from "@infinite-tower/shared";
import { placeCamera } from "../../../src/modes/overworld/cameraPlace.js";
import { CLEAR } from "../../../src/modes/overworld/cameraRoom.js";
import { orbitFor } from "../../../src/modes/overworld/lens.js";
import {
  AHEAD_TILES, BUILD_BUDGET_MS, buildPlan, buildRank, COVERED_BUDGET_MS, MUST_BUILD_TILES, HIDE_MARGIN_TILES, levelAt, NEAR_TILES, seenGround, SHOWN_MOST_TILES, type Outlook, SKY_BLEND_TILES,
  skyBlendAt,
} from "../../../src/visuals/overworld/chunks.js";

const WIDTH_PX = 1600, HEIGHT_PX = Math.round(WIDTH_PX / VIEW.maxAspect), DEG = Math.PI / 180;

/** The camera as it stands with nothing in the way, over a walker at (0, 0). */
function outlook(viewRad: number, zoom: number) {
  const orbit = orbitFor(viewRad, zoom);
  const { eye, fovRad } = placeCamera({ x: 0, y: 0, z: 0 }, 0, viewRad, orbit, { ...CLEAR, pitchRad: orbit.pitchRad });
  return { eyeY: eye.y, outTiles: -eye.z, viewRad, fovRad };
}

/** How far from the walker the screen's edges meet the ground; Infinity over the horizon. */
function farthestSeen({ eyeY, outTiles, viewRad, fovRad }: Outlook): number {
  const engine = new NullEngine({
    renderWidth: WIDTH_PX, renderHeight: HEIGHT_PX, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1,
  });
  const camera = new UniversalCamera("camera", new Vector3(0, eyeY, -outTiles), new Scene(engine));
  camera.fov = fovRad;
  camera.rotation.x = viewRad;
  const seen = [0, WIDTH_PX].map((px) => {
    const { origin, direction } = camera.getScene().createPickingRay(px, 0, Matrix.Identity(), camera);
    const along = -origin.y / direction.y;
    return direction.y >= 0 ? Infinity : Math.hypot(origin.x + direction.x * along, origin.z + direction.z * along);
  });
  engine.dispose();
  return Math.max(...seen);
}

describe("how far the world is drawn", () => {
  test("seenGround is how far the camera sees at the widest screen, without end once the horizon is in the frame", () => {
    for (const zoom of [3, 10, 21]) {
      for (const deg of [85, 70, 55, 45, 40]) {
        const o = outlook(deg * DEG, zoom);
        assert.ok(Math.abs(farthestSeen(o) - seenGround(o)) < 0.05, `${deg}° at ${zoom}: ${farthestSeen(o)}, ${seenGround(o)}`);
      }
      for (const deg of [16, 0, -40]) assert.equal(seenGround(outlook(deg * DEG, zoom)), Infinity);
    }
  });

  test("the server sends every chunk a chunk built ahead looks at, with room to walk before it's needed", () => {
    const furthestNeighbour = SHOWN_MOST_TILES + AHEAD_TILES + CHUNK_TILES * Math.SQRT2;
    assert.ok(CHUNK_SEND_TILES - furthestNeighbour >= CHUNK_TILES / 2);
    assert.ok(CHUNK_DROP_TILES > CHUNK_SEND_TILES);
  });
});

describe("levelAt", () => {
  test("near chunks get the full drawing, the rest out to what's seen the cheap one, past it none", () => {
    assert.equal(levelAt(NEAR_TILES, "none", SHOWN_MOST_TILES), "near");
    assert.equal(levelAt(NEAR_TILES + 0.1, "none", SHOWN_MOST_TILES), "far");
    assert.equal(levelAt(SHOWN_MOST_TILES, "none", SHOWN_MOST_TILES), "far");
    assert.equal(levelAt(SHOWN_MOST_TILES + 0.1, "none", SHOWN_MOST_TILES), "none");
  });

  test("near chunks are drawn however little is seen, so their shadows still fall", () => {
    assert.equal(levelAt(NEAR_TILES, "none", NEAR_TILES / 2), "near");
    assert.equal(levelAt(NEAR_TILES + 0.1, "none", NEAR_TILES / 2), "none");
  });

  test("what's drawn stays drawn a little past each edge, so stepping about one doesn't flip it", () => {
    const by = HIDE_MARGIN_TILES / 2;
    assert.equal(levelAt(NEAR_TILES + by, "near", SHOWN_MOST_TILES), "near");
    assert.equal(levelAt(NEAR_TILES + HIDE_MARGIN_TILES + by, "near", SHOWN_MOST_TILES), "far");
    assert.equal(levelAt(SHOWN_MOST_TILES + by, "far", SHOWN_MOST_TILES), "far");
    assert.equal(levelAt(SHOWN_MOST_TILES + HIDE_MARGIN_TILES + by, "far", SHOWN_MOST_TILES), "none");
  });
});

describe("buildRank", () => {
  const chunkAt = (x: number, z: number) => ({ x, z, w: CHUNK_TILES, h: CHUNK_TILES });
  const north = { x: 0, z: 1 };

  test("of two chunks as near, the one ahead builds first", () => {
    const ahead = chunkAt(-8, 40), behind = chunkAt(-8, -40 - CHUNK_TILES);
    assert.ok(buildRank(ahead, { x: 0, z: 0 }, north) < buildRank(behind, { x: 0, z: 0 }, north));
  });

  test("standing still with no way ahead, the nearer builds first", () => {
    const near = chunkAt(-8, 20), far = chunkAt(-8, -40 - CHUNK_TILES);
    assert.ok(buildRank(near, { x: 0, z: 0 }, { x: 0, z: 0 }) < buildRank(far, { x: 0, z: 0 }, { x: 0, z: 0 }));
  });

  test("a chunk right by you still beats a far one ahead", () => {
    const by = chunkAt(-8, -CHUNK_TILES - 1), farAhead = chunkAt(-8, SHOWN_MOST_TILES);
    assert.ok(buildRank(by, { x: 0, z: 0 }, north) < buildRank(farAhead, { x: 0, z: 0 }, north));
  });
});

describe("buildPlan", () => {
  test("in play, a missing chunk right by you is built at once, so no ground is ever seen missing", () => {
    assert.deepEqual(buildPlan(false), { atOnceTiles: MUST_BUILD_TILES, budgetMs: BUILD_BUDGET_MS });
  });

  test("under the title, nothing is built at once: a bigger slice a frame, with time left for the title's scene", () => {
    const covered = buildPlan(true);
    assert.equal(covered.atOnceTiles, -Infinity);
    assert.ok(covered.budgetMs > BUILD_BUDGET_MS && covered.budgetMs === COVERED_BUDGET_MS && covered.budgetMs < 16);
  });
});

describe("skyBlendAt", () => {
  const field = { id: "field", name: "Field", theme: "grass-field" as const, area: { x: -40, z: -20, w: 40, h: 40 } };
  const wood = { id: "wood", name: "Wood", theme: "mistwood" as const, area: { x: 0, z: -20, w: 40, h: 40 } };
  const map = { regions: [field, wood] };

  test("deep in a region, its sky alone", () => {
    assert.deepEqual(skyBlendAt(map, -20, 0), { near: field, next: wood, nextShare: 0 });
  });

  test("on the border, half each; walking over it the next sky comes in step by step", () => {
    assert.equal(skyBlendAt(map, -0.001, 0).nextShare.toFixed(2), "0.50");
    const shares = [-SKY_BLEND_TILES, -SKY_BLEND_TILES / 2, -0.001].map((x) => skyBlendAt(map, x, 0).nextShare);
    assert.deepEqual(shares.map((s) => s.toFixed(2)), ["0.00", "0.25", "0.50"]);
    assert.equal(skyBlendAt(map, SKY_BLEND_TILES / 2, 0).near, wood);
    assert.equal(skyBlendAt(map, SKY_BLEND_TILES / 2, 0).nextShare.toFixed(2), "0.25");
  });

  test("in the land between two regions, measured from where the nearest gives way", () => {
    const apart = { regions: [field, { ...wood, area: { ...wood.area, x: 20 } }] };
    assert.equal(skyBlendAt(apart, 10 - 0.001, 0).nextShare.toFixed(2), "0.50");
    assert.equal(skyBlendAt(apart, 10 - SKY_BLEND_TILES, 0).nextShare, 0);
  });
});
