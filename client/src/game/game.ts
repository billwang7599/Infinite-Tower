import { Player, useSteps, type Cheat, type EnemyId, type ServerMsgOf } from "@infinite-tower/shared";
import { LocalPlayer } from "../modes/components.js";
import type { Audio } from "../audio/audio.js";
import type { Battle } from "../modes/battle/battle.js";
import type { Actions } from "../core/actions.js";
import type { Overworld } from "../modes/overworld/overworld.js";
import type { Joined, Net } from "../net/net.js";
import { restoreSettings, syncSettings, type Settings } from "../settings/settings.js";
import { say } from "../ui/notifications/say.js";
import { applySavedCheats } from "../ui/screens/admin/admin.js";
import { applySavedPace } from "../ui/screens/admin/pace.js";
import { NO_CHANT } from "../ui/skills/chant.js";
import { needsPointer, whoHasTheKeys, type GameRequests, type UiState } from "../ui/state.js";
import { quality, type Drawing } from "../visuals/visuals.js";
import { addJoiner } from "./addJoiner.js";
import { exposeDebugHandles } from "./debug.js";
import { battleSettled, startBattleWait, type BattleWait } from "./battleWait.js";
import { Faces, loadPicture } from "./faces.js";
import { groundSettled } from "./groundWait.js";
import { hear } from "./hear.js";
import { createRequests, type Session } from "./requests.js";
import { startTransition, stepTransition, type Mode, type Transition } from "./transition.js";

/** A stalled tab's first frame back counts as this long at most, so it doesn't make a huge step. */
const MAX_FRAME_TIME = 0.1;

export interface Game extends GameRequests {
  /** null outside a session. */
  mode(): Mode | null;
  /** On a connection the server has welcomed. */
  join(joined: Joined): void;
  /** Once the ground round the player is built (groundWait.ts); until then the world is drawn as covered. */
  groundReady(): Promise<void>;
  leave(): void;
}

interface GameParts {
  drawing: Drawing;
  audio: Audio;
  actions: Actions;
  ui: UiState;
  settings: Settings;
  battle: Battle;
  overworld: Overworld;
}

