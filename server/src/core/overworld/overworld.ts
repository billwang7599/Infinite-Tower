/** The overworld, shared by every player: their walkers and the world's actors, in one ECS world. */
import {
  bagCounts, HEADING_WAY, World, type Bag, type Character, type EnemyId, type Entity, type Heading, type ItemCounts, type ItemId,
  type Pad, type System, type Vec2,
} from "@infinite-tower/shared";
import type { SpawnDef } from "../world/region.js";
import type { WorldDef } from "../world/world.js";
import { chaseSystem } from "./behaviors/chase.js";
import { moveSystem } from "./behaviors/move.js";
import { touchSystem } from "./behaviors/touch.js";
import { wanderSystem } from "./behaviors/wander.js";
import { OverworldPlayer, OverworldPos, Pile, SummoningPad, type OverworldPlayerData } from "./components.js";
import type { OverworldContext } from "./context.js";
import { inViewWithSlack } from "./interact.js";
import { packPile, PILE_LIFETIME_MS, pileSystem } from "./piles.js";
import { endWaking, newWalk, overworldPlayerSystem, queueInput } from "./player.js";
import { sleepSystem } from "./sleep.js";
import { Spawner } from "./spawner.js";

type OnEncounter = (source: Entity | null, enemy: EnemyId, spawn: SpawnDef | undefined) => void;

export class Overworld implements OverworldContext {
  readonly world = new World();
  private readonly spawner: Spawner;
  private readonly systems: System[];
  private readonly onEncounter = new Map<Entity, OnEncounter>();

  constructor(readonly map: WorldDef, readonly rng: () => number = Math.random) {
    this.systems = [
      sleepSystem(), overworldPlayerSystem(this), chaseSystem(), wanderSystem(this), moveSystem(this), touchSystem(this),
      (world, dt) => this.spawner.system(world, dt), pileSystem,
    ];
    this.spawner = new Spawner(this.world, map.spawns);
    for (const region of map.regions.filter((r) => r.hasPad)) {
      const pad = this.world.spawn();
      this.world.add(pad, OverworldPos, { ...region.spawn });
      this.world.add(pad, SummoningPad, { region: region.id, view: region.view });
    }
  }

  join(character: Character, onEncounter: OnEncounter, at = this.map.regions[0]!.spawn, heading?: Heading): Entity {
    const player = this.world.spawn();
    this.world.add(player, OverworldPos, { x: at.x, z: at.z });
    this.world.add(player, OverworldPlayer, { ...newWalk(character, heading), safeTime: this.map.wakeTime, waking: true });
    this.onEncounter.set(player, onEncounter);
    return player;
  }

  leave(player: Entity): void {
    this.onEncounter.delete(player);
    this.world.destroy(player);
    this.world.flush();
  }

  /** A touched `source` leaves the overworld for the fight; `spawn` defaults to the one it came from. */
  startEncounter(player: Entity, source: Entity | null, enemy: EnemyId, spawn?: SpawnDef): void {
    if (!this.enterFight(player)) return;
    const from = source === null ? spawn : this.spawner.spawnOf(source);
    if (source !== null) this.spawner.take(source);
    this.onEncounter.get(player)?.(source, enemy, from);
  }

  get empty(): boolean {
    return this.onEncounter.size === 0;
  }

  enterFight(player: Entity): boolean {
    const walk = this.playerData(player);
    if (walk.fighting) return false;
    walk.fighting = true;
    walk.queue.length = 0;
    walk.vx = walk.vz = 0;
    return true;
  }

  fightDecided(actor: Entity): void {
    this.spawner.release(actor);
  }

  endFight(player: Entity, safeTime: number): void {
    const walk = this.playerData(player);
    walk.fighting = false;
    walk.queue.length = 0;
    walk.credits = 0;
    walk.grassDist = 0;
    walk.safeTime = safeTime;
    walk.waking = false;
  }

  /** Woke on their pad: safe as on logging in, until their first step or deed (or the wake time runs out). */
  wake(player: Entity, heading: Heading): void {
    const walk = this.playerData(player);
    walk.heading = heading;
    walk.safeTime = this.map.wakeTime;
    walk.waking = true;
  }

  /** They did something (talked, bound a pad, used, opened): the waking grace is over. */
  acted(player: Entity): void {
    endWaking(this.playerData(player));
  }

  step(dt: number): void {
    for (const system of this.systems) system(this.world, dt);
    this.world.flush();
  }

  /** Older or repeated inputs are ignored. */
  input(player: Entity, seq: number, moveX: number, moveZ: number): void {
    const walk = this.playerData(player);
    if (seq <= walk.lastSeq) return;
    walk.lastSeq = seq;
    queueInput(walk, { seq, moveX, moveZ });
  }

  place(player: Entity, at: Vec2): void {
    const pos = this.world.require(player, OverworldPos);
    pos.x = at.x;
    pos.z = at.z;
  }

  playerPos(player: Entity): Vec2 {
    const pos = this.world.require(player, OverworldPos);
    return { x: pos.x, z: pos.z };
  }

  playerData(player: Entity): OverworldPlayerData {
    return this.world.require(player, OverworldPlayer);
  }

  dropPile(at: Vec2, items: ItemCounts): Entity | null {
    const pile = this.holdPile(items);
    if (pile !== null) this.landPile(pile, at);
    return pile;
  }

  /** Off the map and not timed until it lands: an arena's drops. */
  holdPile(items: ItemCounts): Entity | null {
    if (!Object.values(items).some((count) => count > 0)) return null;
    const pile = this.world.spawn();
    this.world.add(pile, Pile, { items: packPile(items), vanishAtMs: Infinity });
    return pile;
  }

  /** Its PILE_LIFETIME_MS starts now. */
  landPile(pile: Entity, at: Vec2): void {
    this.world.add(pile, OverworldPos, { x: at.x, z: at.z });
    this.world.require(pile, Pile).vanishAtMs = Date.now() + PILE_LIFETIME_MS;
  }

  addToPile(pile: Entity, items: ItemCounts): void {
    const data = this.world.require(pile, Pile), counts = bagCounts(data.items);
    for (const [item, count] of Object.entries(items) as [ItemId, number][]) counts[item] = (counts[item] ?? 0) + count;
    data.items = packPile(counts);
  }

  pileInView(player: Entity): Entity | null {
    const piles = [...this.world.query(Pile, OverworldPos)].map(([pile, , pos]) => ({ pile, x: pos.x, z: pos.z }));
    return this.inView(player, piles)?.pile ?? null;
  }

  padInView(player: Entity): string | null {
    const pads = [...this.world.query(SummoningPad, OverworldPos)]
      .map(([, pad, pos]) => ({ region: pad.region, x: pos.x, z: pos.z }));
    return this.inView(player, pads)?.region ?? null;
  }

  get pads(): Pad[] {
    return [...this.world.query(SummoningPad, OverworldPos)].map(([, { view }, pos]) => ({ x: pos.x, z: pos.z, view }));
  }

  inView<T extends Vec2>(player: Entity, things: readonly T[]): T | null {
    return inViewWithSlack(this.playerPos(player), HEADING_WAY[this.playerData(player).heading], things);
  }

  pileItems(pile: Entity): Bag | null {
    return this.world.isAlive(pile) ? this.world.get(pile, Pile)?.items ?? null : null;
  }

  setPileItems(pile: Entity, items: Bag): void {
    if (items.items.length > 0) {
      this.world.require(pile, Pile).items = items;
      return;
    }
    this.world.destroy(pile);
    this.world.flush();
  }
}
