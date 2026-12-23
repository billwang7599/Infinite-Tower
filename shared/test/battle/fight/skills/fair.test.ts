import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  FIXED_DT, Health, Player, releaseTime, SKILL, SKILL_EFFECTS, skillCost, SkillObject, Skilled, Stamina, STATUS_DEFS,
  SWING_DIRS, type EnemyDef, type Modifier, type PlayerInputData, type Skill, type SkillElement, type Strike,
} from "@infinite-tower/shared";
import { Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, enemy, input, player, segment, skill, STATUE } from "../fixtures.js";

await initPhysics();

// Damage per stamina and per second at equal stats (the fixtures' average player), on a target that never fights
// back, casting and swinging time included. Melee is the yardstick: powers come close but never past it.
const WIDE = { ...ARENA, radius: 20 };
const BIG = 1e6;
const at = (z: number) => ({ x: 0, y: 0.05, z });
const SWORD_GAP_M = 1.4, CAST_GAP_M = 6, NOVA_GAP_M = 2;

interface Rate { damage: number; stamina: number; time: number; perStamina: number; perSec: number }

function measure(
  gapM: number, next: (fight: Fight, step: number) => PlayerInputData | null, foes = 1, page: Skill | null = null,
): Rate {
  const def: EnemyDef = { ...STATUE, maxHp: BIG };
  const fight = new Fight({
    arena: WIDE, players: [player(at(0), { book: [page, null, null, null] })],
    enemies: Array.from({ length: foes }, (_, i) => enemy(def, { x: (i - (foes - 1) / 2) * 1.2, y: 0.05, z: gapM })),
  });
  const stamina = fight.world.require(fight.players[0]!, Stamina);
  let spent = 0, steps = 0;
  for (; steps < 60 * 30; steps++) {
    const press = next(fight, steps);
    if (!press) break;
    // Never short: even a stack past any bar today is measured (only stamina limits a skill).
    stamina.max = stamina.value = 1e5;
    fight.step([press]);
    spent += 1e5 - stamina.value;
  }
  const damage = fight.enemies.reduce((sum, e) => sum + BIG - fight.world.require(e, Health).hp, 0);
  const time = steps * FIXED_DT;
  return { damage, stamina: spent, time, perStamina: damage / spent, perSec: damage / time };
}

/** Presses `strikes` in turn, each as soon as the last has recovered, each from the next way; then waits it out. */
function swings(strikes: readonly Strike[]): Rate {
  let pressed = 0, idleSince = 0;
  return measure(SWORD_GAP_M, (fight, step) => {
    const busy = fight.world.require(fight.players[0]!, Player).action !== "none";
    if (busy) idleSince = step + 1;
    if (pressed === strikes.length) return busy ? input({}) : null;
    if (busy || step < idleSince) return input({});
    return input({ attack: strikes[pressed]!, way: SWING_DIRS[pressed++ % SWING_DIRS.length]! });
  });
}

/** Casts `cast` `times` times, each as soon as the last (and everything it left flying) is done. */
function casts(cast: Skill, times = 4, gapM = CAST_GAP_M, foes = 1, holdTime = 0): Rate {
  let done = 0, startedAt = -1;
  return measure(gapM, (fight, step) => {
    const skilled = fight.world.require(fight.players[0]!, Skilled);
    const live = [...fight.world.query(SkillObject)].some(([, o]) => o.kind !== "cloud" && o.kind !== "imbue");
    if (skilled.casting || skilled.beaming || live) {
      return input({ castHeld: (step - startedAt) * FIXED_DT < releaseTime(cast) + holdTime });
    }
    if (done === times) return null;
    done++;
    startedAt = step;
    return input({ cast, castHeld: holdTime > 0 });
  }, foes, cast);
}

const one = (form: Skill["segments"][0]["form"], elements: SkillElement[], modifiers: Modifier[] = []) =>
  skill(segment(form, elements, modifiers));
const amplified = (n: number, form: "bolt" | "nova" = "bolt") => one(form, ["earth"], Array(n).fill("amplify"));

const light = swings(["light"]), heavy = swings(["heavy"]);
const lights = swings(["light", "light", "light", "light"]);
const combo = swings(["light", "light", "heavy", "light", "light", "heavy"]);
const best = { perStamina: Math.max(light.perStamina, heavy.perStamina, combo.perStamina),
  perSec: Math.max(light.perSec, heavy.perSec, combo.perSec, lights.perSec) };