export function createGame({ drawing, audio, actions, ui, settings, battle, overworld }: GameParts): Game {
  const faces = new Faces(loadPicture);
  let mode: Mode | null = null;
  let net: Net | null = null;
  let stopSync = () => {};
  let transition: Transition | null = null;
  /** The fight being flashed into. */
  let encounter: ServerMsgOf<"encounter"> | null = null;
  /** Held while the player is still in the arena, for where they come back and what they're told. */
  let result: ServerMsgOf<"battleResult"> | null = null;
  /** Who won is told once per fight: as the result shows, or on leaving before it does. */
  let decidedTold = false;
  /** A resync can replay a use onto a later step; two can't end within the second's use time, so it's told once. */
  let lastUsedStep = -Infinity;
  /** Waiting for the ground before the title lets go: since when (ms), and who's waiting. */
  let groundWait: { sinceMs: number; resolve: () => void } | null = null;
  /** Into a fight, held black after the switch until the arena is ready (battleWait.ts). */
  let battleWait: BattleWait | null = null;

  /**
   * The game only gets input during a session with no screen over it (not even the title, still clearing off the
   * world, nor the open bag), and holds the mouse captured only then.
   */
  const updateInput = () => actions.setLayers(whoHasTheKeys(ui, mode), needsPointer(ui));
  for (const store of ui.keyStores) store.subscribe(updateInput);
  settings.graphics.subscribe(() => quality.choose(settings.graphics.get().quality));
  updateInput();
  ui.dialogue.subscribe(() => {
    const { open, npc } = ui.dialogue.get();
    overworld.talkTo(open ? npc : null);
  });

  const setMode = (next: Mode | null) => {
    mode = next;
    ui.closePanel();
    ui.leaveArena.set({ asking: false });
    ui.closeDialogue();
    ui.closeQuestbook();
    ui.chant.set(NO_CHANT);
    ui.screen.set({ mode: next });
    drawing.show(next);
    updateInput();
  };

  const enterBattle = (msg: ServerMsgOf<"encounter">) => {
    if (!net) return;
    result = null;
    decidedTold = false;
    lastUsedStep = -Infinity;
    battle.start(msg, net);
    say(ui.notifications, { kind: "fightStarted" });
    setMode("battle");
  };

  const enterOverworld = () => {
    battle.end();
    net?.send({ t: "leaveBattle" });
    if (result) {
      overworld.backFromBattle(result.me, !result.won);
      ui.skills.set({ book: result.skillbook });
      tellDecided();
      say(ui.notifications, { kind: "battleResult", outcome: result });
      result = null;
    }
    setMode("overworld");
  };

  const tellDecided = () => {
    if (!result || decidedTold) return;
    decidedTold = true;
    say(ui.notifications, { kind: "fightDecided", outcome: result });
  };

  let frameRequest = 0, lastFrameMs = 0;
  const loop = (atMs: number) => {
    // Auto quality judges only steady play: not a fade or the title (a scene being built), nor a hidden tab.
    quality.frame(atMs - lastFrameMs, transition !== null || groundWait !== null || document.hidden);
    const frameMs = Math.max(0, atMs - lastFrameMs);
    frame(Math.min(frameMs / 1000, MAX_FRAME_TIME), frameMs);
    lastFrameMs = atMs;
    frameRequest = requestAnimationFrame(loop);
  };

  const frame = (dt: number, frameMs: number) => {
    if (transition) {
      // Judged on the frame just gone: the arena ready and drawn quickly through it.
      if (battleWait && battleSettled(battleWait, drawing.arenaReady(), frameMs)) {
        battleWait = null;
        // The fade begins: a fresh fight begins with it, so it runs only once it can be seen.
        battle.open();
      }
      const fade = stepTransition(transition, dt, battleWait !== null);
      ui.screen.set({ fadeColor: fade.color, fadeOpacity: fade.opacity });
      if (fade.swapNow) {
        if (transition.to === "overworld") enterOverworld();
        else if (encounter) {
          enterBattle(encounter);
          encounter = null;
          battleWait = startBattleWait();
        }
      }
      if (fade.done) transition = null;
    }
    if (mode === "overworld") {
      overworld.update(dt, transition !== null);
      faces.near(overworld.state.map?.npcs ?? [], overworld.state.playerFrom);
    } else if (mode === "battle") {
      battle.update(dt);
      if (ui.battle.get().showResult) tellDecided();
      for (const { step, event } of battle.ctx.events) {
        if (event.type !== "used" || step - lastUsedStep < useSteps(event.item)) continue;
        const fight = battle.ctx.fight;
        if (!fight?.world.has(event.player, LocalPlayer)) continue;
        lastUsedStep = step;
        say(ui.notifications, { kind: "itemUsed", item: event.item });
        const { core } = fight.world.require(event.player, Player);
        if (event.brokeThrough) say(ui.notifications, { kind: "breakthrough", core });
      }
    }
    drawing.frame(dt, groundWait !== null || battleWait !== null);
    if (groundWait && groundSettled(drawing.groundBuilt(), (performance.now() - groundWait.sinceMs) / 1000, mode)) {
      groundWait.resolve();
      groundWait = null;
    }
    audio.frame(mode);
  };

  const session: Session = { mode: () => mode, switching: () => transition !== null, net: () => net };
  return {
    ...createRequests(session, { ui, audio, battle, overworld }),
    mode: () => mode,
    setDayClock: drawing.setDayClock,
    leaveBattle(sure = false) {
      if (mode !== "battle" || transition || !result) return;
      if (!sure && battle.ctx.drops.length > 0) ui.leaveArena.set({ asking: true });
      else transition = startTransition("overworld");
    },
    join(joined) {
      audio.unlock();
      net = joined.net;
      restoreSettings(settings, joined.welcome.settings);
      stopSync = syncSettings(settings, net);
      net.onPing((ms) => ui.ping.set({ ms }));
      overworld.join(joined);
      net.on("encounter", (msg) => {
        ui.challenge.set({ from: null });
        encounter = msg;
        transition = startTransition("battle");
      });
      net.on("battleJoined", ({ player }) => {
        // Still flashing in: the fight is built with them in it.
        if (encounter) addJoiner(encounter.setup, player);
        if (player.who) say(ui.notifications, { kind: "joinedYou", who: player.who.name });
      });
      hear(joined, ui, faces);
      net.on("battleResult", (msg) => {
        result = msg;
        battle.onResult(msg);
      });
      net.on("arenaClosed", () => {
        if (mode === "battle" && !transition) transition = startTransition("overworld");
      });
      setMode("overworld");
      if (import.meta.env.DEV && joined.welcome.cheats) {
        const to = {
          storage: localStorage, admin: ui.admin, send: (cheat: Cheat) => joined.net.send({ t: "cheat", cheat }),
          setDayClock: drawing.setDayClock,
        };
        applySavedCheats(to);
        applySavedPace(to, location.search);
      }
      lastFrameMs = performance.now();
      frameRequest = requestAnimationFrame(loop);
      exposeDebugHandles({
        battle, overworld, ui, settings, audio, mode: () => mode, setDayClock: drawing.setDayClock,
        encounter: (enemy: EnemyId = "wild-boar", count = 1) =>
          net?.send({ t: "cheat", cheat: { kind: "encounter", enemy, count } }),
      });
    },
    groundReady() {
      return new Promise<void>((resolve) => { groundWait = { sinceMs: performance.now(), resolve }; });
    },
    leave() {
      if (!net) return;
      stopSync();
      stopSync = () => {};
      cancelAnimationFrame(frameRequest);
      groundWait?.resolve();
      groundWait = null;
      audio.frame(null);
      net.close();
      net = null;
      if (mode === "battle") battle.end();
      transition = encounter = result = battleWait = null;
      overworld.leave();
      ui.resetSession();
      setMode(null);
    },
  };
}

