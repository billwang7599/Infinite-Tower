import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { Enemy, FIXED_DT, Health, HYBRID, Player, type EnemyDef, type PlayerInputData } from "@infinite-tower/shared";
import { burstSpeedAt, enemyBurst, Fight, initPhysics } from "@infinite-tower/shared/fight";
import { ARENA, BOAR, bodyOf, enemy, flatDist, FULL_HP, IDLE, input, LURKER, player, WOLF } from "../fixtures.js";

before(() => initPhysics());

/** Its body only: nothing it does gets in the way of what's measured. */
const LURKER_BODY: EnemyDef = { ...LURKER, walkSpeed: 0, attacks: {} };

function fightWith(def: EnemyDef, at: { x: number; z: number }, foeAt: { x: number; z: number }, yaw = Math.PI) {
  const fight = new Fight({
    arena: ARENA, players: [player({ ...at, y: 0.05 })], enemies: [enemy(def, { ...foeAt, y: 0.05 }, yaw)],
  });
  fight.step([IDLE]);
  return fight;
}

const me = (f: Fight) => f.players[0]!, foe = (f: Fight) => f.enemies[0]!;
const hpOf = (f: Fight, e: number) => f.world.require(e, Health).hp;

/** The aim at the foe, as a lock-on gives it. */
function aimAt(f: Fight): Pick<PlayerInputData, "aimX" | "aimZ"> {
  const a = bodyOf(f, me(f)).pos, b = bodyOf(f, foe(f)).pos, d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { aimX: (b.x - a.x) / d, aimZ: (b.z - a.z) / d };
}

const DODGE_AT_M = Number(process.env.DODGE_AT_M ?? 3.5);

describe("bursting at beasts", () => {
  for (const lineZ of [-1.1, -0.6]) {
    test(`a slide past a wide body (the bog lurker's), ${-lineZ} m off its centre line, brakes at its side and the cut lands`,
      () => {
        // Without braking alongside, the slide carries the cut metres past it.
        const fight = fightWith(LURKER_BODY, { x: -3, z: lineZ }, { x: 0, z: 0 });
        fight.step([input({ ...aimAt(fight), moveX: 1, dodge: true })]);
        for (let i = 0; i < 70; i++) {
          fight.step([input({ ...aimAt(fight), moveX: 1, attack: i >= 1 ? "light" : null })]);
        }
        const p = bodyOf(fight, me(fight)).pos;
        assert.ok(hpOf(fight, foe(fight)) < LURKER_BODY.maxHp, "the cut lands");
        assert.ok(p.x > -0.3, `got to its side: x ${p.x.toFixed(2)}`);
        assert.ok(flatDist(p, { x: 0, y: 0, z: 0 }) >= 0.35 + 0.9 - 0.02, "never inside it");
      });
  }

  test("dodging a boar's rush and going straight into a dash strike hits its flank", () => {
    const fight = fightWith(BOAR, { x: 0, z: -7 }, { x: 0, z: 7 });
    let dodged = false, struck = false;
    for (let i = 0; i < 400 && !struck; i++) {
      const boar = fight.world.require(foe(fight), Enemy);
      const near = flatDist(bodyOf(fight, me(fight)).pos, bodyOf(fight, foe(fight)).pos);
      if (!dodged && boar.state === "charge" && near < DODGE_AT_M) {
        fight.step([input({ ...aimAt(fight), moveX: 1, dodge: true })]);
        dodged = true;
        for (let k = 0; k < 60; k++) fight.step([input({ ...aimAt(fight), moveX: 1, attack: k >= 2 ? "light" : null })]);
        struck = true;
      } else fight.step([input(aimAt(fight))]);
    }
    assert.ok(dodged, "the boar rushed");
    assert.equal(hpOf(fight, me(fight)), FULL_HP, "the dodge beat the rush");
    assert.ok(hpOf(fight, foe(fight)) < BOAR.maxHp, "the dash strike landed on the boar");
  });

  test("a running strike at a wolf circling off lands", () => {
    const fight = fightWith({ ...WOLF, walkSpeed: 0, attacks: {} }, { x: 0, z: -6 }, { x: 0, z: 2 });
    for (let i = 0; i < 35; i++) fight.step([input({ ...aimAt(fight), moveZ: 1, dodge: true })]);
    assert.equal(fight.world.require(me(fight), Player).action, "run");
    for (let i = 0; i < 70; i++) fight.step([input({ ...aimAt(fight), moveZ: 1, attack: i === 0 ? "heavy" : null })]);
    assert.ok(hpOf(fight, foe(fight)) < WOLF.maxHp);
  });

  test("a beast with no weapon can burst: a dash or run's speed at its agility, easing into a lunge", () => {
    const fight = fightWith(BOAR, { x: 0, z: -6 }, { x: 0, z: 3 });
    const run = enemyBurst(fight.world, foe(fight), "run", { x: 0, z: -1 });
    const dash = enemyBurst(fight.world, foe(fight), "dash", { x: 0, z: -1 });
    assert.equal(run.kind, "run");
    assert.ok(run.speed > HYBRID.swinging.lungeSpeed && dash.speed > HYBRID.swinging.lungeSpeed);
    assert.equal(burstSpeedAt(run, 0), run.speed);
    assert.equal(burstSpeedAt(run, 1), HYBRID.swinging.lungeSpeed);
    assert.ok(burstSpeedAt(dash, 0.5) < dash.speed);
    assert.ok(FIXED_DT > 0);
  });
});
