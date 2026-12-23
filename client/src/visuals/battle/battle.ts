import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import type { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import {
  Body, clamp, dampFactor, Enemy, Health, Player, PLAYER, REACTIONS, Skilled, Statuses, type Entity,
  type Reaction, type Theme, type Vec3, type World,
} from "@infinite-tower/shared";
import type { Fight } from "@infinite-tower/shared/fight";
import { insideSelf } from "../../modes/battle/camera.js";
import { LocalPlayer } from "../../modes/components.js";
import { showArena } from "../arenas/index.js";
import type { Visual } from "../visuals.js";
import { eyeTurn, placeEye } from "./eye.js";
import { followCalm } from "./fx/tier.js";
import { hitStopDone, hitStopKickRad, impactPose, shakeTurn } from "./impact.js";
import { lensFade } from "./lens.js";
import { easeSeen, LENS_FADE, seenGoal } from "./occlusion.js";
import type { ArenaScene } from "./scene.js";
import { drawChantCircle, dropChantCircle, type ChantCircle } from "./skills.js";

const ARENA_CENTRE = { x: 0, y: 0, z: 0 } as const;

/** Corrections bigger than this (m), like a hit's knockback, are shown as they are rather than eased. */
const MAX_EASED_CORRECTION = 1;
/** How fast a correction's offset eases away (about 1/rate seconds). */
const CORRECTION_EASE_RATE = 15;
/** Shake decays by e every 1/9 s; below the cutoff it stops. */
const SHAKE_DECAY_PER_SEC = 9;
const SHAKE_CUTOFF = 0.005;
const PILE_SIZE_M = 1.3;
/** A pile's floor is looked for from this high up. */
const FLOOR_PROBE_M = 5;
/** A dead enemy lies still this long, then crumbles to ash over DISSOLVE_TIME, sinking as it goes. */
const DISSOLVE_DELAY_TIME = 0.5;
const DISSOLVE_TIME = 1;
const DISSOLVE_SINK_M = 0.3;
const ASH_PER_SEC = 160;
const LEAVE_FADE_TIME = 1;
const NEAR_CLIP_FIRST_PERSON_M = 0.03;
const NEAR_CLIP_M = 0.1;
/** In first person, a fighter's parts are checked against the lens only while its body is this near it (past its edge). */
const LENS_CHECK_REACH_M = 2.5;

interface Fighter<S> {
  ctx: ArenaScene;
  e: Entity;
  node: TransformNode;
  /** How far the drawing is from its body (m): on a correction it eases after the body. */
  offset: Vec3;
  /** The reaction cooldowns last frame: one jumping is a reaction going off. */
  cooldowns: Record<Reaction, number> | null;
  chant: ChantCircle | null;
  /** Seconds since it died (an enemy) or left the arena (a player); 0 while it hasn't. */
  goneTime: number;
  faded: boolean;
  /** How whole it's drawn for being in the close view's way (1: not in the way; see occlusion.ts). */
  seen: number;
  ash: ParticleSystem | null;
  drawing: S;
}

export function fighter<S>(name: string, own: {
  spawn(ctx: ArenaScene, world: World, e: Entity, node: TransformNode): S;
  frame(s: S, world: World, e: Entity, dt: number): void;
  dispose(s: S): void;
  /** Where the drawn body's middle sits off its node, on the ground (a beast standing back: snoutRoom.ts). */
  drawnShift?(s: S): { x: number; z: number };
}): Visual<Fighter<S>> {
  return {
    spawn(ctx, world, e) {
      const node = new TransformNode(`${name}-${e}`, ctx.scene);
      const at = ctx.battle.blend.pos(world, e);
      node.position.set(at.x, at.y, at.z);
      ctx.nodes.set(e, node);
      return {
        ctx, e, node, offset: { x: 0, y: 0, z: 0 }, cooldowns: null, chant: null, goneTime: 0, faded: false, seen: 1, ash: null,
        drawing: own.spawn(ctx, world, e, node),
      };
    },
    frame(f, world, e, dt) {
      const body = world.require(e, Body), pos = f.ctx.battle.blend.pos(world, e), { offset } = f;
      const dissolving = world.has(e, Enemy) && world.require(e, Health).hp <= 0;
      const leaving = world.get(e, Player)?.leftArena ?? false;
      f.goneTime = dissolving || leaving ? f.goneTime + dt : 0;
      const gone = leaving ? clamp(f.goneTime / LEAVE_FADE_TIME, 0, 1)
        : clamp((f.goneTime - DISSOLVE_DELAY_TIME) / DISSOLVE_TIME, 0, 1);
      for (const c of f.ctx.battle.corrections) if (c.e === e) easeCorrection(offset, c.moved);
      const k = 1 - dampFactor(CORRECTION_EASE_RATE, dt);
      offset.x *= k;
      offset.y *= k;
      offset.z *= k;
      const impact = f.ctx.impacts.get(e), hit = impact && impactPose(impact);
      if (impact) impact.ageMs += dt * 1000;
      if (hit?.done) f.ctx.impacts.delete(e);
      const stop = f.ctx.hitStops.get(e);
      if (stop && hitStopDone(stop)) f.ctx.hitStops.delete(e);
      else if (stop) stop.ageMs += dt * 1000;
      const jolt = hit?.offset ?? { x: 0, y: 0, z: 0 }, sinkM = dissolving ? DISSOLVE_SINK_M * gone : 0;
      f.node.position.set(pos.x + offset.x + jolt.x, pos.y + offset.y + jolt.y - sinkM, pos.z + offset.z + jolt.z);
      own.frame(f.drawing, world, e, dt);
      f.seen = easeSeen(f.seen, inTheWay(f.ctx, world, e) ? seenOf(f.ctx, world, e) : 1, dt);
      vanish(f, gone, dissolving ? world.require(e, Enemy).def.radius : null, lensEye(f.ctx, world, e));
      const shift = own.drawnShift?.(f.drawing), np = f.node.position;
      const under = shift ? { x: np.x + shift.x, y: np.y, z: np.z + shift.z } : np;
      placeContact(f.ctx, e, under, body.centerHeight, radiusOf(world, e), 1 - gone);
      f.ctx.skills.fx.watch(world, e, pos, f.ctx.battle.fight?.arena.look, dt);
      const skilled = world.require(e, Skilled);
      f.chant = drawChantCircle(f.ctx.skills, f.chant, skilled, body, f.node, chantNear(f.ctx, world, e, pos));
      const statuses = world.get(e, Statuses);
      if (!statuses) return;
      if (f.cooldowns) {
        for (const r of REACTIONS) {
          if (statuses.cooldown[r] > f.cooldowns[r] + 1e-6) f.ctx.skills.bursts.reaction(r, pos);
        }
      }
      f.cooldowns = { ...statuses.cooldown };
    },
    dispose(f) {
      if (f.ash) f.ctx.skills.particles.release(f.ash);
      own.dispose(f.drawing);
      dropChantCircle(f.ctx.skills, f.chant);
      f.node.dispose();
      f.ctx.nodes.delete(f.e);
      f.ctx.contact?.drop(f.e);
      f.ctx.impacts.delete(f.e);
      f.ctx.hitStops.delete(f.e);
    },
  };
}

const CONTACT_REACH_M = 30;

/** The patch under the feet (contact.ts), on the floor straight below them. */
function placeContact(ctx: ArenaScene, e: Entity, at: Vec3, centerHeight: number, radiusM: number, fade: number): void {
  if (!ctx.contact) return;
  const feetY = at.y - centerHeight, from = feetY + 0.05;
  const below = ctx.battle.fight?.physics.floorBelow(at.x, from, at.z, CONTACT_REACH_M) ?? null;
  if (below === null) return ctx.contact.drop(e);
  const floorY = from - below;
  ctx.contact.place(e, { x: at.x, y: floorY, z: at.z }, radiusM, feetY - floorY, fade);
}

const radiusOf = (world: World, e: Entity): number => world.get(e, Enemy)?.def.radius ?? PLAYER.radius;

/**
 * Whether this fighter may be faded for standing in the view's way, never you or the locked foe: anyone in the close
 * view's; in first person only an ally (another player), so one standing before you never hides the foe you're on.
 */
function inTheWay(ctx: ArenaScene, world: World, e: Entity): boolean {
  const me = world.first(LocalPlayer, Body);
  if (me === undefined || me[0] === e || e === ctx.battle.lock) return false;
  if (insideSelf(ctx.battle.view.eye, me[2].pos)) return world.has(e, Player);
  return ctx.tuning().fadeOthers;
}

function seenOf(ctx: ArenaScene, world: World, e: Entity): number {
  const { blend, lock, view } = ctx.battle, me = world.first(LocalPlayer, Body)!;
  const foe = lock !== null && world.has(lock, Body) ? { ...blend.pos(world, lock), radiusM: radiusOf(world, lock) } : null;
  return seenGoal({
    eye: view.eye, me: blend.pos(world, me[0]), other: blend.pos(world, e), otherRadiusM: radiusOf(world, e), foe,
  });
}

/** Your own chant seen in first person: the eye and the flat way it looks (chantLook.ts); otherwise null. */
function chantNear(ctx: ArenaScene, world: World, e: Entity, pos: Vec3): { eye: Vec3; ahead: { x: number; z: number } } | null {
  if (!world.has(e, LocalPlayer)) return null;
  const { eye, at } = ctx.battle.view;
  if (!insideSelf(eye, pos)) return null;
  return { eye, ahead: { x: at.x - eye.x, z: at.z - eye.z } };
}

/** In first person, the eye another fighter's parts fade near (occlusion.ts' LENS_FADE); null if none could. */

function lensEye(ctx: ArenaScene, world: World, e: Entity): Vec3 | null {
  const me = world.first(LocalPlayer, Body);
  if (me === undefined || me[0] === e) return null;
  const { eye } = ctx.battle.view;
  if (!insideSelf(eye, me[2].pos)) return null;
  const at = ctx.battle.blend.pos(world, e);
  return Math.hypot(at.x - eye.x, at.z - eye.z) - radiusOf(world, e) < LENS_CHECK_REACH_M + LENS_FADE.clearM ? eye : null;
}

function vanish(f: Fighter<unknown>, gone: number, ashRadiusM: number | null, lens: Vec3 | null): void {
  // Back to whole once, if a resync brings it back (or it steps out of the view's way, or away from the lens).
  const alpha = (1 - gone) * f.seen;
  let faded = alpha < 1;
  if (faded || f.faded || lens) {
    const near = lens && alpha > 0 ? lensFade(f.node, lens) : null;
    for (const mesh of f.node.getChildMeshes()) {
      const shown = alpha * (near?.get(mesh) ?? 1);
      mesh.visibility = shown;
      faded ||= shown < 1;
    }
  }
  f.faded = faded;
  f.node.setEnabled(gone < 1);
  const ashing = ashRadiusM !== null && gone > 0 && gone < 1;
  if (ashing && !f.ash) f.ash = f.ctx.skills.particles.stream("ash", ASH_PER_SEC, ashRadiusM);
  if (!ashing && f.ash) {
    f.ctx.skills.particles.release(f.ash);
    f.ash = null;
  }
  if (f.ash) (f.ash.emitter as Vector3).copyFrom(f.node.position);
}

/** The body was just moved by `moved`: the drawing stays where it was, to ease over (or jumps, for a big move). */
function easeCorrection(offset: Vec3, moved: Vec3): void {
  const x = offset.x - moved.x, y = offset.y - moved.y, z = offset.z - moved.z;
  const far = Math.hypot(x, y, z) > MAX_EASED_CORRECTION;
  Object.assign(offset, far ? { x: 0, y: 0, z: 0 } : { x, y, z });
}

export function arenaStage(ctx: ArenaScene): {
  newFight(fight: Fight, theme: Theme): void;
  frame(dt: number): void;
} {
  followCalm(ctx.battle.settings.camera);
  let shakeTime = 0;
  let arena: { id: string; theme: Theme; root: TransformNode } | null = null;
  const piles = new Map<number, Mesh>();

  const drawPiles = () => {
    const { drops, fight } = ctx.battle;
    for (const [id, mesh] of piles) {
      if (drops.some((d) => d.id === id)) continue;
      mesh.dispose();
      piles.delete(id);
    }
    for (const { id, x, z } of drops) {
      let mesh = piles.get(id);
      if (!mesh) {
        mesh = MeshBuilder.CreatePlane(`pile-${id}`, { size: PILE_SIZE_M }, ctx.scene);
        mesh.billboardMode = Mesh.BILLBOARDMODE_Y;
        mesh.material = ctx.materials.pile;
        mesh.isPickable = false;
        piles.set(id, mesh);
      }
      const drop = fight?.physics.floorBelow(x, FLOOR_PROBE_M, z, 2 * FLOOR_PROBE_M) ?? FLOOR_PROBE_M;
      mesh.position.set(x, FLOOR_PROBE_M - drop + PILE_SIZE_M / 2, z);
    }
  };

  return {
    newFight(fight, theme) {
      if (arena?.id !== fight.arena.id || arena.theme !== theme) {
        arena?.root.dispose();
        arena = { id: fight.arena.id, theme, root: showArena(ctx, fight.arena, theme) };
      }
      ctx.shake = 0;
      ctx.impacts.clear();
      ctx.hitStops.clear();
    },
    frame(dt) {
      ctx.shake *= Math.exp(-SHAKE_DECAY_PER_SEC * dt);
      shakeTime += dt;
      const shake = shakeTurn(shakeTime, ctx.shake > SHAKE_CUTOFF ? ctx.shake : 0);
      const { eye, at } = ctx.battle.view;
      const me = ctx.battle.fight?.world.first(LocalPlayer, Body);
      const stop = me === undefined ? undefined : ctx.hitStops.get(me[0]);
      const firstPerson = me !== undefined && insideSelf(eye, me[2].pos);
      placeEye(ctx.camera, eye, at, eyeTurn(ctx.battle.stun, hitStopKickRad(stop), shake, firstPerson));
      // Near enough for your own hands in first person; behind you, a little further for depth precision.
      ctx.camera.minZ = firstPerson ? NEAR_CLIP_FIRST_PERSON_M : NEAR_CLIP_M;
      ctx.camera.fov = ctx.battle.view.fovRad;
      // The sun's shadows fit a still square round the arena, not round every far caster: crisp fighters' shadows.
      ctx.sky.frame(Date.now(), ctx.camera.position, ARENA_CENTRE);
      drawPiles();
    },
  };
}
