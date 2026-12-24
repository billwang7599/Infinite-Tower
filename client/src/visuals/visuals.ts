import "./babylonSideEffects.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import {
  Body, Enemy, Player, PLAYER_LOOK, Projectile, regionAt, SkillObject, weaponHandIn, Wielder, type DayChange,
  type EnemyId, type Entity,
  type Hand, type Look, type NpcId, type SkillObjectKind, type Theme, type World, type WornGear,
} from "@infinite-tower/shared";
import type { Fight, FightEvent } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../modes/components.js";
import type { Mode } from "../game/transition.js";
import type { BattleContext } from "../modes/battle/context.js";
import { FiredEffects } from "../modes/battle/fired.js";
import {
  OverworldActor, OverworldPos, type OverworldActorData, type OverworldState,
} from "../modes/overworld/components.js";
import { arenaStage } from "./battle/battle.js";
import { arrowVisual } from "./battle/bow.js";
import { dangerBlow } from "../fight/bodies.js";
import { arrowStopped, clash, guardBroken, parried, strike } from "./battle/impact.js";
import { mauled } from "./battle/maul.js";
import { rallyHeat } from "./battle/fx/rally.js";
import { grinding } from "./battle/grind.js";
import { glancedOff, metBeast } from "./battle/meet.js";
import { PARRY_TIME, PERFECT_TIME, pushTime, react } from "./battle/clips/reactions.js";
import { damageNumbers } from "./battle/numbers.js";
import { playerFrames } from "./battle/materials.js";
import { arenaOverlay } from "./battle/overlay.js";
import { ShaderWarmer } from "./battle/warm.js";
import { warmParts } from "./battle/warmParts.js";
import { renderScale } from "./battle/pixel.js";
import { playerVisual } from "./battle/player.js";
import { createBattleScene, type ArenaScene } from "./battle/scene.js";
import { beamVisual, boltVisual, cloudVisual, imbueVisual, waitVisual } from "./battle/skills.js";
import { PlayerLook } from "./characters.js";
import { byEnemy, ENEMY_LOOKS } from "./enemies/index.js";
import { NPC_LOOKS } from "./npcs/index.js";
import { overworldStage } from "./overworld/overworld.js";
import { WALKERS } from "./overworld/walker.js";
import { spreadPlayers } from "./overworld/spread.js";
import { createOverworldScene } from "./overworld/scene.js";
import { setDayClock } from "./sky/daylight.js";
import { redrawSprite } from "./sprites.js";

export { NPC_LOOKS };
export { setMotionClips } from "./battle/clips/clip.js";
export { quality } from "./quality.js";

/** While the title covers the overworld, it's drawn one frame in this many. */
const COVERED_DRAW_EVERY = 2;
/** Held black into a fight: time a frame spends readying the arena's shaders before drawing it. */
const WARM_BUDGET_MS = 30;

/** `S` is the drawing's own state (meshes, smoothing), never game state. */
export interface Visual<S, Scene = ArenaScene> {
  spawn(scene: Scene, world: World, e: Entity): S;
  frame(s: S, world: World, e: Entity, dt: number): void;
  dispose(s: S): void;
}

export type VisualKind = "player" | EnemyId | SkillObjectKind | "arrow";

type AnyVisual<Scene = ArenaScene> = Visual<any, Scene>;

export const VISUALS: Record<VisualKind, AnyVisual> = {
  player: playerVisual,
  ...byEnemy((look) => look.battle),
  bolt: boltVisual,
  beam: beamVisual,
  cloud: cloudVisual,
  wait: waitVisual,
  imbue: imbueVisual,
  arrow: arrowVisual,
};

export function kindOf(world: World, e: Entity): VisualKind | null {
  if (world.get(e, Player)) return "player";
  if (world.has(e, Projectile)) return "arrow";
  return world.get(e, Enemy)?.def.id ?? world.get(e, SkillObject)?.kind ?? null;
}

