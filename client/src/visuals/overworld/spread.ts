/**
 * Players on one spot (all waking on a pad, say) would draw as one sprite under one name: drawn, they stand a little
 * apart in a row across the screen. Only the drawing moves; where they are is the server's.
 */
import type { Entity, Vec2 } from "@infinite-tower/shared";
import { OverworldPos, Peer, type OverworldState } from "../../modes/overworld/components.js";

/** Closer than this (tiles) they're spread, to this far apart. */
export const SPREAD_TILES = 0.9;

export interface Placed { e: Entity; x: number; z: number }

/**
 * How far (tiles, along the screen's `right`) to draw each one that's too close to another; anyone not in the map
 * is drawn where they are. `still`, if close to others, stays put and they step aside round it.
 */
export function spreadApart(placed: readonly Placed[], right: Vec2, still?: Entity): Map<Entity, number> {
  const out = new Map<Entity, number>();
  for (const group of groups(placed)) {
    const along = group.map((p) => ({ e: p.e, at: p.x * right.x + p.z * right.z }))
      .sort((a, b) => a.at - b.at || a.e - b.e);
    const mean = along.reduce((sum, p) => sum + p.at, 0) / along.length;
    const offsets = along.map((p, i) => ({ e: p.e, by: mean + (i - (along.length - 1) / 2) * SPREAD_TILES - p.at }));
    const pinned = offsets.find((o) => o.e === still)?.by ?? 0;
    for (const { e, by } of offsets) if (e !== still) out.set(e, by - pinned);
  }
  return out;
}

/** Those closer than SPREAD_TILES to any other of their group, in groups of two or more. */
function groups(placed: readonly Placed[]): Placed[][] {
  const root = placed.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i]!, b = placed[j]!;
      if (Math.hypot(a.x - b.x, a.z - b.z) < SPREAD_TILES) root[find(i)] = find(j);
    }
  }
  const byRoot = new Map<number, Placed[]>();
  placed.forEach((p, i) => {
    const r = find(i);
    byRoot.set(r, [...(byRoot.get(r) ?? []), p]);
  });
  return [...byRoot.values()].filter((g) => g.length > 1);
}

/** You and the others, spread for a camera turned `yawRad`; you stay put. */
export function spreadPlayers({ world, player }: OverworldState, yawRad: number): Map<Entity, number> {
  const placed: Placed[] = [];
  const me = world.get(player, OverworldPos);
  if (me) placed.push({ e: player, x: me.x, z: me.z });
  for (const [e, , at] of world.query(Peer, OverworldPos)) placed.push({ e, x: at.x, z: at.z });
  if (placed.length < 2) return NOBODY;
  return spreadApart(placed, { x: Math.cos(yawRad), z: -Math.sin(yawRad) }, player);
}

const NOBODY: Map<Entity, number> = new Map();
