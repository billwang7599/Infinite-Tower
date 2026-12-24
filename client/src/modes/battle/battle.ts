import {
  Body, copyInput, Fighter, Health, IDLE_INPUT, Player, sameSkill, type ServerMsgOf, type Skill,
  type Vec3, type Word,
} from "@infinite-tower/shared";
import { Fight } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../components.js";
import type { Actions } from "../../core/actions.js";
import type { Net } from "../../net/net.js";
import type { Settings } from "../../settings/settings.js";
import type { ChantState } from "../../ui/skills/chant.js";
import type { BattleHudState, PanelState, SkillsState } from "../../ui/state.js";
import type { Store } from "../../ui/store.js";
import { arenaCamera, cameraTuning } from "./camera.js";
import { Blend, resultShown, type BattleContext, type Correction } from "./context.js";
import { hudSystem } from "./hud.js";
import { freeCamera, playerAim } from "./aim.js";
import { pickedWay, readPlayerInput } from "./input.js";
import { closestFoe, livingFoes, lockYaw, steerLock } from "./lock.js";
import { followStun, noStun } from "./stun.js";
import { FightSync } from "./sync.js";

const HOTBAR = ["skill1", "skill2", "skill3", "skill4"] as const;

/** Where the camera looks as each fight starts. */
const START_VIEW = { yaw: 0, pitch: 0.32 } as const;
const START_WAY = "tb";

export interface Battle {
  ctx: BattleContext;
  /** A fresh fight is held (not run, nothing sent: the server waits) until `open`; one already running isn't. */
  start(encounter: ServerMsgOf<"encounter">, net: Pick<Net, "send" | "on">): void;
  /** The player can see the arena: a held fight begins. */
  open(): void;
  /** battleResult: now the result shows. */
  onResult(result: ServerMsgOf<"battleResult">): void;
  /** Leaving the arena: the fight's copy is dropped. */
  end(): void;
  update(dt: number): void;
}

interface BattleOptions {
  actions: Actions;
  settings: Settings;
  hud: Store<BattleHudState>;
  skills: Store<SkillsState>;
  chant: Store<ChantState>;
  panel: Store<PanelState>;
  onLeave: () => void;
}

