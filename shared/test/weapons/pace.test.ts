import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  CHAIN, DEFAULT_PACE, FIXED_DT, MAX_CHAIN_SHARE, PACE_NAMES, PACES, STRIKES, strengthDiscount, strengthTimeFactor, strikeCost,
  toSteps, wayStepsAfter, weaponTime, WEAPONS, windupTime, type ChainKind, type MeleeWeapon, type PaceName,
  type Strike,
} from "@infinite-tower/shared";

const KINDS: readonly ChainKind[] = ["opening", "reverse", "perpendicular", "other"];
const MELEE: readonly MeleeWeapon[] = [
  WEAPONS["wooden-sword"], WEAPONS.sword, WEAPONS.longsword, WEAPONS.greatsword, WEAPONS["kobold-greatsword"],
];
const STRENGTHS = [0, 8, 10, 12, 15, 20, 30];
/** A new player: every stat 10, one blade in both hands (×1.5). */
const NEW_GRIP = 15;
const ms = (steps: number) => Math.round(steps * FIXED_DT * 1000);

/** The formulas as they were before the pace switch: classic keeps them. */
const today = {
  windup: (w: MeleeWeapon, s: Strike, k: ChainKind) => w.strikes[s].windupTime * (s === "stab" ? 1 : CHAIN.windupShare[k]),
  steps(w: MeleeWeapon, s: Strike, windup: number, strength: number) {
    const { liveTime, recoverTime } = w.strikes[s], quick = strengthTimeFactor(w, strength);
    const finalWindup = Math.max(CHAIN.minWindupTime, windup * quick);
    const liveAt = toSteps(finalWindup), liveUntil = liveAt + toSteps(liveTime * quick);
    return { driveAt: toSteps(finalWindup * 0.6), liveAt, liveUntil, endAt: liveUntil + toSteps(recoverTime * quick) };
  },
  cost: (w: MeleeWeapon, s: Strike, strength: number) => w.strikes[s].cost * strengthDiscount(w, strength),
};

describe("sword pace: classic", () => {
  test("is exactly today's wind-ups, steps, recoveries and costs, for every weapon, strike, chain and strength", () => {
    for (const w of MELEE) for (const s of STRIKES) for (const k of KINDS) for (const strength of STRENGTHS) {
      const windup = windupTime(w, s, k, "classic");
      assert.equal(windup, today.windup(w, s, k));
      assert.deepEqual(wayStepsAfter(w, s, windup, strength, "classic"), today.steps(w, s, windup, strength));
      assert.equal(strikeCost(w, s, strength, "classic"), today.cost(w, s, strength));
      for (const time of ["whiffRecoverTime", "feintRecoverTime"] as const) {
        assert.equal(weaponTime(w, time, strength, "classic"), w[time] * strengthTimeFactor(w, strength));
      }
    }
  });

  test("is not the default: brisk is", () => {
    const w = WEAPONS.greatsword;
    assert.equal(DEFAULT_PACE, "brisk");
    assert.equal(windupTime(w, "heavy", "reverse"), windupTime(w, "heavy", "reverse", "brisk"));
    assert.deepEqual(wayStepsAfter(w, "light", 1, 15), wayStepsAfter(w, "light", 1, 15, "brisk"));
    assert.equal(strikeCost(w, "light", 15), strikeCost(w, "light", 15, "brisk"));
    assert.notEqual(windupTime(w, "heavy", "opening"), windupTime(w, "heavy", "opening", "classic"));
  });
});

// research/pace-and-3d-report.md §1.6, recomputed: opening wind-up / reverse-chain wind-up / recovery / whole
// cycle, in ms, and swings per full bar of 100, for a new two-handed player.
const TABLE: Record<PaceName, Record<string, [number, number, number, number, number]>> = {
  classic: {
    "sword light": [650, 467, 100, 883, 8.6], "sword heavy": [1067, 767, 250, 1467, 5.3],
    "greatsword light": [1200, 850, 183, 1600, 2.6], "greatsword heavy": [2033, 1450, 450, 2717, 1.7],
  },
  brisk: {
    "sword light": [517, 400, 100, 750, 9.5], "sword heavy": [850, 617, 250, 1250, 5.9],
    "greatsword light": [967, 683, 183, 1367, 2.9], "greatsword heavy": [1633, 1167, 450, 2317, 1.9],
  },
  "front-loaded": {
    "sword light": [467, 400, 150, 750, 9.5], "sword heavy": [750, 567, 383, 1283, 5.9],
    "greatsword light": [833, 633, 283, 1333, 2.9], "greatsword heavy": [1433, 1067, 683, 2350, 1.9],
  },
  snappy: {
    "sword light": [433, 400, 83, 650, 10.7], "sword heavy": [700, 550, 217, 1067, 6.7],
    "greatsword light": [783, 617, 167, 1167, 3.3], "greatsword heavy": [1333, 1050, 383, 1950, 2.1],
  },
};

