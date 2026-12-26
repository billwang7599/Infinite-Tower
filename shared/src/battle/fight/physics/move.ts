/**
 * The physics step: gravity, then every body moves by its velocity, stopped by the floor and the wall. Bodies follow
 * the fight's rule rather than masses: an enemy shoves a player along (a rush told to stop short of them doesn't, and
 * nothing walks into a reeling one: `enemyMotorSystem`), a player never pushes an enemy (though one pinned against the
 * wall holds it back). Allies (enemy and enemy, player and player) shove each other apart evenly.
 * Dead, a player passes through everyone, and anyone through a dead enemy; dodging or knocked back reeling, they pass
 * through allies and anything coming at them, but their own movement stops at an enemy's body, and packmates shoving
 * each other apart push none into them. One left inside an enemy
 * when that ends is eased out at a capped speed rather than popped out in one step.
 */
import type { System } from "../../../core/ecs.js";
import type { Vec3 } from "../../../core/math.js";
import {
  Body, Enemy, Health, Player, type BodyData, type HealthData, type PlayerData,
} from "../../components.js";
import { GRAVITY } from "../../player.js";
import type { ArenaPhysics, Contact } from "./arena-physics.js";

/** Bodies this close (m) count as touching: one can't move into the other. */
export const TOUCH_MARGIN = 0.02;
/** Overlaps up to this deep (m) are left alone: what's left of a player pushed out exactly, give or take rounding. */
const OVERLAP_SLOP = 0.001;
/**
 * Fastest (m/s) a player and an enemy they ended up inside (a stagger or dodge that passed into it ends there) ease
 * apart, each taking half: an agents' pick, under walking pace, so the bodies part over a moment instead of in one
 * jump. An enemy walking into a player still shoves them along at its own speed on top of this.
 */
export const SEPARATION_SPEED = 1.5;
/** Rounds of shoving allies apart each step, so one pushed into a third is pushed out of it too. */
const SHOVE_PASSES = 4;

/** Whether the physics gives a player a body to bump: not dead, dodging or reeling from a hit. */
export const solid = (player: PlayerData, health: HealthData): boolean =>
  health.hp > 0 && player.action !== "dodge" && health.hitstun <= 0;

export function moveSystem(physics: ArenaPhysics): System {
  const mover = bodyMover(physics);
  return (world, dt) => {
    for (const [, body] of world.query(Body)) body.vel.y += GRAVITY * dt;

    // A reeling player's body holds like the wall when packmates shove each other apart: none is pushed into them.
    const reeling: BodyData[] = [];
    for (const [, player, body, health] of world.query(Player, Body, Health)) {
      if (health.hp > 0 && health.hitstun > 0 && player.action !== "dodge") reeling.push(body);
    }

    // Enemies first: they go where they want, whoever is in the way, and shove their packmates apart...
    const enemies: BodyData[] = [], from = new Map<BodyData, Vec3>();
    for (const [, , body, health] of world.query(Enemy, Body, Health)) {
      const start = { ...body.pos };
      mover.travel(body, dt);
      if (health.hp > 0) { enemies.push(body); from.set(body, start); }
    }
    mover.shoveApart(enemies, reeling);
    // How far (m, on the ground) each came this step, its packmates' shove included: what it may carry a player.
    const came = new Map(enemies.map((e) => [e, Math.hypot(e.pos.x - from.get(e)!.x, e.pos.z - from.get(e)!.z)]));

    // ...then players.
    const players: BodyData[] = [];
    for (const [, player, body, health] of world.query(Player, Body, Health)) {
      const leftInside = new Map<BodyData, number>();
      if (!mover.movePlayer(player, body, health, enemies, came, dt, leftInside)) continue;
      mover.holdBack(body, enemies, leftInside, dt);
      players.push(body);
    }
    // Again last, so what a player held back is pushed out of its neighbours too.
    mover.shoveApart(enemies, reeling);
    mover.shoveApart(players);
    physics.step();
  };
}

