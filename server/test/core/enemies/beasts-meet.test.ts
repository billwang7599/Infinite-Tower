import assert from "node:assert/strict";
import { test } from "node:test";
import { ENEMIES } from "../../../src/core/enemies/index.js";

test("a cut meets the beasts' bites, lunges and swipes, never their rushes, slams or danger moves", () => {
  const boar = ENEMIES["wild-boar"].def.attacks, wolf = ENEMIES["grey-wolf"].def.attacks;
  const lurker = ENEMIES["bog-lurker"].def.attacks;
  assert.equal(boar.lunge?.meet, "front");
  assert.equal(boar.charge?.meet, undefined);
  assert.equal(wolf.pounce?.meet, "front");
  assert.ok(lurker.slam?.sweep.meet && lurker.slam.sweep.meet !== "front", "its sweep comes from one side");
  assert.equal(lurker.slam?.meet, undefined);
});