const SENSIBLE: [string, Skill, Rate][] = ([
  ["Bolt", one("bolt", [])],
  ...(["fire", "water", "earth", "air", "lightning", "light", "darkness"] as const)
    .map((element) => [`${element} Bolt`, one("bolt", [element])] as [string, Skill]),
  ["earth Bolt, Swift", one("bolt", ["earth"], ["swift"])],
  ["earth Bolt, Split", one("bolt", ["earth"], ["split"])],
  ["earth Bolt, Split ×2", one("bolt", ["earth"], ["split", "split"])],
  ["earth Bolt, Follow", one("bolt", ["earth"], ["follow"])],
  ["earth + lightning Bolt", one("bolt", ["earth", "lightning"])],
  ["fire + earth + lightning + darkness Bolt", one("bolt", ["fire", "earth", "lightning", "darkness"])],
  ...[1, 2, 3, 4, 5].map((n) => [`earth Bolt, Amplify ×${n}`, amplified(n)] as [string, Skill]),
  ["earth Beam", one("beam", ["earth"])],
  ["earth Beam, Extend", one("beam", ["earth"], ["extend"])],
  ["earth Beam, Swift ×2", one("beam", ["earth"], ["swift", "swift"])],
  ["Bolt then earth Nova", skill(segment("bolt", []), segment("nova", ["earth"]))],
] as [string, Skill][]).map(([name, s]) => [name, s, casts(s)]);
const NOVAS: [string, Skill, Rate][] = ([
  ["earth Nova", one("nova", ["earth"])],
  ["earth Nova, Amplify ×3", amplified(3, "nova")],
  ["fire Nova, Extend (a cloud)", one("nova", ["fire"], ["extend"])],
] as [string, Skill][]).map(([name, s]) => [name, s, casts(s, 2, NOVA_GAP_M)]);
const heldBeam = casts(one("beam", ["earth"]), 1, CAST_GAP_M, 1, 4);

const row = (name: string, r: Rate) =>
  `${name.padEnd(42)} ${r.damage.toFixed(0).padStart(5)} dmg ${r.stamina.toFixed(0).padStart(5)} st ${r.time.toFixed(1).padStart(5)} s ${r.perStamina.toFixed(2).padStart(6)} /st ${r.perSec.toFixed(1).padStart(6)} /s`;
console.log(["melee: light, heavy, four lights, a full combo", row("light", light), row("heavy", heavy),
  row("four lights", lights), row("combo", combo), "powers:",
  ...[...SENSIBLE, ...NOVAS].map(([name, , r]) => row(name, r)), row("earth Beam held 4 s", heldBeam)].join("\n"));

describe("powers next to melee, at equal stats", () => {
  // Slack for a step's rounding in the measured times.
  const SLACK = 1.02;

  test("no sensible power beats a heavy's damage per stamina, or a full combo's per second", () => {
    for (const [name, , r] of [...SENSIBLE, ...NOVAS, ["held Beam", null, heldBeam] as const]) {
      assert.ok(r.damage > 0, `${name} hits`);
      assert.ok(r.perStamina <= heavy.perStamina * SLACK, `${name}: ${r.perStamina} per stamina`);
      assert.ok(r.perSec <= best.perSec * SLACK, `${name}: ${r.perSec} a second`);
    }
  });

  test("from range a power pays: at most a heavy's damage a second", () => {
    for (const [name, , r] of [...SENSIBLE, ["held Beam", null, heldBeam] as const]) {
      assert.ok(r.perSec <= heavy.perSec * SLACK, `${name}: ${r.perSec} a second vs a heavy's ${heavy.perSec}`);
    }
  });

  test("a plain cast is still a fair way to fight: over half a heavy's rate, both ways", () => {
    for (const name of ["earth Bolt", "lightning Bolt", "darkness Bolt"]) {
      const r = SENSIBLE.find(([n]) => n === name)![2];
      assert.ok(r.perStamina >= heavy.perStamina * 0.5, `${name}: ${r.perStamina}`);
      assert.ok(r.perSec >= heavy.perSec * 0.5, `${name}: ${r.perSec}`);
    }
  });

  test("a plain cast winds up no quicker than a heavy lands", () => {
    const heavyLandsAt = swingsUntilHit("heavy");
    assert.ok(releaseTime(one("bolt", ["earth"])) >= heavyLandsAt - 0.1, `${heavyLandsAt}`);
  });

  test("each Amplify stacks worse than the last, per stamina and per second", () => {
    const rates = [0, 1, 2, 3, 4, 5].map((n) => (n === 0 ? SENSIBLE.find(([name]) => name === "earth Bolt")![2]
      : SENSIBLE.find(([name]) => name === `earth Bolt, Amplify ×${n}`)![2]));
    for (let n = 2; n < rates.length; n++) {
      assert.ok(rates[n]!.perStamina < rates[n - 1]!.perStamina, `×${n} per stamina`);
      assert.ok(rates[n]!.perSec < rates[n - 1]!.perSec, `×${n} a second`);
    }
  });

  test("each repeated Amplify costs at least 1.6× what the one before added", () => {
    const extra = (n: number) => skillCost(amplified(n)) - skillCost(amplified(n - 1));
    for (let n = 2; n <= 6; n++) assert.ok(extra(n) >= extra(n - 1) * 1.6, `the ${n}th`);
  });
});