export function createBattle(opts: BattleOptions): Battle {
  const { actions, settings } = opts;
  const tuning = cameraTuning(import.meta.env?.DEV ? location.search : "");
  const ctx: BattleContext = {
    polled: actions.poll(), actions, settings,
    view: { ...START_VIEW, fovRad: tuning.fovRad, eye: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 } },
    blend: new Blend(),
    lock: null,
    freeCamera: null,
    way: START_WAY,
    stun: noStun(),
    who: [],
    fight: null,
    sync: null,
    outcome: { state: "fighting", stateTime: 0 },
    afterFightMs: null,
    drops: [],
    events: [],
    corrections: [],
    casts: [],
    writes: [],
    gearMoves: [],
    uses: [],
  };
  const camera = arenaCamera(ctx, tuning);
  const hud = hudSystem(ctx, opts.hud);
  /** Syncs land between frames; the next frame's `corrections` are theirs. */
  let corrected: Correction[] = [];
  let unsubscribe: (() => void)[] = [];
  /** A fresh fight not yet shown: the server starts it on the first input, so none goes until the player sees it. */
  let held = false;
  /** A fresh fight with several players: once shown, it waits for the server to say all are there. */
  let waitsForAll = false;

  const input = copyInput(IDLE_INPUT);
  let casting: Skill | null = null;
  let sentWords: readonly Word[] = [];
  let wordsDue: readonly Word[] | null = null;
  /** The fight's steps due this frame, with the keys as they are now. */
  const runFight = (fight: Fight, sync: FightSync) => {
    // None due (held back: ahead of the server's clock): the keys wait, so a tap isn't lost.
    const steps = sync.pace.stepsDue(fight.steps);
    ctx.blend.alpha = sync.pace.alpha;
    if (steps === 0) return;
    ctx.polled = actions.poll();
    if (ctx.polled.pressed.includes("leave") && resultShown(ctx.outcome)) opts.onLeave();
    const [localPlayer, , { pos: me }, { book }] = fight.world.first(LocalPlayer, Body, Player)!;
    for (const action of ctx.polled.pressed) {
      const written = book[HOTBAR.indexOf(action as (typeof HOTBAR)[number])];
      if (written) ctx.casts.push(written);
    }
    const foes = livingFoes(fight), free = freeCamera(ctx.polled, fight.world, localPlayer);
    actions.setFreeLook(free === "aim");
    const steer = { pressed: ctx.polled.pressed, free: free !== null, wasFree: ctx.freeCamera !== null };
    ctx.lock = steerLock(ctx.lock, steer, foes, ctx.view, me);
    ctx.freeCamera = free;
    ctx.way = pickedWay(ctx.polled, ctx.way);
    const { world } = fight;
    const aimed = foes.map(({ e }) => ({ e, body: world.require(e, Body), fighter: world.require(e, Fighter) }));
    const { walkYaw, aim, locked } = playerAim(ctx, aimed, me, fight.arena.radius);
    readPlayerInput(ctx.polled, walkYaw, ctx.way, input, aim);
    const last = casting;
    input.castHeld = last !== null && HOTBAR.some((key, i) => {
      const page = book[i];
      return ctx.polled.held.has(key) && page && sameSkill(page, last);
    });
    input.cast = last ? null : ctx.casts.shift() ?? null;
    casting = input.castHeld ? last : input.cast;
    input.locked = locked === null ? null : fight.targets.indexOf(locked);
    input.write = input.write ? null : ctx.writes.shift() ?? null;
    const { open, words } = opts.chant.get();
    input.chant = open;
    if (words !== sentWords) wordsDue = sentWords = words;
    input.chantWords = input.chantWords ? null : wordsDue;
    if (input.chantWords) wordsDue = null;
    input.bag = opts.panel.get().open === "inventory";
    input.gear = input.gear ? null : ctx.gearMoves.shift() ?? null;
    input.use = input.use ? null : ctx.uses.shift() ?? null;
    for (let i = 0; i < steps; i++) {
      ctx.blend.keep(world, [...fight.players, ...fight.enemies]);
      sync.advance(input);
    }
    sync.flush();
    opts.skills.set({ book: fight.world.first(LocalPlayer, Player)![2].book });
  };

  /** Every fighter's position, to ease the drawings over a correction. */
  const positions = (fight: Fight): Vec3[] =>
    [...fight.players, ...fight.enemies].map((e) => ({ ...fight.world.require(e, Body).pos }));

  return {
    ctx,
    start({ setup, seat, joined }, net) {
      ctx.fight?.dispose();
      for (const off of unsubscribe) off();
      ctx.casts = [];
      ctx.writes = [];
      ctx.gearMoves = [];
      ctx.uses = [];
      corrected = [];
      ctx.blend.clear();
      sentWords = opts.chant.get().words;
      wordsDue = null;
      const fight = new Fight(setup);
      fight.world.add(fight.players[seat]!, LocalPlayer, true);
      ctx.fight = fight;
      const sync = new FightSync(fight, seat, (msg) => net.send(msg));
      ctx.sync = sync;
      const correcting = (load: () => void) => {
        const before = positions(fight);
        load();
        const after = positions(fight);
        [...fight.players, ...fight.enemies].forEach((e, i) => {
          const was = before[i], pos = after[i]!;
          if (!was) return;
          const moved = { x: pos.x - was.x, y: pos.y - was.y, z: pos.z - was.z };
          corrected.push({ e, moved });
          ctx.blend.moved(e, moved);
        });
      };
      unsubscribe = [
        net.on("battleHash", (msg) => sync.onHash(msg)),
        net.on("battleSync", (msg) => correcting(() => sync.onSync(msg))),
        net.on("battleInputs", (msg) => correcting(() => sync.onInputs(msg))),
        net.on("battleJoined", ({ player }) => {
          sync.onJoined(player);
          ctx.who.push(player.who);
        }),
        net.on("arenaDrops", ({ piles }) => {
          ctx.drops = piles;
        }),
      ];
      // Taken by another join on the way in, it's out of date: the server's fight is asked for instead.
      if (joined && joined.fight.players.length === fight.players.length) {
        sync.onSync({ t: "battleSync", step: joined.step, fight: joined.fight, lateSteps: 0, heardStep: joined.step });
      }
      ctx.who = setup.players.map((p) => p.who);
      ctx.outcome = sync.outcome;
      ctx.afterFightMs = null;
      ctx.drops = [];
      const me = fight.world.require(fight.players[seat]!, Body).pos, foes = livingFoes(fight);
      ctx.lock = closestFoe(foes, me);
      ctx.freeCamera = null;
      ctx.way = START_WAY;
      ctx.stun = noStun();
      const target = foes.find((f) => f.e === ctx.lock)?.pos;
      Object.assign(ctx.view, START_VIEW, { yaw: (target && lockYaw(me, target)) ?? START_VIEW.yaw });
      ctx.polled = actions.poll();
      held = !joined;
      waitsForAll = held && setup.players.length > 1;
      // The last fight's result off the HUD before it shows again (its systems write it from the next frame on).
      opts.hud.set({ result: "fighting", showResult: false });
    },
    open() {
      if (!held) return;
      held = false;
      if (waitsForAll && ctx.sync && !ctx.sync.begun) ctx.sync.here();
    },
    onResult({ won, afterFightMs }) {
      ctx.afterFightMs = afterFightMs;
      ctx.sync?.onResult(won, afterFightMs !== null);
    },
    end() {
      for (const off of unsubscribe) off();
      unsubscribe = [];
      ctx.fight?.dispose();
      ctx.fight = null;
      ctx.sync = null;
      ctx.lock = null;
      ctx.drops = [];
      corrected = [];
      ctx.blend.clear();
    },
    update(dt) {
      ctx.corrections = corrected;
      corrected = [];
      const { fight, sync } = ctx;
      if (!fight || !sync) {
        ctx.events = [];
        return;
      }
      // Held (or waiting for the others), keys are dropped: they were pressed at nothing yet.
      if (held || (waitsForAll && !sync.begun)) ctx.polled = actions.poll();
      else runFight(fight, sync);
      ctx.events = sync.events.splice(0);
      const health = fight.world.first(LocalPlayer, Health)?.[2];
      followStun(ctx.stun, health && health.hp > 0 ? health.hitstun : 0, dt);
      camera(fight, dt);
      hud(fight);
    },
  };
}
