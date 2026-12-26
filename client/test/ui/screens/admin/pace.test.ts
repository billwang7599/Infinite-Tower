import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  appliedStrength, coreStats, emptyBag, emptyEquipment, FIXED_DT, newCore, packFor, wayStepsAfter, WEAPONS, windupTime,
  type Carried, type Cheat, type DayChange,
} from "@infinite-tower/shared";
import { combatNumbers } from "../../../../src/ui/hud/character/combatNumbers.js";
import type { AdminOutlet, CheatStorage } from "../../../../src/ui/screens/admin/admin.js";
import { applySavedPace, choosePace, chosenPace, PACE_KEY } from "../../../../src/ui/screens/admin/pace.js";
import { UiState } from "../../../../src/ui/state.js";

class MemoryStorage implements CheatStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null { return this.items.get(key) ?? null; }
  setItem(key: string, value: string): void { this.items.set(key, value); }
}

function outlet(storage = new MemoryStorage()) {
  const sent: Cheat[] = [];
  const to: AdminOutlet = {
    storage, admin: new UiState().admin, send: (cheat) => sent.push(cheat), setDayClock: (_: DayChange) => {},
  };
  return { to, sent, storage };
}

describe("the dev sword pace in the browser", () => {
  test("is brisk, the game's pace, with nothing saved and nothing in the address, or anything unknown in either", () => {
    assert.equal(chosenPace(new MemoryStorage(), ""), "brisk");
    const storage = new MemoryStorage();
    storage.setItem(PACE_KEY, "warp");
    assert.equal(chosenPace(storage, "?pace=warp"), "brisk");
  });

  test("is remembered, and ?pace= in the address wins and is remembered too", () => {
    const { to, sent, storage } = outlet();
    choosePace(to, "snappy");
    assert.deepEqual(sent, [{ kind: "pace", pace: "snappy" }]);
    assert.equal(chosenPace(storage, ""), "snappy");
    assert.equal(chosenPace(storage, "?debug&pace=brisk"), "brisk");
    assert.equal(chosenPace(storage, ""), "brisk");
  });

  test("is sent to the server on joining, as cheats are", () => {
    const { to, sent } = outlet();
    applySavedPace(to, "?pace=front-loaded");
    assert.deepEqual(sent, [{ kind: "pace", pace: "front-loaded" }]);
  });

  test("the panel shows the server's answer, brisk until it comes", () => {
    const admin = new UiState().admin;
    assert.equal(admin.get().pace, "brisk");
  });
});

describe("the character panel's numbers", () => {
  const gear: Carried = {
    bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: { ...emptyEquipment(), rightHand: "greatsword" },
  };
  const core = newCore(), strength = appliedStrength(gear.equipment, coreStats(core).strength);

  test("are brisk's without a pace, and the fight's at one", () => {
    assert.deepEqual(combatNumbers(gear, core, {}), combatNumbers(gear, core, {}, "brisk"));
    const now = combatNumbers(gear, core, {}, "classic").held[0]!.strikes!.heavy;
    const snappy = combatNumbers(gear, core, {}, "snappy").held[0]!.strikes!.heavy;
    const steps = wayStepsAfter(WEAPONS.greatsword, "heavy", windupTime(WEAPONS.greatsword, "heavy", "opening", "snappy"),
      strength, "snappy");
    assert.equal(snappy.windupTime, steps.liveAt * FIXED_DT);
    assert.ok(Math.abs(snappy.stamina - now.stamina * 0.8) < 1e-9);
    assert.ok(snappy.windupTime < now.windupTime);
  });
});