function swingsUntilHit(strike: Strike): number {
  const fight = new Fight({ arena: WIDE, players: [player(at(0))], enemies: [enemy({ ...STATUE, maxHp: BIG }, at(SWORD_GAP_M))] });
  for (let s = 0; s < 120; s++) {
    fight.step([input(s === 0 ? { attack: strike } : {})]);
    if (fight.events.some((e) => e.type === "hit")) return (s + 1) * FIXED_DT;
  }
  return Infinity;
}

describe("the powers that don't just hit are still worth casting", () => {
  test("Imbue: an imbued string of lights does more per stamina than the lights alone, and no more a second than a combo", () => {
    const imbue = one("imbue", ["earth"]);
    let cast = false, pressed = 0, idleSince = 0;
    const imbued = measure(SWORD_GAP_M, (fight, step) => {
      const player = fight.world.require(fight.players[0]!, Player), skilled = fight.world.require(fight.players[0]!, Skilled);
      if (!cast) { cast = true; return input({ cast: imbue }); }
      const busy = player.action !== "none" || skilled.casting !== null;
      if (busy) idleSince = step + 1;
      if (pressed === 4) return busy ? input({}) : null;
      if (busy || step < idleSince) return input({});
      return input({ attack: "light", way: SWING_DIRS[pressed++ % SWING_DIRS.length]! });
    }, 1, imbue);
    console.log(row("earth Imbue, then four lights", imbued));
    assert.ok(imbued.perStamina > lights.perStamina, `${imbued.perStamina} vs ${lights.perStamina}`);
    assert.ok(imbued.perSec <= best.perSec * SLACK_WIDE, `${imbued.perSec} vs ${best.perSec}`);
  });

  test("a Nova on three foes pays more per stamina than a heavy on one", () => {
    const three = casts(one("nova", ["earth"]), 2, NOVA_GAP_M, 3);
    console.log(row("earth Nova on three", three));
    assert.ok(three.perStamina > heavy.perStamina, `${three.perStamina}`);
  });

  test("a water Self heals at least half what a heavy's stamina would deal", () => {
    const water = one("self", ["water"]);
    const healed = SKILL_EFFECTS.self.water.heal * SKILL_EFFECTS.damage;
    assert.ok(healed / skillCost(water) >= heavy.perStamina * 0.5, `${healed / skillCost(water)}`);
  });

  test("a Light shield takes at least a heavy's damage per stamina", () => {
    const shield = SKILL_EFFECTS.self.light.shield * SKILL_EFFECTS.damage;
    assert.ok(shield / skillCost(one("self", ["light"])) >= heavy.perStamina, `${shield}`);
  });

  test("Empowered pays for itself in a few seconds of swinging", () => {
    const fire = one("self", ["fire"]);
    const gain = (STATUS_DEFS.empowered.mods.damageDealtFactor - 1) * combo.perSec * SKILL_EFFECTS.self.fire.time;
    assert.ok(gain >= skillCost(fire) * combo.perStamina, `${gain} vs ${skillCost(fire) * combo.perStamina}`);
  });
});

const SLACK_WIDE = 1.1;
void SKILL;
