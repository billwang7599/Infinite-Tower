/**
 * A beast's drawn body is longer than the ball the fight keeps apart from others: a boar's snout is drawn 1.8 m ahead
 * of its middle, but its ball is 0.85 m round, so pressed to you (1.2 m apart) its snout went through you. Drawing
 * only: with someone right in front, the whole model stands back along its facing until its snout stops at their
 * body, and comes forward again when they leave. Its ball, its reach and its timings are the fight's and stay as they
 * are; a bite or a lunge that lands up close is drawn as its snout meeting you, at your body.
 */
import { Body, Fighter, type Entity, type World } from "@infinite-tower/shared";

/** A muzzle in the beast's model: its neck's pivot and its tip (y up, z forward, m), and its half width. */
export interface Muzzle { pivotY: number; pivotZ: number; tipY: number; tipZ: number; halfWidthM: number }

/** The snout stops this far short of the body in front. */
const ROOM_GAP_M = 0.03;
/** It never stands back further than this. */
const ROOM_MOST_M = 1.3;
/** Coming forward again (see dampFactor): standing back is at once, so the snout never pokes in for a frame. */
const ROOM_RETURN_RATE = 8;

/** How far ahead of the beast's middle (m, along its facing) the muzzle's tip is, its head and body tipped (nose down > 0). */
export function tipAhead(m: Muzzle, headPitch: number, lean: number, zOff: number): number {
  const dy = m.tipY - m.pivotY, dz = m.tipZ - m.pivotZ;
  const hy = m.pivotY + dy * Math.cos(headPitch) - dz * Math.sin(headPitch);
  const hz = m.pivotZ + dy * Math.sin(headPitch) + dz * Math.cos(headPitch);
  return hy * Math.sin(lean) + hz * Math.cos(lean) + zOff;
}

export interface Other { x: number; z: number; radius: number }

/**
 * How far (m) a beast at `at`, facing `yaw`, must stand back so a muzzle `tipM` ahead (and `halfWidthM` wide) stops
 * short of every body in `others`.
 */
export function roomNeeded(at: { x: number; z: number }, yaw: number, tipM: number, halfWidthM: number, others: readonly Other[]): number {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  let need = 0;
  for (const o of others) {
    const dx = o.x - at.x, dz = o.z - at.z, along = dx * fx + dz * fz, side = dx * fz - dz * fx;
    const reach = o.radius + halfWidthM + ROOM_GAP_M;
    if (along <= 0 || Math.abs(side) >= reach) continue;
    // The muzzle is rounded at its tip: its end's middle sits halfWidthM back.
    need = Math.max(need, tipM - halfWidthM - (along - Math.sqrt(reach * reach - side * side)));
  }
  return Math.min(ROOM_MOST_M, Math.max(0, need));
}

/** Last frame's room eased toward this frame's need: more at once, less at a damped pace. */
export function easeRoom(room: number, need: number, dt: number): number {
  return need >= room ? need : need + (room - need) * Math.exp(-ROOM_RETURN_RATE * dt);
}

/** The room a beast needs this frame from every other fighter in the fight. */
export function roomInFight(world: World, e: Entity, yaw: number, tipM: number, halfWidthM: number): number {
  const at = world.require(e, Body).pos, others: Other[] = [];
  for (const [o, body, fighter] of world.query(Body, Fighter)) {
    if (o !== e) others.push({ x: body.pos.x, z: body.pos.z, radius: fighter.radius });
  }
  return roomNeeded(at, yaw, tipM, halfWidthM, others);
}

/**
 * This frame's room for a beast drawn facing `yaw`, its head and body tipped as they are and its strike's step
 * `zOff`, eased from last frame's; and how fast (m/s) it is standing back, which its legs shouldn't walk forward by.
 */
export function standBack(world: World, e: Entity, m: Muzzle, yaw: number, headPitch: number, lean: number, zOff: number,
  room: number, dt: number): { room: number; backSpeed: number } {
  const now = easeRoom(room, roomInFight(world, e, yaw, tipAhead(m, headPitch, lean, zOff), m.halfWidthM), dt);
  return { room: now, backSpeed: dt > 0 ? Math.max(0, now - room) / dt : 0 };
}

/** Where a beast drawn facing `yaw` and standing back `room` has its middle, off its body (m, on the ground). */
export const roomShift = (yaw: number, room: number): { x: number; z: number } =>
  ({ x: -Math.sin(yaw) * room, z: -Math.cos(yaw) * room });
