import {
  Body, Enemy, Health, heldIn, inView, Player, roundTo, Stamina, STATUS_DEFS, Statuses, Wielder,
  type Entity, type HealthData, type StatusOn, type World,
} from "@infinite-tower/shared";
import type { Fight, FightState } from "@infinite-tower/shared/fight";
import { LocalPlayer } from "../components.js";
import type { BattleHudState, StatusIcon } from "../../ui/state.js";
import type { Store } from "../../ui/store.js";
import { AFTER_FIGHT_BANNER_TIME, resultShown, type BattleContext } from "./context.js";
import type { Stun } from "./stun.js";

/** Writes every frame; the store drops unchanged values, so React only re-renders on real changes. */
export function hudSystem(ctx: BattleContext, hud: Store<BattleHudState>): (fight: Fight) => void {
  let shown: Entity | undefined;
  return ({ world, duel, players, yieldAt }) => {
    const { outcome, afterFightMs } = ctx;
    const afterFight = afterFightMs !== null && resultShown(outcome);
    const patch: Partial<BattleHudState> = {
      result: outcome.state,
      showResult: resultShown(outcome) && !(afterFight && outcome.stateTime > AFTER_FIGHT_BANNER_TIME),
      afterFight,
      arenaSecondsLeft: afterFight ? Math.max(0, Math.ceil(afterFightMs / 1000 - outcome.stateTime)) : 0,
      interaction: null,
    };

    const me = world.first(LocalPlayer, Health, Stamina, Player, Wielder, Body);
    if (me) {
      patch.hpFraction = fraction(me[2].hp, me[2].max);
      patch.hp = Math.ceil(me[2].hp);
      patch.hpMax = Math.round(me[2].max);
      patch.statuses = iconsOf(world, me[0], hud.get().statuses, ctx.stun);
      patch.staminaFraction = fraction(me[3].value, me[3].max);
      patch.staminaWorn = fraction(me[2].wear, me[3].max);
      patch.stunned = me[2].hitstun > 0;
      patch.skillbookInHand = heldIn(me[5].hands, "skillbook") !== null;
      patch.brokenOff = me[4].brokenOff;
      patch.writingPage = me[4].writing?.page ?? null;
      patch.carried = me[4].gear;
      patch.using = me[4].using?.at ?? null;
      patch.core = me[4].core;
      const facing = { x: Math.sin(ctx.view.yaw), z: Math.cos(ctx.view.yaw) };
      patch.interaction = afterFight && inView(me[6].pos, facing, ctx.drops) !== null ? "openPile" : null;
    }

    if (!duel) shown = shownFoe(world, ctx.lock, shown);
    const rival = duel ? players.findIndex((e) => !world.has(e, LocalPlayer)) : -1;
    const foe = duel ? players[rival] : shown;
    const foeHealth = foe === undefined ? undefined : world.require(foe, Health);
    patch.duel = duel;
    patch.spar = yieldAt > 0;
    patch.enemyAlive = foeBarShown(outcome.state, foeHealth);
    if (foeHealth) {
      patch.enemyName = (duel ? ctx.who[rival]?.name : world.require(foe!, Enemy).def.name) ?? "";
      patch.enemyHpFraction = fraction(foeHealth.hp, foeHealth.max);
      patch.enemyWorn = foeWorn(world, foe!);
      patch.enemyStatuses = iconsOf(world, foe!, hud.get().enemyStatuses);
    }
    hud.set(patch);
  };
}

/** How worn the foe's guard is, 0..1: its poise lost, or a rival player's stamina held by wear (wear.ts). */
export function foeWorn(world: World, foe: Entity): number {
  const enemy = world.get(foe, Enemy), stamina = world.get(foe, Stamina);
  if (enemy) return enemy.def.poise > 0 ? fraction(Math.max(0, enemy.def.poise - enemy.poise), enemy.def.poise) : 0;
  return stamina ? fraction(world.require(foe, Health).wear, stamina.max) : 0;
}

/** The foe's bar shows while the foe stands and the fight goes on; once decided (won or lost), it fades. */
export const foeBarShown = (state: FightState, health: HealthData | undefined): boolean =>
  state === "fighting" && health !== undefined && health.hp > health.floor;

const isFoe = (world: World, e: Entity | null | undefined): e is Entity =>
  e != null && world.isAlive(e) && world.has(e, Enemy) && world.has(e, Health);

// With no lock (every foe down), the bar stays on the one last shown.
export const shownFoe = (world: World, lock: Entity | null, last: Entity | undefined): Entity | undefined =>
  isFoe(world, lock) ? lock : isFoe(world, last) ? last : world.first(Enemy, Health)?.[0];

/** 0..1, rounded to 0.1% so changes too small to see don't re-render the HUD. */
const fraction = (value: number, max: number) => roundTo(value / max, 3);

const iconsOf = (world: World, e: Entity, last: readonly StatusIcon[], stun?: Stun) =>
  statusIcons(world.get(e, Statuses)?.on ?? [], last, stun);

export function statusIcons(
  on: readonly StatusOn[], last: readonly StatusIcon[], stun?: Stun,
): readonly StatusIcon[] {
  const icons = on.map(({ status, left, time, stacks }): StatusIcon => ({
    status, harmful: STATUS_DEFS[status].harmful, stacks,
    secondsLeft: left === null ? null : Math.ceil(left),
    shareLeft: left === null || !time ? 1 : roundTo(left / time, 2),
  }));
  icons.sort((a, b) => Number(a.harmful) - Number(b.harmful));
  if (stun && stun.left > 0) {
    icons.push({
      status: "stunned", harmful: true, stacks: 1, secondsLeft: Math.ceil(stun.left * 10) / 10,
      shareLeft: roundTo(stun.left / stun.of, 2),
    });
  }
  const same = icons.length === last.length && icons.every((icon, i) => {
    const was = last[i]!;
    return icon.status === was.status && icon.stacks === was.stacks && icon.secondsLeft === was.secondsLeft
      && icon.shareLeft === was.shareLeft;
  });
  return same ? last : icons;
}
