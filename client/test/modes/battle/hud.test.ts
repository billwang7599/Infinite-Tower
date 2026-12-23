import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  applyStatus, Enemy, Health, Stamina, World, type EnemyData, type HealthData, type StatusOn,
} from "@infinite-tower/shared";
import { foeBarShown, foeWorn, shownFoe, statusIcons } from "../../../src/modes/battle/hud.js";
import { followStun, noStun } from "../../../src/modes/battle/stun.js";

describe("statusIcons", () => {
  test("buffs before debuffs, each in the order they went on", () => {
    const on: StatusOn[] = [];
    applyStatus(on, "burning", 4, 1);
    applyStatus(on, "empowered", 8);
    applyStatus(on, "cursed", 6);
    applyStatus(on, "hasted", 5);
    assert.deepEqual(statusIcons(on, []).map((i) => i.status), ["empowered", "hasted", "burning", "cursed"]);
  });

  test("the share of its time left, whole seconds left (rounded up) and its stacks", () => {
    const on: StatusOn[] = [];
    applyStatus(on, "frenzy", 10);
    applyStatus(on, "frenzy", 10);
    on[0]!.left = 2.6;
    const [icon] = statusIcons(on, []);
    assert.deepEqual(icon, { status: "frenzy", harmful: false, stacks: 2, secondsLeft: 3, shareLeft: 0.26 });
  });

  test("a permanent one has no timer", () => {
    const on: StatusOn[] = [];
    applyStatus(on, "warded", null);
    const [icon] = statusIcons(on, []);
    assert.equal(icon!.secondsLeft, null);
    assert.equal(icon!.shareLeft, 1);
  });

  test("a stun shows last, as long as it lasts, its time left draining in tenths of a second", () => {
    const on: StatusOn[] = [];
    applyStatus(on, "burning", 4, 1);
    const stun = noStun();
    followStun(stun, 0.8, 0);
    followStun(stun, 0.33, 0.47);
    assert.deepEqual(statusIcons(on, [], stun).map((i) => i.status), ["burning", "stunned"]);
    assert.deepEqual(statusIcons(on, [], stun)[1], {
      status: "stunned", harmful: true, stacks: 1, secondsLeft: 0.4, shareLeft: 0.41,
    });
    followStun(stun, 0, 0.33);
    assert.deepEqual(statusIcons(on, [], stun).map((i) => i.status), ["burning"]);
  });

  test("gives back the last list when nothing it shows has changed, so the HUD doesn't redraw", () => {
    const on: StatusOn[] = [];
    applyStatus(on, "empowered", 8);
    const first = statusIcons(on, []);
    on[0]!.left = 7.9999;
    assert.equal(statusIcons(on, first), first);
    on[0]!.left = 6;
    assert.notEqual(statusIcons(on, first), first);
  });
});

describe("shownFoe", () => {
  const world = new World();
  const foe = () => {
    const e = world.spawn();
    world.add(e, Enemy, {} as EnemyData);
    world.add(e, Health, {} as HealthData);
    return e;
  };
  const [a, b, c] = [foe(), foe(), foe()];

  test("the one you're locked onto, switching with the lock", () => {
    assert.equal(shownFoe(world, b, a), b);
    assert.equal(shownFoe(world, c, b), c);
  });

  test("with no lock, the one last shown stays, dead or not; with none shown yet, the first", () => {
    assert.equal(shownFoe(world, null, c), c);
    assert.equal(shownFoe(world, null, undefined), a);
  });
});

describe("foeBarShown", () => {
  const health = (hp: number) => ({ hp, max: 50, floor: 0 } as HealthData);

  test("while the fight goes on, while the foe stands", () => {
    assert.equal(foeBarShown("fighting", health(20)), true);
    assert.equal(foeBarShown("fighting", health(0)), false);
    assert.equal(foeBarShown("fighting", undefined), false);
  });

  test("gone once the fight is decided, lost (the foe still standing) or won", () => {
    assert.equal(foeBarShown("lost", health(20)), false);
    assert.equal(foeBarShown("won", health(20)), false);
    assert.equal(foeBarShown("won", health(0)), false);
  });
});

describe("foeWorn", () => {
  test("a foe's poise lost, or a rival player's stamina held by wear, as a share of its bar", () => {
    const world = new World(), foe = world.spawn(), rival = world.spawn();
    world.add(foe, Enemy, { def: { poise: 80 }, poise: 60 } as EnemyData);
    world.add(foe, Health, { hp: 10, max: 10 } as HealthData);
    world.add(rival, Stamina, { value: 50, max: 100, regenDelay: 0 });
    world.add(rival, Health, { hp: 10, max: 10, wear: 25 } as HealthData);
    assert.equal(foeWorn(world, foe), 0.25);
    assert.equal(foeWorn(world, rival), 0.25);
  });
});
