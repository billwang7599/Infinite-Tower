import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { faceToward, headingToward, type Heading } from "@infinite-tower/shared";
import {
  CAMERA_DISTANCE, CAMERA_PITCH, facingOnScreen, headingFromSide, mapMove, mirrorFor, padUnder, tiltOverworld, unwrapTurns,
} from "../../../src/modes/overworld/facing.js";
import { fovFor } from "../../../src/modes/overworld/lens.js";
import { PITCH } from "../../../src/modes/orbit.js";

const DEG = Math.PI / 180;

describe("headingFromSide: the server's side (1 east, -1 west) for actors seen only from the side", () => {
  test("maps both ways", () => {
    assert.equal(headingFromSide(1), "east");
    assert.equal(headingFromSide(-1), "west");
  });
});

describe("mapMove: the walk keys, relative to the camera, as a move on the map", () => {
  test("facing north (no turns) the keys move along the map's axes", () => {
    assert.deepEqual(mapMove({ x: 0, z: 1 }, 0), { x: 0, z: 1 });
    assert.deepEqual(mapMove({ x: 1, z: 0 }, 0), { x: 1, z: 0 });
  });

  test("forward is always away from the camera: north, east, south, west as it turns right", () => {
    const forward = [0, 1, 2, 3].map((turns) => mapMove({ x: 0, z: 1 }, turns));
    assert.deepEqual(forward, [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }]);
  });

  test("right is a quarter turn clockwise from forward", () => {
    const right = [0, 1, 2, 3].map((turns) => mapMove({ x: 1, z: 0 }, turns));
    assert.deepEqual(right, [{ x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }, { x: 0, z: 1 }]);
  });

  test("a diagonal stays the same length, so the server walks it at the same speed", () => {
    for (const turns of [0, 1, 2, 3]) {
      const m = mapMove({ x: -1, z: 1 }, turns);
      assert.equal(Math.hypot(m.x, m.z), Math.SQRT2);
    }
  });

  test("turned part of the way (the arrows turn it smoothly), forward is still away from the camera", () => {
    const m = mapMove({ x: 0, z: 1 }, 0.5);
    assert.ok(Math.abs(m.x - Math.SQRT1_2) < 1e-12 && Math.abs(m.z - Math.SQRT1_2) < 1e-12, JSON.stringify(m));
    const r = mapMove({ x: 1, z: 0 }, 3.5);
    assert.ok(Math.abs(r.x - Math.SQRT1_2) < 1e-12 && Math.abs(r.z - Math.SQRT1_2) < 1e-12, JSON.stringify(r));
  });

  test("standing still is no move (no -0 on the wire)", () => {
    for (const turns of [0, 1, 2, 3]) assert.deepEqual(mapMove({ x: 0, z: 0 }, turns), { x: 0, z: 0 });
  });
});

describe("facingOnScreen: which picture a heading shows, with the camera turned", () => {
  test("facing north, north is up the screen and east is right", () => {
    const shown = (["north", "east", "south", "west"] as Heading[]).map((h) => facingOnScreen(h, 0));
    assert.deepEqual(shown, ["up", "right", "down", "left"]);
  });

  test("turned right once (looking east), east is up and north is left", () => {
    assert.equal(facingOnScreen("east", 1), "up");
    assert.equal(facingOnScreen("north", 1), "left");
    assert.equal(facingOnScreen("south", 1), "right");
    assert.equal(facingOnScreen("west", 1), "down");
  });

  test("walking forward always shows the back, whichever way the camera looks", () => {
    for (const turns of [0, 1, 2, 3]) {
      const m = mapMove({ x: 0, z: 1 }, turns);
      assert.equal(facingOnScreen(faceToward("south", m.x, m.z), turns), "up", `turns ${turns}`);
    }
  });

  test("part way round, the pictures go by the nearest quarter turn", () => {
    assert.equal(facingOnScreen("east", 0.4), "right");
    assert.equal(facingOnScreen("east", 0.6), "up");
    assert.equal(facingOnScreen("north", 3.7), "up");
  });

  test("turned around, a walker heading east is mirrored as it faces left", () => {
    assert.equal(mirrorFor(facingOnScreen("east", 2)), -1);
    assert.equal(mirrorFor(facingOnScreen("east", 0)), 1);
  });
});

describe("unwrapTurns: the camera's turns for the compass", () => {
  test("keeps counting past a full turn, so the strip slides the short way", () => {
    assert.equal(unwrapTurns(3, 0), 4);
    assert.equal(unwrapTurns(0, 3), -1);
    assert.equal(unwrapTurns(-1, 2), -2);
    assert.equal(unwrapTurns(5, 1), 5);
    assert.equal(unwrapTurns(5, 2), 6);
    assert.equal(unwrapTurns(3.9, 0.1), 4.1);
  });
});

describe("waking on a pad", () => {
  const pads = [{ x: 3, z: 4, view: 2 }, { x: -8, z: 0, view: 1.5 }];

  test("only on its very middle, where you wake: walking over one never turns the view", () => {
    assert.equal(padUnder(pads, { x: -8, z: 0 }), pads[1]);
    assert.equal(padUnder(pads, { x: 3.1, z: 4 }), null);
    assert.equal(padUnder([], { x: 3, z: 4 }), null);
  });

  test("facing out, you're seen from behind, whichever way the pad looks", () => {
    for (let turns = 0; turns < 4; turns += 0.05) assert.equal(facingOnScreen(headingToward(turns), turns), "up");
  });
});

describe("the overworld camera's tilt and zoom", () => {
  test("a tilt adds up, from nearly straight down to far up at the sky, and stops there", () => {
    assert.equal(tiltOverworld(CAMERA_PITCH.startRad, 0.1), CAMERA_PITCH.startRad + 0.1);
    assert.equal(tiltOverworld(CAMERA_PITCH.startRad, 10), CAMERA_PITCH.maxRad);
    assert.equal(tiltOverworld(CAMERA_PITCH.startRad, -10), CAMERA_PITCH.minRad);
    assert.ok(CAMERA_PITCH.maxRad >= 80 * DEG && CAMERA_PITCH.maxRad < 90 * DEG);
    assert.ok(CAMERA_PITCH.minRad <= -60 * DEG && CAMERA_PITCH.minRad > -90 * DEG);
  });

  test("the arena keeps its own caps: 35° under and 80° over", () => {
    assert.equal(PITCH.belowRad, 35 * DEG);
    assert.equal(PITCH.aboveRad, 80 * DEG);
  });

  test("it starts low, with the horizon in the frame, between its nearest and furthest", () => {
    assert.ok(CAMERA_PITCH.startRad > 0 && CAMERA_PITCH.startRad < fovFor(CAMERA_PITCH.startRad) / 2);
    assert.ok(CAMERA_DISTANCE.minTiles < CAMERA_DISTANCE.startTiles && CAMERA_DISTANCE.startTiles < CAMERA_DISTANCE.maxTiles);
  });
});
