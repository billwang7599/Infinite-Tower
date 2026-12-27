import assert from "node:assert/strict";
import { before, describe, mock, test } from "node:test";
import {
  BASE_STATS, emptyBag, FIXED_DT, maxHpOf, newCore, packFor, staminaMaxOf, type ClientMsg, type EnemyDef,
  type ServerMsg, type ServerMsgOf,
} from "@infinite-tower/shared";
import { ENEMY_START_YAW, Fight, initPhysics, type FightSetup } from "@infinite-tower/shared/fight";
import { Actions } from "../../../src/core/actions.js";
import { Keyboard } from "../../../src/core/keyboard.js";
import { Mouse } from "../../../src/core/mouse.js";
import { createBattle } from "../../../src/modes/battle/battle.js";
import { KeyBindings } from "../../../src/settings/bindings.js";
import { MouseSettings } from "../../../src/settings/mouse.js";
import { createSettings } from "../../../src/settings/settings.js";
import { UiState } from "../../../src/ui/state.js";
import { armed } from "../../fixtures/armed.js";
import { fakePointerLock } from "../../fixtures/pointer-lock.js";

before(() => initPhysics());

type MsgType = ServerMsg["t"];

const STEP_MS = FIXED_DT * 1000;
const STATS = { ...BASE_STATS, healthRegen: 0 };
const STANDER: EnemyDef = {
  id: "wild-boar", name: "Stander", maxHp: 100, stats: STATS, radius: 0.85, walkSpeed: 0, turnRate: 3,
  poise: 1000, poiseRegen: 0, staggerTime: 1, attacks: {},
};
const SETUP: FightSetup = {
  arena: { radius: 16, theme: "grass-field", place: { x: 0, z: 0, turnRad: 0 } },
  players: [{
    at: { x: 0, y: 0.05, z: -4 }, vitals: { hp: maxHpOf(STATS), stamina: staminaMaxOf(STATS) }, stats: STATS,
    core: newCore(), burden: "light",
    gear: { bag: emptyBag(), pack: packFor(null), quiver: packFor(null), equipment: armed() }, book: [],
  }],
  enemies: [{ def: STANDER, at: { x: 0, y: 0.05, z: 8 }, yaw: ENEMY_START_YAW }],
};

/** The real battle on real keys (fake window), a fake net and a fake clock: `frames(n)` runs n 60 Hz frames. */
function arena() {
  let nowMs = 1000;
  mock.method(performance, "now", () => nowMs);
  const { win, doc, canvas } = fakePointerLock();
  const mouse = new Mouse(canvas as unknown as HTMLCanvasElement, doc as unknown as Document, win);
  mouse.locked = true;
  const actions = new Actions(new KeyBindings(), new Keyboard(win), mouse, new MouseSettings());
  actions.setLayers(["battle"]);
  const ui = new UiState();
  const battle = createBattle({
    actions, settings: createSettings(), hud: ui.battle, skills: ui.skills, chant: ui.chant, panel: ui.panel,
    onLeave: () => {},
  });
  const sent: ClientMsg[] = [];
  const handlers = new Map<string, (msg: never) => void>();
  const net = {
    send: (msg: ClientMsg) => void sent.push(msg),
    on<T extends MsgType>(type: T, fn: (msg: ServerMsgOf<T>) => void) {
      handlers.set(type, fn as (msg: never) => void);
      return () => handlers.delete(type);
    },
  };
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) {
      battle.update(FIXED_DT);
      nowMs += STEP_MS;
    }
  };
  const tell = (msg: ServerMsg) => (handlers.get(msg.t) as (m: ServerMsg) => void)(msg);
  const press = (code: string) => {
    win.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat: false }));
    win.dispatchEvent(Object.assign(new Event("keyup"), { code }));
  };
  const inputs = () => sent.flatMap((m) => (m.t === "battleInput" ? [m] : []));
  const encounter = (joined?: ServerMsgOf<"encounter">["joined"], setup = SETUP): ServerMsgOf<"encounter"> =>
    ({ t: "encounter", source: null, me: { x: 0, z: 0 }, seat: 0, setup, ...(joined ? { joined } : {}) });
  return {
    battle, net, sent, frames, tell, press, inputs, encounter, steps: () => battle.ctx.fight!.steps,
    stall: (ms: number) => void (nowMs += ms),
  };
}

const DUEL: FightSetup = { ...SETUP, duel: true, enemies: [], players: [SETUP.players[0]!, SETUP.players[0]!] };

/** The server's fight `steps` in, as it would send it. */
function serverAt(steps: number, setup = SETUP) {
  const fight = new Fight(setup);
  for (let i = 0; i < steps; i++) fight.step([]);
  const save = JSON.parse(JSON.stringify(fight.save()));
  fight.dispose();
  return save;
}