describe("sword pace presets", () => {
  for (const pace of PACE_NAMES) {
    test(`${pace} gives the report's table`, () => {
      for (const [name, want] of Object.entries(TABLE[pace])) {
        const [id, strike] = name.split(" ") as ["sword" | "greatsword", Strike];
        const w = WEAPONS[id];
        const open = wayStepsAfter(w, strike, windupTime(w, strike, "opening", pace), NEW_GRIP, pace);
        const rev = wayStepsAfter(w, strike, windupTime(w, strike, "reverse", pace), NEW_GRIP, pace);
        const perBar = Math.round(100 / strikeCost(w, strike, NEW_GRIP, pace) * 10) / 10;
        assert.deepEqual(
          [ms(open.liveAt), ms(rev.liveAt), ms(open.endAt - open.liveUntil), ms(open.endAt), perBar], want, `${pace} ${name}`);
      }
    });
  }

  test("only multiplies: every preset is classic scaled by its factors, the live time untouched", () => {
    for (const pace of PACE_NAMES) for (const w of MELEE) for (const s of STRIKES) {
      const p = PACES[pace];
      assert.ok(Math.abs(windupTime(w, s, "opening", pace) - w.strikes[s].windupTime * p.windupFactor) < 1e-12);
      assert.ok(Math.abs(strikeCost(w, s, 10, pace) - strikeCost(w, s, 10, "classic") * p.costFactor) < 1e-12);
      assert.ok(Math.abs(weaponTime(w, "whiffRecoverTime", 10, pace) - weaponTime(w, "whiffRecoverTime", 10, "classic") * p.recoverFactor) < 1e-12);
      assert.ok(Math.abs(weaponTime(w, "feintRecoverTime", 10, pace) - weaponTime(w, "feintRecoverTime", 10, "classic") * p.recoverFactor) < 1e-12);
      const a = wayStepsAfter(w, s, 1, 10, "classic"), b = wayStepsAfter(w, s, 1, 10, pace);
      assert.equal(b.liveUntil - b.liveAt, a.liveUntil - a.liveAt, "live time");
    }
  });

  test("chain shares are scaled but never past the cap; an opening and a stab take no share", () => {
    for (const pace of PACE_NAMES) for (const k of KINDS) {
      const share = windupTime(WEAPONS.sword, "light", k, pace) / windupTime(WEAPONS.sword, "light", "opening", pace);
      assert.ok(share <= MAX_CHAIN_SHARE + 1e-12, `${pace} ${k} ${share}`);
      if (k === "opening") assert.equal(share, 1);
      assert.equal(windupTime(WEAPONS.sword, "stab", k, pace), windupTime(WEAPONS.sword, "stab", "opening", pace));
    }
  });

  test("the wind-up floor holds last in every preset, at every strength", () => {
    for (const pace of PACE_NAMES) for (const w of MELEE) for (const s of STRIKES) for (const k of KINDS) {
      for (const strength of STRENGTHS) {
        const steps = wayStepsAfter(w, s, windupTime(w, s, k, pace), strength, pace);
        assert.ok(steps.liveAt >= toSteps(CHAIN.minWindupTime), `${pace} ${w.class} ${s} ${k} ${strength}`);
      }
    }
  });

  test("only the two presets that need it hold enemy openers to 500 ms", () => {
    assert.equal(PACES.classic.enemyOpenerMinTime, null);
    assert.equal(PACES.brisk.enemyOpenerMinTime, null);
    assert.equal(PACES["front-loaded"].enemyOpenerMinTime, 0.5);
    assert.equal(PACES.snappy.enemyOpenerMinTime, 0.5);
  });
});