const shake = (scene: ArenaScene, amount: number) => {
  scene.shake = Math.max(scene.shake, amount);
};

type Effects = {
  [T in FightEvent["type"]]?: (scene: ArenaScene, ev: Extract<FightEvent, { type: T }>, world: World) => void
};
export const EFFECTS: Effects = {
  slam: (scene) => shake(scene, 0.35),
  hit(scene, ev, world) {
    shake(scene, ev.blow ? 0.3 : dangerBlow(world, ev.by) ? 0.32 : ev.team === "player" ? 0.15 + ev.damage * 0.008 : 0.06);
    if (ev.weapon) strike(scene, world, ev.by, ev.target, ev.at, ev.blow);
    // A beast's blow (a tusk, a bite, a rush): no blade, but it lands as hard.
    else if (!ev.at && world.has(ev.by, Enemy)) mauled(scene, world, ev.by, ev.target);
    const at = ev.at ?? world.get(ev.target, Body)?.pos;
    if (at && !world.has(ev.target, LocalPlayer)) scene.numbers.push(...damageNumbers(ev, { ...at }));
  },
  block(scene, ev, world) {
    if (ev.perfect) react(scene, ev.target, "perfect", PERFECT_TIME);
    else if (!ev.broken) react(scene, ev.target, "pushed", pushTime(world, ev.target));
    if (ev.at) {
      shake(scene, ev.perfect || ev.broken ? 0.14 : 0.08);
      return arrowStopped(scene, world, ev.target, ev.at, ev);
    }
    if (ev.perfect) {
      shake(scene, 0.14);
      parried(scene, world, ev.target, ev.by, "perfect");
      return;
    }
    shake(scene, ev.broken ? 0.16 : 0.08);
    clash(scene, world, ev.by, ev.target);
  },
  parry(scene, ev, world) {
    const heat = ev.clash ? 0 : rallyHeat(scene);
    shake(scene, ev.grind ? 0.2 : 0.14 + 0.025 * heat);
    if (!ev.clash) react(scene, ev.by, "parry", PARRY_TIME);
    if (!ev.clash) return parried(scene, world, ev.by, ev.target, "parry", heat);
    if (ev.grind) return grinding(scene, world, ev.by, ev.target);
    clash(scene, world, ev.by, ev.target, "clash");
    clash(scene, world, ev.target, ev.by, "clash");
  },
  meet(scene, ev, world) {
    shake(scene, ev.partial ? 0.1 : 0.15);
    react(scene, ev.by, "parry", PARRY_TIME);
    metBeast(scene, world, ev.by, ev.target, ev.partial);
  },
  beatenAside(scene, ev, world) {
    shake(scene, 0.03);
    glancedOff(scene, world, ev.by, ev.target);
  },
  guardBreak(scene, ev, world) {
    shake(scene, 0.22);
    guardBroken(scene, world, null, ev.target);
  },
  skill({ skills: { bursts } }, ev) {
    if (ev.form === "nova") bursts.nova(ev.elements, ev.at, ev.radiusM ?? 1);
    else if (ev.form === "self") bursts.self(ev.elements, ev.at);
    else if (ev.form === "imbue") bursts.imbue(ev.elements, ev.at);
  },
};

type Painted = { fight: Fight; hand: Hand | null } | null;

interface Peer {
  look: PlayerLook<StandardMaterial>;
  painted: Painted;
}

type Drawn<K extends string> = Map<Entity, { kind: K; state: unknown }>;

function drawEntities<K extends string, Scene>(
  visuals: Record<K, AnyVisual<Scene>>, scene: Scene, world: World, drawn: Drawn<K>, kinds: Map<Entity, K>, dt: number,
): void {
  for (const [e, kind] of kinds) {
    let d = drawn.get(e);
    if (!d) drawn.set(e, d = { kind, state: visuals[kind].spawn(scene, world, e) });
    visuals[kind].frame(d.state, world, e, dt);
  }
  for (const [e, d] of drawn) {
    if (kinds.has(e)) continue;
    visuals[d.kind].dispose(d.state);
    drawn.delete(e);
  }
}