describe("a fresh fight begins when the player can see it", () => {
  test("under the black it neither runs nor tells the server anything, however long the hold", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    a.frames(180);
    assert.equal(a.steps(), 0);
    assert.equal(a.sent.length, 0);
  });

  test("let go, it begins at its first step, with no catch-up for the time held, and says so to the server", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    a.frames(180);
    a.battle.open();
    a.frames(1);
    assert.equal(a.steps(), 1, "one step, not the 180 held");
    assert.deepEqual(a.inputs().map((m) => [m.upTo, m.inputs.map((i) => i.step)]), [[1, [1]]]);
    a.frames(59);
    assert.equal(a.steps(), 60);
  });

  test("a key pressed under the black doesn't go off once the fight shows", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    a.frames(10);
    a.press("KeyF");
    a.frames(10);
    a.battle.open();
    a.frames(1);
    assert.equal(a.inputs()[0]!.inputs[0]!.dodge, false);
    a.press("KeyF");
    a.frames(1);
    assert.equal(a.inputs().at(-1)!.inputs.at(-1)!.dodge, true, "pressed once it shows, it does");
  });

  test("a server that started without you (its wait ran out) moves you to its fight once you begin, no burst", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    for (let at = 15; at <= 120; at += 15) {
      a.frames(15);
      a.tell({ t: "battleHash", step: at, hash: 1, lateSteps: at, heardStep: 0 });
    }
    assert.equal(a.steps(), 0);
    assert.equal(a.sent.length, 0, "nothing asked while held");
    a.battle.open();
    a.frames(1);
    assert.equal(a.steps(), 1, "no catch-up burst from the server's news");
    assert.equal(a.sent.filter((m) => m.t === "battleResync").length, 1, "it asks for the server's fight");
    a.tell({ t: "battleSync", step: 121, fight: serverAt(121), lateSteps: 120, heardStep: 1 });
    assert.equal(a.steps(), 121);
    a.frames(3);
    assert.ok(a.steps() >= 121 && a.steps() <= 125, `on from there, a step a frame (at ${a.steps()})`);
  });

  test("the server's fight sent under the black (someone joined) doesn't start the clock", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    a.frames(5);
    a.tell({ t: "battleSync", step: 0, fight: serverAt(0), lateSteps: 5, heardStep: 0 });
    a.frames(120);
    a.battle.open();
    a.frames(1);
    assert.equal(a.steps(), 1);
  });

  test("a fight already running (joining one, coming back to yours) runs straight away, as before", () => {
    const a = arena();
    a.battle.start(a.encounter({ host: "Host", step: 30, fight: serverAt(30) }), a.net);
    a.frames(3);
    assert.ok(a.steps() > 30, `it ran on from the server's step (at ${a.steps()})`);
    assert.ok(a.inputs().length > 0, "and tells the server");
  });

  test("leaving under the black, the next fight is held again", () => {
    const a = arena();
    a.battle.start(a.encounter(), a.net);
    a.frames(5);
    a.battle.end();
    a.battle.start(a.encounter(), a.net);
    a.frames(30);
    assert.equal(a.steps(), 0);
    a.battle.open();
    a.battle.end();
    a.battle.start(a.encounter(), a.net);
    a.frames(30);
    assert.equal(a.steps(), 0, "opened then left: the next is still held");
  });
});

describe("a fresh fight with several players (a duel) begins when the server says all are there", () => {
  test("let go, it says it's there but waits, not running, for the server", () => {
    const a = arena();
    a.battle.start(a.encounter(undefined, DUEL), a.net);
    a.frames(30);
    a.battle.open();
    a.frames(1);
    assert.deepEqual(a.inputs(), [{ t: "battleInput", upTo: 0, inputs: [] }]);
    a.press("KeyF");
    a.frames(60);
    assert.equal(a.steps(), 0, "the other player isn't there yet");
    assert.equal(a.inputs().length, 1);
    a.tell({ t: "battleSync", step: 0, fight: serverAt(0, DUEL), lateSteps: 0, heardStep: 0 });
    a.frames(1);
    assert.equal(a.steps(), 1, "begun, at its first step, no catch-up for the wait");
    assert.equal(a.inputs()[1]!.inputs[0]!.dodge, false, "a key pressed while it waited doesn't go off");
  });

  test("begun without it (the server's wait ran out under the black), it runs as soon as it shows", () => {
    const a = arena();
    a.battle.start(a.encounter(undefined, DUEL), a.net);
    a.frames(30);
    a.tell({ t: "battleSync", step: 0, fight: serverAt(0, DUEL), lateSteps: 0, heardStep: 0 });
    a.frames(30);
    assert.equal(a.steps(), 0);
    a.battle.open();
    a.frames(1);
    assert.equal(a.steps(), 1);
  });
});