function bodyMover(physics: ArenaPhysics) {
  /** Moves `body` by `delta`, as far as the floor and the wall let it. Returns how far it went. */
  const moveBody = (body: BodyData, delta: Vec3): Vec3 => {
    const moved = physics.move(body.collider, delta);
    Object.assign(body.pos, physics.position(body.collider));
    return moved;
  };
  /** Moves `body` by its velocity; what the floor and the wall stopped comes off the velocity. */
  const travel = (body: BodyData, dt: number) => {
    Object.assign(body.vel, scaled(moveBody(body, scaled(body.vel, dt)), 1 / dt));
  };
  /** Moves `body` up to `most` (m) out of what it overlaps (`touch`), without speeding it up. */
  const pushOut = (body: BodyData, touch: Contact, most = Infinity) =>
    moveBody(body, scaled(touch, -Math.max(touch.distance, -most)));
  /**
   * Moves `body` by `delta` as `moveBody` does, but no deeper into any of `fixed` than it already was: they hold like
   * the wall. Returns how far it went on the ground.
   */
  const moveHeld = (body: BodyData, delta: Vec3, fixed: BodyData[]): Vec3 => {
    if (!fixed.length) return moveBody(body, delta);
    const start = { ...body.pos };
    const was = fixed.map((f) => Math.max(0, -(physics.contact(body.collider, body.pos, f.collider)?.distance ?? 0)));
    moveBody(body, delta);
    fixed.forEach((f, i) => {
      const touch = physics.contact(body.collider, body.pos, f.collider);
      const deeper = touch ? -touch.distance - was[i]! : 0;
      if (touch && deeper > 0) pushOut(body, touch, deeper);
    });
    return { x: body.pos.x - start.x, y: 0, z: body.pos.z - start.z };
  };

  /**
   * A dodging or reeling player's own step stops at an enemy's body, sliding round its side as walking does (agents'
   * picks: no dodging through a foe, no being knocked through one). They're still no body to anyone else: an enemy
   * coming at them passes in, and isn't shoved back out until the dodge or the stagger ends.
   */
  const stopAtBodies = (body: BodyData, enemies: BodyData[], dt: number) => {
    const inside = new Map<BodyData, number>();
    for (const enemy of enemies) {
      const touch = physics.contact(body.collider, body.pos, enemy.collider, TOUCH_MARGIN);
      if (!touch) continue;
      noFasterInto(body.vel, enemy.vel, touch);
      if (touch.distance < 0) inside.set(enemy, -touch.distance);
    }
    travel(body, dt);
    for (const enemy of enemies) {
      const touch = physics.contact(body.collider, body.pos, enemy.collider);
      const ownStep = touch ? -touch.distance - (inside.get(enemy) ?? 0) : 0;
      if (touch && ownStep > 0) pushOut(body, touch, ownStep);
    }
  };

  return {
    travel,
    /**
     * Moves a player. Touching an enemy, they go no faster toward it than it comes at them (so a shove carries them
     * along), and are then pushed out of any overlap that's left: as far as the enemy came this step (`came`, a
     * packmate's shove included), plus their half
     * of `SEPARATION_SPEED`, so one left deep inside it (a stagger ending there) is eased out over a moment. How deep
     * each enemy is still left in goes in `leftInside`. Returns whether they have a body to bump.
     */
    movePlayer(
      player: PlayerData, body: BodyData, health: HealthData, enemies: BodyData[], came: Map<BodyData, number>,
      dt: number, leftInside: Map<BodyData, number>,
    ): boolean {
      if (health.hp > 0 && (player.action === "dodge" || health.hitstun > 0)) {
        stopAtBodies(body, enemies, dt);
        return false;
      }
      if (!solid(player, health)) {
        travel(body, dt);
        return false;
      }
      const inside = new Map<BodyData, number>();
      for (const enemy of enemies) {
        const touch = physics.contact(body.collider, body.pos, enemy.collider, TOUCH_MARGIN);
        if (!touch) continue;
        noFasterInto(body.vel, enemy.vel, touch);
        if (touch.distance < 0) inside.set(enemy, -touch.distance);
      }
      travel(body, dt);
      for (const enemy of enemies) {
        const touch = physics.contact(body.collider, body.pos, enemy.collider);
        if (!touch || touch.distance >= 0) continue;
        // Their own step in comes out in full; what they were already in, by the enemy's step plus their half.
        const already = inside.get(enemy) ?? 0, ownStep = Math.max(0, -touch.distance - already);
        const most = ownStep + (came.get(enemy) ?? 0) + (SEPARATION_SPEED / 2) * dt;
        pushOut(body, touch, most);
        if (-touch.distance > most) leftInside.set(enemy, -touch.distance - most);
      }
      return true;
    },
    /**
     * Allies overlapping each take half the way out (one held by the wall, the other takes the rest), so one walking
     * into another pushes it along at half its pace. `fixed` bodies (reeling players) hold like the wall: none is
     * pushed deeper into them.
     */
    shoveApart(bodies: BodyData[], fixed: BodyData[] = []): void {
      for (let pass = 0; pass < SHOVE_PASSES; pass++) {
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i]!, b = bodies[j]!;
            const touch = physics.contact(a.collider, a.pos, b.collider);
            const across = touch && Math.hypot(touch.x, touch.z);
            if (!touch || !across || touch.distance > -OVERLAP_SLOP) continue;
            const x = (touch.x / across) * -touch.distance, z = (touch.z / across) * -touch.distance;
            const movedA = moveHeld(a, { x: x / 2, y: 0, z: z / 2 }, fixed);
            const movedB = moveHeld(b, { x: movedA.x - x, y: 0, z: movedA.z - z }, fixed);
            moveHeld(a, { x: x - movedA.x + movedB.x, y: 0, z: z - movedA.z + movedB.z }, fixed);
          }
        }
      }
    },
    /**
     * Pinned against the wall, the player holds the enemy back instead: it takes what the wall kept the player from
     * moving. One the player is still left inside (`leftInside`) gives way by its own half of `SEPARATION_SPEED`.
     */
    holdBack(body: BodyData, enemies: BodyData[], leftInside: Map<BodyData, number>, dt: number): void {
      for (const enemy of enemies) {
        const touch = physics.contact(enemy.collider, enemy.pos, body.collider);
        const left = leftInside.get(enemy) ?? 0;
        const depth = touch ? -touch.distance - left + Math.min(left, (SEPARATION_SPEED / 2) * dt) : 0;
        if (!touch || depth < OVERLAP_SLOP) continue;
        pushOut(enemy, touch, depth);
        noFasterInto(enemy.vel, body.vel, touch);
      }
    },
  };
}

const scaled = (v: Vec3, k: number): Vec3 => ({ x: v.x * k, y: v.y * k, z: v.z * k });

/** Takes out of `vel` any speed toward the thing it touches (`touch` points away from it) beyond that thing's own. */
function noFasterInto(vel: Vec3, otherVel: Vec3, touch: Contact): void {
  const closing = (vel.x - otherVel.x) * touch.x + (vel.y - otherVel.y) * touch.y + (vel.z - otherVel.z) * touch.z;
  if (closing >= 0) return;
  vel.x -= closing * touch.x;
  vel.y -= closing * touch.y;
  vel.z -= closing * touch.z;
}
