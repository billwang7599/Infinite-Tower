/**
 * A scripted fight against the Quarry Warden (dev only, never shipped): a player who reads its tells (dodges the stomp
 * on its beat, steps in under the sweep, sidesteps the hammer, then hits its fist) against one who only swings.
 * `npx tsx scripts/giant-sim.ts [seconds]` from server/.
 */
import { BASE_STATS, blankSkillbook, Body, emptyBag, emptyEquipment, Enemy, FIXED_DT, Giant, giantMove, Health, maxHpOf,
  newCore, packFor, Player, staminaMaxOf, type PlayerInputData } from "@infinite-tower/shared";
import { Fight, initPhysics, type PlayerSetup } from "@infinite-tower/shared/fight";
import { ARENA_RADIUS_M } from "../src/core/world/fightPlace.js";
import { QUARRY_WARDEN } from "../src/core/enemies/quarry-warden.js";

await initPhysics();
const seconds = Number(process.argv[2] ?? 300);
const IDLE: PlayerInputData = {
  moveX: 0, moveZ: 0, aimX: 0, aimZ: 1, aimAt: { x: 0, y: 0, z: 0 }, jump: false, attack: null, attackHeld: false,
  heavyHeld: false, dodge: false, way: null, block: false, switchHand: false, cast: null, castHeld: false, chant: false,
  chantWords: null, write: null, locked: 0, bag: false, gear: null, use: null,
};
const stats = { ...BASE_STATS, healthRegen: 0 };
const me = (x: number, z: number): PlayerSetup => ({
  at: { x, y: 0.05, z }, vitals: { hp: maxHpOf(stats), stamina: staminaMaxOf(stats) }, stats, core: newCore(),
  burden: "light", book: blankSkillbook(),
  gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: { ...emptyEquipment(), rightHand: "sword" } },
});

function play(reader: boolean, players = 1) {
  const fight = new Fight({
    arena: { radius: ARENA_RADIUS_M, theme: "quarry", place: { x: 0, z: 0, turnRad: 0 } }, players: Array.from({ length: players }, (_, i) => me(-2 + i * 2, -6)),
    enemies: [{ def: QUARRY_WARDEN.def, at: { x: 0, y: 0.05, z: 4 }, yaw: Math.PI, seed: 11 }],
  });
  const w = fight.world, e = fight.enemies[0]!;
  let dodgedAt = -99, taken = 0, breaks: string[] = [], step = 0;
  const byPart: Record<string, number> = {};
  for (; step < seconds / FIXED_DT; step++) {
    const enemy = w.require(e, Enemy), giant = w.require(e, Giant), move = giantMove(giant), it = w.require(e, Body).pos;
    const inputs = fight.players.map((p, i) => {
      const pos = w.require(p, Body).pos, dx = it.x - pos.x, dz = it.z - pos.z, d = Math.hypot(dx, dz);
      const aim = { aimX: dx / d, aimZ: dz / d };
      // Toward a spot beside its leg: its side, from where it faces, a little out.
      const fx = Math.sin(enemy.yaw), fz = Math.cos(enemy.yaw), side = i % 2 === 0 ? 1 : -1;
      // Close in, but stay where it is round the giant: 2.4 m off its center.
      const spot = players > 1 ? { x: it.x + fz * side * 2.5 + fx * 0.6, z: it.z - fx * side * 2.5 + fz * 0.6 }
        : { x: it.x - (dx / d) * 2.4, z: it.z - (dz / d) * 2.4 };
      let mx = spot.x - pos.x, mz = spot.z - pos.z;
      const md = Math.hypot(mx, mz);
      if (md < 0.3) { mx = 0; mz = 0; } else { mx /= md; mz /= md; }
      let input: PlayerInputData = { ...IDLE, ...aim, moveX: mx, moveZ: mz, way: "lr", attack: step % 54 < 2 ? "light" : null };
      if (reader && enemy.state === "giantWindup" && move) {
        const windup = giant.again && move.again ? move.again.windup : move.windup, left = windup - enemy.stateTime;
        const dodge = left < 0.12 && step - dodgedAt > 30;
        // Hit on through the start of its wind-up; only once it nears the blow, answer it.
        if (left > 0.6) { /* keep swinging */ }
        else if (move.id === "stomp") input = { ...input, attack: null, moveX: -aim.aimX, moveZ: -aim.aimZ, dodge };
        else if (move.id === "sweep") input = { ...input, attack: null, moveX: aim.aimX, moveZ: aim.aimZ, dodge: left < 0.3 && step - dodgedAt > 30 };
        else if (move.id === "hammer") input = { ...input, attack: null, moveX: aim.aimZ, moveZ: -aim.aimX, dodge };
        if (input.dodge) dodgedAt = step;
      }
      if (reader && enemy.state === "giantRecover" && move?.id === "hammer") {
        // The fist lies planted: go and hit it.
        const fist = giant.def.parts.find((p) => p.id === "fist")!;
        const rx = Math.cos(enemy.yaw), rz = -Math.sin(enemy.yaw);
        const at = { x: it.x + rx * (fist.x + 1.4) + fx * fist.z, z: it.z + rz * (fist.x + 1.4) + fz * fist.z };
        const ax = at.x - pos.x, az = at.z - pos.z, ad = Math.hypot(ax, az) || 1;
        input = { ...input, moveX: ad > 0.4 ? ax / ad : 0, moveZ: ad > 0.4 ? az / ad : 0, aimX: -rx, aimZ: -rz };
      }
      return input;
    });
    fight.step(inputs);
    for (const ev of fight.events) {
      if (ev.type === "hit" && ev.team === "player") taken += ev.damage;
      if (ev.type === "hit" && ev.target === e) byPart[ev.part ?? "body"] = (byPart[ev.part ?? "body"] ?? 0) + ev.damage;
      if (ev.type === "partBreak") breaks.push(`${ev.part}@${(step * FIXED_DT).toFixed(0)}s`);
    }
    if (fight.outcome.state !== "fighting") break;
  }
  const hp = w.require(e, Health).hp;
  return { reader, players, outcome: fight.outcome.state, time: +(step * FIXED_DT).toFixed(1), giantHp: Math.round(hp),
    taken: Math.round(taken), breaks, byPart: Object.fromEntries(Object.entries(byPart).map(([k, v]) => [k, Math.round(v)])),
    alive: fight.players.map((p) => Math.round(w.require(p, Health).hp)), x: w.get(fight.players[0]!, Player)?.action };
}

for (const reader of [true, false]) console.log(JSON.stringify(play(reader)));
console.log(JSON.stringify(play(true, 2)));