export interface DrawnState {
  look(): Look | null;
  /** What the player wears, as others see it: the same object until it changes. */
  worn(): WornGear;
  battle: BattleContext;
  overworld: OverworldState;
}

export interface Drawing {
  show(mode: Mode | null): void;
  /**
   * `covered`: the title is still over the world (see OverworldStage.frame), or into a fight, the screen held black
   * while the arena readies its shaders (drawn only once they're ready).
   */
  frame(dt: number, covered?: boolean): void;
  /** Out of the arena, or its shaders readied for the fight it shows. */
  arenaReady(): boolean;
  /** The overworld's ground round the player is all built. */
  groundBuilt(): boolean;
  setDayClock(change: DayChange): void;
}

export function createDrawing(canvas: HTMLCanvasElement, overlayCanvas: HTMLCanvasElement, from: DrawnState): Drawing {
  const engine = new Engine(canvas, true);
  window.addEventListener("resize", () => engine.resize());
  const arena = createBattleScene(engine, from.battle);
  // Dev only: the arena's scene for browser measurements (frame times, blade paths).
  if (import.meta.env.DEV) Object.assign(window, { arenaScene: arena.scene });
  const overworld = createOverworldScene(engine, from.overworld, from.worn);
  const stage = arenaStage(arena);
  const overlay = arenaOverlay(arena, overlayCanvas);
  const land = overworldStage(overworld);
  const frames = { chibi: overworld.materials.player, battle: arena.materials.player };
  const playerLook = new PlayerLook(frames, redrawSprite);
  const newPeer = (i: number | string): Peer =>
    ({ look: new PlayerLook({ battle: playerFrames(arena.scene, `peer${i}`) }, redrawSprite), painted: null });
  // In order among the other players, kept between fights: making materials as a fight starts would slow it.
  const peers = [newPeer(0)];
  const npcPeers = new Map<NpcId, Peer>();
  const fighters: Drawn<VisualKind> = new Map();
  const walkers: Drawn<OverworldActorData["kind"]> = new Map();
  let fired = new FiredEffects();
  let shown: Mode | null = null;
  let fresh = false, coveredFrames = 0;
  let worn: Look | null = null, wornGear: WornGear | null = null;
  let painted: Painted = null;
  let drawnFight: Fight | null = null;
  const warmer = new ShaderWarmer();
  let warmDue = false;

  const paintHeld = (look: Pick<PlayerLook<unknown>, "hold" | "finish">, was: Painted, fight: Fight, e: Entity) => {
    const { hands } = fight.world.require(e, Wielder);
    const hand = weaponHandIn(hands);
    // A 3D person shows none of the sprite's frames, and painting them all stalls a switch of hands.
    if (fight === was?.fight && (hand === was.hand || arena.pixel.player3d)) return was;
    look.hold(hand);
    look.finish();
    return { fight, hand } as Painted;
  };

  /** The chibi is painted at once, the arena's frames bit by bit, and all of them before a fight shows. */
  const paintPlayer = () => {
    const look = from.look(), gear = from.worn();
    if (look && (look !== worn || gear !== wornGear)) playerLook.wear(worn = look, wornGear = gear);
    const fight = from.battle.fight;
    const me = fight?.players.find((e) => fight.world.has(e, LocalPlayer));
    arena.looks.clear();
    if (!fight || me === undefined) return;
    painted = paintHeld(playerLook, painted, fight, me);
    arena.looks.set(me, playerLook);
    fight.players.filter((e) => e !== me).forEach((e, i) => {
      const who = from.battle.who[fight.players.indexOf(e)];
      if (!who) return;
      const peer = peers[i] ??= newPeer(i);
      peer.look.wear(PLAYER_LOOK);
      peer.painted = paintHeld(peer.look, peer.painted, fight, e);
      arena.looks.set(e, peer.look);
    });
    for (const e of fight.enemies) {
      const npc = ENEMY_LOOKS[fight.world.require(e, Enemy).def.id].npc;
      if (!npc) continue;
      let peer = npcPeers.get(npc);
      if (!peer) npcPeers.set(npc, peer = newPeer(`-${npc}`));
      peer.look.wear(NPC_LOOKS[npc].look);
      peer.painted = paintHeld(peer.look, peer.painted, fight, e);
      arena.looks.set(e, peer.look);
    }
  };

  const fightTheme = (): Theme => {
    const { map, world, player } = from.overworld, at = world.get(player, OverworldPos);
    return map && at ? regionAt(map, at.x, at.z).theme : "grass-field";
  };

  const drawArena = (dt: number, covered: boolean) => {
    const fight = from.battle.fight;
    if (fight !== drawnFight) {
      for (const d of fighters.values()) VISUALS[d.kind].dispose(d.state);
      fighters.clear();
      arena.skills.clear();
      arena.numbers.length = 0;
      fired = new FiredEffects();
      if (fight) stage.newFight(fight, fightTheme());
      drawnFight = fight;
      warmDue = fight !== null;
    }
    if (fight) {
      const { world } = fight, kinds = new Map<Entity, VisualKind>();
      for (const type of [Player, Enemy, SkillObject, Projectile]) {
        for (const [e] of world.query(type)) {
          const kind = kindOf(world, e);
          if (kind) kinds.set(e, kind);
        }
      }
      for (const { event } of fired.take(from.battle.events)) {
        (EFFECTS[event.type] as ((scene: ArenaScene, ev: FightEvent, world: World) => void) | undefined)
          ?.(arena, event, world);
      }
      drawEntities(VISUALS, arena, world, fighters, kinds, dt);
      stage.frame(dt);
      arena.skills.tick(dt);
    }
    land.warm();
    if (warmDue) warmer.reset(warmParts(arena.scene));
    warmDue = false;
    if (covered && !warmer.step(WARM_BUDGET_MS)) return;
    arena.scene.render();
  };

  const drawOverworld = (dt: number, covered: boolean) => {
    const { world } = from.overworld, kinds = new Map<Entity, OverworldActorData["kind"]>();
    for (const [e, actor] of world.query(OverworldActor)) kinds.set(e, actor.kind);
    land.frame(dt, fresh, covered);
    overworld.spread = spreadPlayers(from.overworld, overworld.yawRad);
    drawEntities(WALKERS, overworld, world, walkers, kinds, dt);
    fresh = false;
    // Under the title it's unseen: drawn every other frame (enough to ready its shaders), leaving time to build.
    coveredFrames = covered ? coveredFrames + 1 : 0;
    if (coveredFrames % COVERED_DRAW_EVERY !== 0) return;
    overworld.scene.render();
  };

  return {
    setDayClock,
    show(mode) {
      if (mode === "overworld" && shown !== "overworld") fresh = true;
      shown = mode;
    },
    groundBuilt: land.groundBuilt,
    arenaReady: () => shown !== "battle" || warmer.done,
    frame(dt, covered = false) {
      const scalingLevel = shown === "battle" ? renderScale(arena.pixel, canvas.clientHeight) : 1;
      if (engine.getHardwareScalingLevel() !== scalingLevel) {
        engine.setHardwareScalingLevel(scalingLevel);
        canvas.style.imageRendering = scalingLevel > 1 ? "pixelated" : "";
      }
      engine.beginFrame();
      paintPlayer();
      if (shown === "battle") drawArena(dt, covered);
      else if (shown === "overworld") drawOverworld(dt, covered);
      overlay.frame(shown === "battle" ? from.battle.fight?.world ?? null : null, dt);
      engine.endFrame();
    },
  };
}
