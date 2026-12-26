import assert from "node:assert/strict";
import { describe, mock, test } from "node:test";
import { copyInput, FIXED_DT, IDLE_INPUT, type SwingDir } from "@infinite-tower/shared";
import { Actions, DRAG, ESC_ECHO_MS, FLICK, type ActionName, type Layer } from "../../src/core/actions.js";
import { pickedWay, readPlayerInput } from "../../src/modes/battle/input.js";
import { Keyboard } from "../../src/core/keyboard.js";
import { Mouse, WHEEL } from "../../src/core/mouse.js";
import { KeyBindings, type ActionRef } from "../../src/settings/bindings.js";
import { MouseSettings } from "../../src/settings/mouse.js";
import { fakePointerLock, settle, type LockAnswer } from "../fixtures/pointer-lock.js";

/** The real Keyboard and Mouse on stand-ins for window, document and canvas, fed plain Events; the mouse captured. */
function setup(...layers: Layer[]) {
  return setupWith({ autoLock: true, locked: true }, ...layers);
}

function setupWith(
  { autoLock, locked, answer }: { autoLock: boolean; locked: boolean; answer?: LockAnswer },
  ...layers: Layer[]
) {
  const { win, doc, canvas, grant, escape, blur, focus } = fakePointerLock(answer);
  const bindings = new KeyBindings();
  const mouseSettings = new MouseSettings();
  mouseSettings.setAutoLock(autoLock);
  const mouse = new Mouse(canvas as unknown as HTMLCanvasElement, doc as unknown as Document, win);
  mouse.locked = locked;
  const actions = new Actions(bindings, new Keyboard(win), mouse, mouseSettings);
  actions.setLayers(layers.length > 0 ? layers : ["battle"]);
  const send = (target: EventTarget, type: string, fields: object, timeStamp?: number) => {
    const event = Object.assign(new Event(type, { cancelable: true }), fields);
    if (timeStamp !== undefined) Object.defineProperty(event, "timeStamp", { value: timeStamp });
    target.dispatchEvent(event);
    return event;
  };
  const listen = (action: ActionName, use?: () => boolean) => {
    const got: boolean[] = [];
    const stop = actions.on(action, (repeat) => {
      got.push(repeat);
      return use?.();
    });
    return { got, stop };
  };
  const read = () => {
    const input = copyInput(IDLE_INPUT);
    readPlayerInput(actions.poll(), 0, "lr", input, { x: 0, z: 1, at: IDLE_INPUT.aimAt });
    return input;
  };
  const attack = () => read().attack;
  const aim = (was: SwingDir = "tb") => pickedWay(actions.poll(), was);
  const aims = () => actions.poll().flicks;
  let clockMs = 1000;
  let buttons = 0;
  const BIT = [1, 4, 2, 8, 16];
  const button = (b: number, down: boolean) => {
    const first = down && buttons === 0;
    buttons = down ? buttons | BIT[b]! : buttons & ~BIT[b]!;
    if (first) return send(canvas, "pointerdown", { button: b, buttons });
    return send(buttons === 0 ? win : doc, buttons === 0 ? "pointerup" : "pointermove", { button: b, buttons });
  };
  return {
    bindings, actions, mouseSettings, listen, read, attack, aim, aims, canvas, doc, mouse, grant, escape, blur, focus,
    move: (movementX: number, movementY: number, afterMs = 10) =>
      send(doc, "pointermove", { button: -1, buttons, movementX, movementY }, clockMs += afterMs),
    press: (code: string, repeat = false, shiftKey = false) => send(win, "keydown", { code, repeat, shiftKey }),
    /** A key typed in the chat's text field, whose Enter sends. */
    type: (code: string) => {
      const event = new Event("keydown", { cancelable: true });
      Object.assign(event, { code, repeat: false });
      Object.defineProperty(event, "target", { value: { tagName: "INPUT", enterKeyHint: "send" } });
      win.dispatchEvent(event);
      return event;
    },
    release: (code: string) => send(win, "keyup", { code }),
    click: (b: number) => button(b, true),
    unclick: (b: number) => button(b, false),
    wheel: (deltaY: number, afterMs = 10, deltaMode = 0) =>
      send(canvas, "wheel", { deltaY, deltaMode }, clockMs += afterMs),
  };
}

const jump: ActionRef = { group: "battle", action: "jump" };

describe("Actions: key to action", () => {
  test("general's keys work in the overworld and in the arena; each one's own keys only there", () => {
    for (const layer of ["overworld", "battle"] as const) {
      const { actions, press, listen } = setup(layer);
      const inventory = listen("inventory");
      const menu = listen("menu");
      press("KeyW");
      press("KeyB");
      press("Escape");
      assert.equal(actions.poll().held.has("forward"), true, layer);
      assert.equal(inventory.got.length, 1, layer);
      assert.equal(menu.got.length, 1, layer);
    }
    const overworld = setup("overworld");
    const interact = overworld.listen("interact");
    overworld.press("KeyE");
    assert.equal(interact.got.length, 1);
    overworld.actions.poll();
    overworld.press("KeyI");
    assert.deepEqual(overworld.actions.poll().pressed, []);

    const battle = setup("battle");
    battle.press("KeyQ");
    assert.equal(battle.actions.poll().held.has("switchHand"), true);
    battle.press("KeyT");
    assert.deepEqual(battle.actions.poll().pressed, []);
  });

  test("mouse buttons go by Mouse0, Mouse2…, the right one doing what its place gives it as it's let go", () => {
    const battle = setup("battle");
    battle.click(0);
    battle.click(2);
    battle.click(1);
    assert.deepEqual(battle.actions.poll().pressed, ["lightAttack", "dragCamera"]);
    battle.unclick(2);
    assert.deepEqual(battle.actions.poll().pressed, ["heavyAttack"]);
    const overworld = setup("overworld");
    overworld.click(2);
    assert.deepEqual(overworld.actions.poll().pressed, []);
    overworld.unclick(2);
    assert.deepEqual(overworld.actions.poll().pressed, ["turnItem"]);
  });

  test("a button pressed or let go while another is held counts too", () => {
    const { actions, click, unclick } = setup();
    click(1);
    click(0);
    unclick(1);
    const polled = actions.poll();
    assert.deepEqual(polled.pressed, ["dragCamera", "lightAttack"]);
    assert.deepEqual([...polled.held], ["lightAttack"]);
    unclick(0);
    assert.equal(actions.poll().held.size, 0);
  });

  test("with the mouse not captured, its buttons do nothing (a click captures it)", () => {
    const { actions, click, unclick } = setupWith({ autoLock: false, locked: false }, "battle");
    click(0);
    unclick(0);
    click(2);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("a key rebound counts at once", () => {
    const { actions, bindings, press, release } = setup("battle");
    press("Space");
    release("Space");
    assert.deepEqual(actions.poll().pressed, ["jump"]);
    bindings.bind(jump, "KeyX", "Space");
    press("KeyX");
    press("Space");
    assert.deepEqual(actions.poll().pressed, ["jump"]);
  });
});

describe("Actions: poll", () => {
  test("an action is held while any of its keys is", () => {
    const { actions, bindings, press, release } = setup();
    bindings.bind({ group: "battle", action: "dodge" }, "KeyX", null);
    press("KeyF");
    press("KeyX");
    release("KeyF");
    assert.equal(actions.poll().held.has("dodge"), true);
    release("KeyX");
    assert.equal(actions.poll().held.has("dodge"), false);
  });

  test("move.x gives -1, 0 or 1, from the same keys in both places", () => {
    const { actions, press, release } = setup();
    for (const layer of ["overworld", "battle"] as const) {
      actions.setLayers([layer]);
      const x = () => actions.poll().move.x;
      assert.equal(x(), 0);
      press("KeyD");
      assert.equal(x(), 1);
      press("KeyA");
      assert.equal(x(), 0);
      release("KeyD");
      assert.equal(x(), -1);
      release("KeyA");
    }
  });

  test("poll resolves forward/back, the camera's turn and its tilt", () => {
    const { actions, press, release } = setup();
    const axes = () => {
      const { move, turn, look } = actions.poll();
      return { z: move.z, turn, look };
    };
    assert.deepEqual(axes(), { z: 0, turn: 0, look: 0 });
    press("KeyW");
    press("ArrowLeft");
    press("ArrowDown");
    assert.deepEqual(axes(), { z: 1, turn: -1, look: 1 });
    release("KeyW");
    release("ArrowLeft");
    release("ArrowDown");
    press("KeyS");
    press("ArrowRight");
    press("ArrowUp");
    assert.deepEqual(axes(), { z: -1, turn: 1, look: -1 });
    press("KeyW");
    press("ArrowLeft");
    press("ArrowDown");
    assert.deepEqual(axes(), { z: 0, turn: 0, look: 0 });
  });

  test("in the overworld, the arrows turn and tilt the camera on the same axes", () => {
    const { actions, press, release } = setup("overworld");
    press("ArrowUp");
    press("ArrowLeft");
    assert.deepEqual([actions.poll().look, actions.poll().turn], [-1, -1]);
    release("ArrowUp");
    release("ArrowLeft");
    press("ArrowDown");
    press("ArrowRight");
    assert.deepEqual([actions.poll().look, actions.poll().turn], [1, 1]);
  });

  test("presses come in the order they were made, keys and clicks together", () => {
    const { actions, press, click } = setup();
    press("KeyF");
    click(0);
    press("Space");
    assert.deepEqual(actions.poll().pressed, ["dodge", "lightAttack", "jump"]);
  });

  test("a press is in one poll only, even a tap shorter than a tick", () => {
    const { actions, press, release } = setup();
    press("KeyF");
    release("KeyF");
    assert.deepEqual(actions.poll().pressed, ["dodge"]);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("a held key isn't pressed again; auto-repeat isn't a press", () => {
    const { actions, press } = setup();
    press("KeyF");
    actions.poll();
    press("KeyF", true);
    const polled = actions.poll();
    assert.deepEqual(polled.pressed, []);
    assert.equal(polled.held.has("dodge"), true);
  });

  test("the middle mouse button is held as the camera drag, and doesn't dodge", () => {
    const { actions, click, unclick } = setup();
    click(1);
    const polled = actions.poll();
    assert.equal(polled.held.has("dragCamera"), true);
    assert.equal(polled.held.has("dodge"), false);
    unclick(1);
    assert.equal(actions.poll().held.has("dragCamera"), false);
  });

  test("Q switches hands and right Shift locks the closest; E is Interact in the arena too", () => {
    const { actions, press } = setup();
    press("KeyQ");
    press("ShiftRight");
    press("KeyE");
    const polled = actions.poll();
    assert.deepEqual(polled.pressed, ["switchHand", "lockClosest", "interact"]);
    assert.equal(polled.turn, 0);
  });

  test("a rebound key does its new action, and the old key nothing", () => {
    const { actions, bindings, press } = setup();
    bindings.bind(jump, "KeyX", "Space");
    press("Space");
    assert.equal(actions.poll().held.has("jump"), false);
    press("KeyX");
    assert.equal(actions.poll().held.has("jump"), true);
  });
});

describe("Actions: the layers", () => {
  test("the title has the keys before anything else is decided", () => {
    const win = new EventTarget();
    const actions = new Actions(new KeyBindings(), new Keyboard(win as unknown as Window),
      new Mouse(new EventTarget() as unknown as HTMLCanvasElement, new EventTarget() as unknown as Document,
        win as unknown as Window), new MouseSettings());
    let played = false;
    actions.on("play", () => void (played = true));
    win.dispatchEvent(Object.assign(new Event("keydown"), { code: "Enter", repeat: false }));
    assert.equal(played, true);
  });

  test("a handler for an action the layer on top doesn't have never fires", () => {
    const cases: [Layer[], string, ActionName][] = [
      [["overworld", "bag"], "KeyE", "interact"], [["overworld", "bag"], "KeyW", "forward"],
      [["overworld", "settings"], "KeyB", "inventory"], [["overworld", "settings"], "KeyE", "interact"],
      [["battle", "battleBag"], "KeyE", "interact"], [["overworld"], "KeyS", "goBack"], [["overworld"], "KeyA", "menuLeft"],
      [["overworld"], "Enter", "confirm"], [["title"], "Escape", "goBack"],
      [["overworld", "creation"], "KeyB", "inventory"], [["overworld", "admin"], "KeyW", "forward"],
      [["battle", "admin"], "Escape", "menu"], [["overworld"], "F2", "killEnemy"],
    ];
    for (const [layers, code, action] of cases) {
      const { press, listen } = setup(...layers);
      const { got } = listen(action);
      press(code);
      assert.equal(got.length, 0, `${code} in ${layers.join()} isn't ${action}`);
    }
  });

  test("worldHears: an action reaches the world only with no screen over it that takes its keys", () => {
    const cases: [Layer[], boolean][] = [
      [["overworld"], true], [["battle"], true],
      [["overworld", "bag"], false], [["battle", "battleBag"], false], [["battle", "chant"], false],
      [["overworld", "dialogue"], false], [["overworld", "settings"], false], [["overworld", "questbook"], false],
      [["overworld", "chat"], false], [["overworld", "admin"], false], [["title"], false],
    ];
    for (const [layers, heard] of cases) {
      const { actions } = setup(...layers);
      assert.equal(actions.worldHears("interact"), heard, `interact in ${layers.join()}`);
      assert.equal(actions.layer.get().top, layers.at(-1));
    }
  });

  test("worldHears follows the layers as they change", () => {
    const { actions } = setup("overworld");
    const tops: Layer[] = [];
    actions.layer.subscribe(() => tops.push(actions.layer.get().top));
    actions.setLayers(["overworld", "bag"]);
    assert.equal(actions.worldHears("interact"), false);
    actions.setLayers(["overworld"]);
    assert.equal(actions.worldHears("interact"), true);
    assert.deepEqual(tops, ["bag", "overworld"]);
  });

  test("a listener hears only its own action", () => {
    const { press, listen } = setup("overworld");
    const inventory = listen("inventory");
    const interact = listen("interact");
    press("KeyB");
    assert.equal(inventory.got.length, 1);
    assert.equal(interact.got.length, 0);
  });

  test("Esc in the bag closes it and nothing else; the next Esc opens Settings", () => {
    const { actions, press, listen } = setup("overworld", "bag");
    const settings = listen("menu");
    const bag = listen("closeBag", () => {
      actions.setLayers(["overworld"]);
      return true;
    });
    assert.equal(press("Escape").defaultPrevented, true);
    assert.equal(bag.got.length, 1);
    assert.equal(settings.got.length, 0);
    press("Escape");
    assert.equal(settings.got.length, 1, "the next Esc, with the bag closed");
    assert.equal(bag.got.length, 1);
  });

  test("each layer reads its own keys", () => {
    const cases: [Layer, string, ActionName][] = [
      ["overworld", "KeyE", "interact"], ["battle", "KeyQ", "switchHand"], ["bag", "KeyR", "turnItem"],
      ["bag", "Enter", "useItem"], ["bag", "KeyB", "inventory"], ["bag", "KeyC", "character"],
      ["bag", "Escape", "closeBag"], ["overworld", "Escape", "menu"], ["battle", "Escape", "menu"],
      ["settings", "Escape", "menu"], ["title", "Enter", "play"], ["creation", "Escape", "goBack"],
      ["overworld", "F1", "adminPanel"], ["battle", "F1", "adminPanel"], ["admin", "F1", "adminPanel"],
      ["admin", "Escape", "closeAdmin"], ["battle", "F2", "killEnemy"],
    ];
    for (const [layer, code, action] of cases) {
      const { press, listen } = setup(layer);
      const { got } = listen(action);
      press(code);
      assert.equal(got.length, 1, `${code} in ${layer}`);
    }
  });

  test("on the title, Enter, Space and J play, and nothing confirms", () => {
    const { press, listen } = setup("title");
    const play = listen("play");
    const confirm = listen("confirm");
    for (const code of ["Enter", "Space", "KeyJ", "Escape"]) press(code);
    assert.equal(play.got.length, 3);
    assert.equal(confirm.got.length, 0);
  });

  test("creation has the fixed menu keys: Enter confirms, Space and J go on, Esc goes back; none plays", () => {
    const { press, listen } = setup("overworld", "creation");
    const heard = (["confirm", "goOn", "goBack", "play"] as const).map((action) => listen(action).got);
    for (const code of ["Enter", "Space", "KeyJ", "Escape"]) press(code);
    assert.deepEqual(heard.map((got) => got.length), [1, 2, 1, 0]);
  });

  test("the menus' directions are the arrows and WASD", () => {
    const { press, listen } = setup("creation");
    const heard = (["menuUp", "menuDown", "menuLeft", "menuRight"] as const).map((action) => listen(action).got);
    for (const code of ["ArrowUp", "KeyW", "ArrowDown", "KeyS", "ArrowLeft", "KeyA", "ArrowRight", "KeyD"]) {
      press(code);
    }
    assert.deepEqual(heard.map((got) => got.length), [2, 2, 2, 2]);
  });

  test("Tab goes down the creation screen's rows, never off to what's behind it", () => {
    const { press, listen } = setup("creation");
    const down = listen("menuDown");
    assert.equal(press("Tab").defaultPrevented, true);
    assert.equal(down.got.length, 1);
  });

  test("Shift+Tab goes back up them, and Shift changes no other key", () => {
    const { press, listen } = setup("creation");
    const up = listen("menuUp"), down = listen("menuDown");
    assert.equal(press("Tab", false, true).defaultPrevented, true);
    assert.deepEqual([up.got.length, down.got.length], [1, 0]);
    press("KeyS", false, true);
    assert.deepEqual([up.got.length, down.got.length], [1, 1]);
  });

  test("Shift+Tab is Tab where only Tab means something", () => {
    const { press, listen } = setup("overworld", "skillbook");
    const find = listen("findWord");
    press("Tab", false, true);
    assert.equal(find.got.length, 1);
  });

  test("rebinding never moves a menu key; a rebound key counts at once where it's bound", () => {
    const { actions, bindings, press, listen } = setup("overworld");
    bindings.bind({ group: "general", action: "forward" }, "ArrowUp", "KeyW");
    press("ArrowUp");
    assert.equal(actions.poll().held.has("forward"), true);
    actions.setLayers(["creation"]);
    const up = listen("menuUp");
    press("KeyW");
    press("ArrowUp");
    assert.equal(up.got.length, 2);
  });

  test("a key a listener uses is kept from the page; one it turns down, or nobody hears, is left to it", () => {
    const { press, listen } = setup("creation");
    listen("confirm");
    listen("goOn", () => false);
    assert.equal(press("Enter").defaultPrevented, true);
    assert.equal(press("Space").defaultPrevented, false);
    assert.equal(press("Escape").defaultPrevented, false);
  });

  test("keys the browser would scroll or move focus with are swallowed in the world; letters are not", () => {
    for (const layer of ["overworld", "battle"] as const) {
      const { press } = setup(layer);
      for (const code of ["Space", "ArrowUp", "Tab"]) assert.equal(press(code).defaultPrevented, true, code);
      assert.equal(press("KeyW").defaultPrevented, false);
    }
    const { press } = setup("battle", "settings");
    assert.equal(press("Space").defaultPrevented, false, "a screen over the world leaves them to the page");
  });

  test("listeners are told about auto-repeat", () => {
    const { press, listen } = setup("settings");
    const { got } = listen("menu");
    press("Escape");
    press("Escape", true);
    assert.deepEqual(got, [false, true]);
  });

  test("a listener that stopped listening gets nothing", () => {
    const { press, listen } = setup("title");
    const { got, stop } = listen("play");
    stop();
    press("Enter");
    assert.deepEqual(got, []);
  });

  test("with a screen or the bag on top, the world reads nothing held or pressed", () => {
    for (const top of ["bag", "settings", "creation"] as const) {
      const { actions, press } = setup("overworld", top);
      press("KeyW");
      press("KeyF");
      assert.deepEqual(actions.poll(), {
        held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
      }, top);
    }
  });

  test("held keys count again once the screen over the world is gone", () => {
    const { actions, press } = setup("battle", "settings");
    press("Space");
    actions.setLayers(["battle"]);
    assert.equal(actions.poll().held.has("jump"), true);
  });

  test("a press made before the layers change is never polled after", () => {
    const { actions, press, release, click, move } = setup("battle");
    press("KeyF");
    release("KeyF");
    click(0);
    move(FLICK.distancePx, 0);
    actions.setLayers(["battle", "settings"]);
    actions.setLayers(["battle"]);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("setting the same layers again keeps the presses", () => {
    const { actions, press } = setup("battle");
    press("KeyF");
    actions.setLayers(["battle"]);
    assert.deepEqual(actions.poll().pressed, ["dodge"]);
  });

  test("from the overworld into the arena, held keys stay held", () => {
    const { actions, press } = setup("overworld");
    press("KeyW");
    actions.setLayers(["battle"]);
    assert.equal(actions.poll().held.has("forward"), true);
  });
});

describe("Actions: skills", () => {
  test("in the arena, 1 to 4 cast the skillbook's pages and R opens the chant", () => {
    const { actions, press, listen } = setup("battle");
    const chant = listen("chant");
    for (const code of ["Digit1", "Digit2", "Digit3", "Digit4"]) press(code);
    assert.deepEqual(actions.poll().pressed, ["skill1", "skill2", "skill3", "skill4"]);
    press("KeyR");
    assert.equal(chant.got.length, 1);
  });

  test("the chant has its own keys: the numbers pick a word (none casts a page), Backspace, Enter, Esc", () => {
    const cases: [string, ActionName][] = [
      ["Digit1", "pick1"], ["Digit4", "pick4"], ["Digit9", "pick9"], ["Backspace", "undoWord"],
      ["Tab", "findWord"], ["Enter", "releaseChant"], ["Escape", "closeChant"], ["KeyR", "chant"], ["KeyF", "dodge"],
    ];
    for (const [code, action] of cases) {
      const { press, listen } = setup("battle", "chant");
      const { got } = listen(action);
      press(code);
      assert.equal(got.length, 1, `${code} in the chant`);
    }
    const { press, listen } = setup("battle", "chant");
    const settings = listen("menu");
    press("Escape");
    assert.equal(settings.got.length, 0);
  });

  test("under the chant only a dodge and its way reach the fight: nothing aims, attacks or casts a page", () => {
    const { actions, press, move } = setup("battle", "chant");
    press("KeyW");
    press("KeyU");
    press("Digit1");
    press("Enter");
    press("KeyF");
    move(200, 0);
    const polled = actions.poll();
    assert.deepEqual([...polled.held].sort(), ["dodge", "forward"]);
    assert.deepEqual(polled.pressed, ["forward", "dodge"]);
    assert.deepEqual(polled.move, { x: 0, z: 1 });
  });

  test("the arena's bag: B and Esc close it, R turns, Enter uses; only a dodge and its way reach the fight", () => {
    const cases: [string, ActionName][] = [
      ["KeyB", "inventory"], ["Escape", "closeBag"], ["KeyR", "turnItem"], ["Enter", "useItem"],
    ];
    for (const [code, action] of cases) {
      const { press, listen } = setup("battle", "battleBag");
      const { got } = listen(action);
      const menu = listen("menu");
      press(code);
      assert.equal(got.length, 1, `${code} in the arena's bag`);
      assert.equal(menu.got.length, 0);
    }
    const { actions, press, move, click } = setup("battle", "battleBag");
    press("KeyW");
    press("KeyU");
    press("Digit1");
    press("KeyF");
    click(0);
    move(200, 0);
    const polled = actions.poll();
    assert.deepEqual([...polled.held].sort(), ["dodge", "forward"]);
    assert.deepEqual(polled.pressed, ["forward", "dodge"]);
  });

  test("the skillbook over the bag picks words with the same keys; Enter writes, Esc closes it alone", () => {
    const cases: [string, ActionName][] = [
      ["Digit2", "pick2"], ["Backspace", "undoWord"], ["Tab", "findWord"], ["Enter", "writePage"],
      ["Escape", "closeSkillbook"],
    ];
    for (const [code, action] of cases) {
      const { press, listen } = setup("overworld", "bag", "skillbook");
      const { got } = listen(action);
      const bag = listen("closeBag");
      press(code);
      assert.equal(got.length, 1, `${code} in the skillbook`);
      assert.equal(bag.got.length, 0);
    }
  });
});

describe("Actions: leaving the arena", () => {
  test("Enter leaves a finished fight", () => {
    const { actions, press } = setup();
    press("Enter");
    assert.deepEqual(actions.poll().pressed, ["leave"]);
  });

  test("asked whether to leave the drops: the leave key again leaves, Esc stays; the fight reads nothing", () => {
    const { actions, press, listen } = setup("battle", "leaveArena");
    const leave = listen("leave"), stay = listen("stayInArena"), menu = listen("menu");
    press("KeyW");
    press("KeyF");
    press("Enter");
    press("Escape");
    assert.equal(leave.got.length, 1);
    assert.equal(stay.got.length, 1);
    assert.equal(menu.got.length, 0);
    const polled = actions.poll();
    assert.deepEqual([polled.pressed, [...polled.held]], [[], []]);
  });
});

describe("Actions: talking", () => {
  test("Enter and the interact key go on, Esc closes and opens nothing else; the world reads nothing", () => {
    const { actions, press, listen } = setup("overworld", "dialogue");
    const next = listen("nextLine"), interact = listen("interact"), close = listen("closeDialogue");
    const menu = listen("menu"), use = listen("useItem");
    press("KeyW");
    press("Enter");
    press("KeyE");
    press("Escape");
    assert.deepEqual([next.got.length, interact.got.length, close.got.length], [1, 1, 1]);
    assert.deepEqual([menu.got.length, use.got.length], [0, 0]);
    const polled = actions.poll();
    assert.deepEqual([polled.pressed, [...polled.held]], [[], []]);
  });

  test("the same over the arena", () => {
    const { press, listen } = setup("battle", "dialogue");
    const interact = listen("interact"), leave = listen("leave");
    press("KeyE");
    press("Enter");
    assert.deepEqual([interact.got.length, leave.got.length], [1, 0]);
  });
});

describe("Actions: the questbook", () => {
  test("H opens it from the overworld and the arena", () => {
    for (const layer of ["overworld", "battle"] as const) {
      const { press, listen } = setup(layer);
      const questbook = listen("questbook");
      press("KeyH");
      assert.equal(questbook.got.length, 1, layer);
    }
  });

  test("over either, only H and Esc work, and close it (no Settings, bag or interact); the world reads nothing", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { actions, press, listen } = setup(mode, "questbook");
      const questbook = listen("questbook"), close = listen("closeQuestbook");
      const others = (["menu", "inventory", "interact", "openChat"] as const).map((a) => listen(a));
      press("KeyW");
      press("KeyH");
      press("Escape");
      for (const key of ["KeyB", "KeyE", "Slash"]) press(key);
      assert.deepEqual([questbook.got.length, close.got.length], [1, 1], mode);
      assert.deepEqual(others.map((o) => o.got.length), [0, 0, 0, 0], mode);
      const polled = actions.poll();
      assert.deepEqual([polled.pressed, [...polled.held]], [[], []], mode);
    }
  });
});

describe("Actions: the barber", () => {
  test("arrows and WASD pick, Enter pays, Esc leaves; nothing reaches the world", () => {
    const { actions, press, listen } = setup("overworld", "barber");
    const picks = (["menuUp", "menuDown", "menuLeft", "menuRight", "confirm", "closeBarber"] as const).map((a) => listen(a));
    const others = (["menu", "inventory", "interact"] as const).map((a) => listen(a));
    for (const key of ["ArrowUp", "ArrowDown", "KeyS", "ArrowLeft", "KeyD", "Enter", "Escape", "KeyB", "KeyE"]) press(key);
    assert.deepEqual(picks.map((p) => p.got.length), [1, 2, 1, 1, 1, 1]);
    assert.deepEqual(others.map((o) => o.got.length), [0, 0, 0]);
    assert.deepEqual([...actions.poll().held], []);
  });
});

describe("Actions: chat", () => {
  test("/ opens the chat in the overworld and the arena, the bag (or a shop) open too, kept from the page", () => {
    for (const layer of ["overworld", "battle", "bag", "battleBag"] as const) {
      const { press, listen } = setup(layer);
      const chat = listen("openChat");
      assert.equal(press("Slash").defaultPrevented, true, layer);
      assert.equal(chat.got.length, 1, layer);
    }
  });

  test("/ opens nothing from a screen or the chant", () => {
    const cases: Layer[][] = [
      ["title"], ["overworld", "settings"], ["battle", "chant"], ["overworld", "bag", "skillbook"],
      ["overworld", "creation"], ["overworld", "chat"],
    ];
    for (const layers of cases) {
      const { press, listen } = setup(...layers);
      const chat = listen("openChat");
      press("Slash");
      assert.equal(chat.got.length, 0, layers.join());
    }
  });

  test("the chat has only its own keys: not Settings, eating, a challenge, interacting or the bag", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { press, listen } = setup(mode, "chat");
      const send = listen("sendChat"), close = listen("closeChat");
      const others = (["menu", "useItem", "leave", "challenge", "interact", "inventory", "chant"] as const)
        .map((action) => listen(action).got);
      for (const code of ["Enter", "Escape", "KeyT", "KeyE", "KeyB", "KeyR"]) press(code);
      assert.equal(send.got.length, 1, mode);
      assert.equal(close.got.length, 1, mode);
      assert.deepEqual(others.map((got) => got.length), [0, 0, 0, 0, 0, 0, 0], mode);
    }
  });

  test("while chatting you stand still: the world reads nothing held or pressed, and the mouse flicks nothing", () => {
    for (const mode of ["overworld", "battle"] as const) {
      const { actions, press, click, move } = setup(mode, "chat");
      press("KeyW");
      press("KeyF");
      press("Space");
      press("Digit1");
      click(0);
      move(FLICK.distancePx * 2, 0);
      assert.deepEqual(actions.poll(), {
        held: new Set(), pressed: [], flicks: [], move: { x: 0, z: 0 }, turn: 0, look: 0, dragging: false, zoom: 0,
      }, mode);
      assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, mode);
    }
  });

  test("in its text field Enter sends; letters, /, digits and Backspace are typed, heard by nobody", () => {
    const { type, listen } = setup("battle", "chat");
    const send = listen("sendChat");
    const others = (["challenge", "skill1", "openChat", "undoWord"] as const).map((action) => listen(action).got);
    for (const code of ["KeyT", "KeyW", "Slash", "Digit1", "Backspace", "Space"]) {
      assert.equal(type(code).defaultPrevented, false, code);
    }
    assert.equal(type("Enter").defaultPrevented, true);
    assert.equal(send.got.length, 1);
    assert.deepEqual(others.map((got) => got.length), [0, 0, 0, 0]);
  });

  test("in its text field Tab and → take a suggestion and ↑ ↓ move along them; unused, they stay the field's", () => {
    const { type, listen } = setup("overworld", "chat");
    let showing = true;
    const take = listen("takeSuggestion", () => showing);
    const next = listen("nextSuggestion", () => showing), previous = listen("previousSuggestion", () => showing);
    for (const code of ["Tab", "ArrowRight", "ArrowDown", "ArrowUp"]) {
      assert.equal(type(code).defaultPrevented, true, code);
    }
    assert.deepEqual([take.got.length, next.got.length, previous.got.length], [2, 1, 1]);
    showing = false;
    for (const code of ["Tab", "ArrowRight", "ArrowDown", "ArrowUp", "ArrowLeft"]) {
      assert.equal(type(code).defaultPrevented, false, code);
    }
  });

  test("keys held as the chat closes count again", () => {
    const { actions, press } = setup("overworld", "chat");
    press("KeyW");
    actions.setLayers(["overworld"]);
    assert.equal(actions.poll().held.has("forward"), true);
  });
});

describe("Actions: the mouse", () => {
  test("in the arena, a drag past DRAG.startPx with the middle or right button held turns the camera; short of it, nothing", () => {
    for (const b of [1, 2]) {
      const { actions, move, click, unclick } = setup("battle");
      click(b);
      move(DRAG.startPx - 1, 0);
      assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, `${b}: short`);
      assert.equal(actions.poll().dragging, false, `${b}: not dragged`);
      move(3, -2);
      move(4, 1);
      assert.deepEqual(actions.lookDelta(), { dx: 7, dy: -1 }, `${b}: turning`);
      assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
      assert.equal(actions.poll().dragging, true, `${b}: dragging`);
      assert.equal(actions.poll().dragging, true, "still, while held");
      unclick(b);
      assert.equal(actions.poll().dragging, false, `${b}: let go`);
      move(10, 10);
      assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, `${b}: let go`);
    }
  });

  test("in the arena, with no button held, the mouse never turns the camera", () => {
    const { actions, move } = setup("battle");
    move(30, -20);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    assert.equal(actions.poll().dragging, false);
  });

  test("with Auto mouse lock off the overworld's pointer is free: a move with no button held turns and aims nothing", () => {
    const { actions, move, click, unclick, wheel, canvas, mouse } = setupWith(
      { autoLock: false, locked: false }, "overworld",
    );
    click(0);
    unclick(0);
    move(3, -2);
    move(FLICK.distancePx, 0);
    assert.equal(canvas.requests.length, 0);
    assert.equal(mouse.locked, false);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    wheel(WHEEL.notchPx);
    const polled = actions.poll();
    assert.deepEqual(polled.flicks, []);
    assert.equal(polled.dragging, false);
    assert.equal(polled.zoom, 1, "the wheel still zooms");
  });

  test("in the overworld, a right click short of DRAG.startPx turns an item as it's let go; a drag only the camera", () => {
    const { actions, move, click, unclick } = setupWith({ autoLock: false, locked: false }, "overworld");
    click(2);
    move(DRAG.startPx - 1, 0);
    unclick(2);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, "short of a drag");
    assert.deepEqual(actions.poll().pressed, ["turnItem"]);
    click(2);
    move(DRAG.startPx, 0);
    unclick(2);
    assert.deepEqual(actions.lookDelta(), { dx: DRAG.startPx, dy: 0 });
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("a heavy held still starts within a tenth of a second (polls run at the fight's step rate)", () => {
    assert.ok(DRAG.holdPolls * FIXED_DT <= 0.1 + 1e-9, `${DRAG.holdPolls} polls`);
  });

  test("a right click held still starts the heavy while still down, held on; let go, it's not pressed again", () => {
    const { read, click, unclick } = setup("battle");
    click(2);
    for (let i = 1; i < DRAG.holdPolls; i++) assert.equal(read().attack, null, `poll ${i}`);
    const started = read();
    assert.deepEqual([started.attack, started.heavyHeld], ["heavy", true], "held long enough");
    const on = read();
    assert.deepEqual([on.attack, on.heavyHeld], [null, true], "held on");
    unclick(2);
    const after = read();
    assert.deepEqual([after.attack, after.heavyHeld], [null, false], "let go: no second heavy");
  });

  test("a heavy held from a right click isn't dropped by the mouse moving: that press never becomes a drag", () => {
    const { actions, read, move, click } = setup("battle");
    click(2);
    for (let i = 0; i < DRAG.holdPolls; i++) read();
    move(DRAG.startPx * 5, 0);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, "no turning");
    assert.equal(read().heavyHeld, true);
  });

  test("a right drag started before the hold is a drag, never a held heavy", () => {
    const { read, move, click, unclick } = setup("battle");
    click(2);
    move(DRAG.startPx, 0);
    for (let i = 0; i < DRAG.holdPolls * 2; i++) {
      const input = read();
      assert.deepEqual([input.attack, input.heavyHeld], [null, false], `poll ${i}`);
    }
    unclick(2);
    assert.equal(read().attack, null);
  });

  test("a right click is a heavy attack as it's let go; a right drag is none, and turns", () => {
    const clicked = setup("battle");
    clicked.click(2);
    clicked.move(DRAG.startPx - 1, 0);
    assert.equal(clicked.attack(), null, "not on the press");
    clicked.unclick(2);
    assert.equal(clicked.attack(), "heavy", "on the release");
    assert.equal(clicked.attack(), null, "once");

    const { actions, move, click, unclick } = setup("battle");
    click(2);
    move(FLICK.distancePx, 0);
    move(FLICK.distancePx, 0);
    const turned = actions.lookDelta();
    unclick(2);
    const polled = actions.poll();
    assert.deepEqual(polled.pressed, []);
    assert.deepEqual(polled.flicks, []);
    assert.equal(polled.dragging, true, "turned since the last poll");
    assert.deepEqual(turned, { dx: 2 * FLICK.distancePx, dy: 0 });
    assert.equal(actions.poll().dragging, false);
    assert.deepEqual(actions.poll().pressed, [], "no heavy later either");
  });

  test("a right click shorter than a tick still counts, once", () => {
    const { actions, click, unclick } = setup("battle");
    click(2);
    unclick(2);
    assert.deepEqual(actions.poll().pressed, ["heavyAttack"]);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("under a screen, lookDelta is zero and what moved meanwhile is dropped", () => {
    const { actions, move } = setup("battle", "settings");
    move(5, 5);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    actions.setLayers(["battle"]);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
  });

});

describe("Actions: the game holds the mouse while you play", () => {
  const OVER_THE_FIGHT: Layer[][] = [
    ["battle", "chant"], ["battle", "battleBag"], ["battle", "leaveArena"], ["battle", "dialogue"],
    ["battle", "settings"], ["battle", "admin"], ["battle", "questbook"], ["battle", "chat"],
  ];

  test("the arena captures it as a fight starts (Auto mouse lock), asking once, for the OS's movement", () => {
    const { actions, canvas, mouse } = setupWith({ autoLock: true, locked: false }, "title");
    assert.equal(canvas.requests.length, 0, "not on the title");
    actions.setLayers(["battle"]);
    actions.setLayers(["battle"]);
    assert.deepEqual(canvas.requests, [{ unadjustedMovement: false }]);
    assert.equal(mouse.locked, true);
  });

  test("with Auto mouse lock off the overworld never captures it: back from a fight it's let go, a press asks nothing", () => {
    const { actions, canvas, doc, mouse, click, unclick } = setupWith({ autoLock: false, locked: false }, "overworld");
    for (const b of [0, 1, 2]) { click(b); unclick(b); }
    assert.equal(canvas.requests.length, 0);
    actions.setLayers(["battle"]);
    click(0);
    assert.equal(mouse.locked, true);
    actions.setLayers(["overworld"]);
    assert.equal(doc.exits, 1);
    assert.equal(mouse.locked, false);
  });

  test("into a fight and back it stays captured, asked only for the other kind of movement: raw walking, the OS's fighting", () => {
    const { actions, canvas, doc, mouse } = setupWith({ autoLock: true, locked: false }, "title");
    for (const mode of ["overworld", "battle", "overworld"] as const) {
      actions.setLayers([mode]);
      assert.equal(mouse.locked, true, mode);
    }
    assert.deepEqual(canvas.requests.map((r) => r?.unadjustedMovement), [true, false, true]);
    assert.equal(doc.exits, 0);
  });

  test("a screen, the bag, the chant or a dialog over a fight lets go of it, and closing it captures it again", () => {
    for (const layers of OVER_THE_FIGHT) {
      const { actions, canvas, doc, mouse } = setupWith({ autoLock: true, locked: false }, layers[0]!);
      actions.setLayers(layers);
      assert.equal(doc.exits, 1, layers.join());
      assert.equal(mouse.locked, false, layers.join());
      actions.setLayers([layers[0]!]);
      assert.equal(canvas.requests.length, 2, layers.join());
      assert.equal(mouse.locked, true, layers.join());
    }
  });

  test("with Auto mouse lock off, only a press on the game captures it", () => {
    const { actions, canvas, click, unclick } = setupWith({ autoLock: false, locked: false }, "title");
    click(0);
    unclick(0);
    actions.setLayers(["battle"]);
    assert.equal(canvas.requests.length, 0);
    click(0);
    assert.equal(canvas.requests.length, 1);
  });

  test("not captured, a press on the game only asks for it: the press does nothing, nor does the mouse", () => {
    const { actions, canvas, click, unclick, move, grant } = setupWith(
      { autoLock: false, locked: false, answer: "later" }, "battle",
    );
    move(DRAG.startPx + 20, 0);
    click(2);
    assert.equal(canvas.requests.length, 1);
    grant();
    unclick(2);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    const polled = actions.poll();
    assert.deepEqual(polled.pressed, []);
    assert.deepEqual(polled.flicks, []);
  });

  test("Esc (the browser letting go of the lock) opens the settings as the key does, once if the key comes too", () => {
    const { listen, escape, press, actions } = setup("battle");
    const menu = listen("menu");
    escape();
    press("Escape");
    assert.deepEqual(menu.got, [false]);
    assert.equal(actions.pointer.get().locked, false);
  });

  test("an Esc key later than ESC_ECHO_MS is heard", () => {
    mock.timers.enable({ apis: ["Date"], now: 0 });
    try {
      const { listen, escape, press } = setup("battle");
      const menu = listen("menu");
      escape();
      mock.timers.tick(ESC_ECHO_MS);
      press("Escape");
      assert.deepEqual(menu.got, [false, false]);
    } finally {
      mock.timers.reset();
    }
  });

  test("Esc closing what's over play captures the mouse as Esc comes up, and nothing opens again", () => {
    const CLOSED_BY_ESC: [Layer, Layer, ActionName][] = [
      ["battle", "settings", "menu"], ["battle", "admin", "closeAdmin"], ["battle", "dialogue", "closeDialogue"],
      ["battle", "questbook", "closeQuestbook"], ["battle", "chat", "closeChat"], ["battle", "chant", "closeChant"],
      ["battle", "battleBag", "closeBag"], ["battle", "leaveArena", "stayInArena"],
    ];
    for (const [mode, over, close] of CLOSED_BY_ESC) {
      const { actions, listen, press, release, escape, mouse, canvas } = setupWith(
        { autoLock: true, locked: false }, mode, over,
      );
      let layers: Layer[] = [mode, over];
      const show = (next: Layer[]) => {
        layers = next;
        actions.setLayers(layers);
        return true;
      };
      listen("menu", () => show(layers.at(-1) === "settings" ? [mode] : [mode, "settings"]));
      if (close !== "menu") listen(close, () => show([mode]));
      press("Escape");
      assert.deepEqual(layers, [mode], `${over} closed`);
      // Chrome and Firefox let go of a lock as Esc comes up, keeping the key from the page.
      if (mouse.locked) escape();
      else release("Escape");
      assert.deepEqual(layers, [mode], `${over} stays closed, and Settings shut`);
      assert.equal(mouse.locked, true, `${over}: captured`);
      assert.equal(canvas.requests.length, 1, over);
    }
  });

  test("a lock the game lets go (a screen opens), or one lost to another window, opens nothing", () => {
    const { actions, listen, blur, mouse } = setup("battle");
    const menu = listen("menu");
    actions.setLayers(["battle", "battleBag"]);
    actions.setLayers(["battle"]);
    assert.equal(mouse.locked, true);
    blur();
    assert.deepEqual(menu.got, []);
    assert.equal(mouse.locked, false);
  });

  test("the UI hears whether the mouse is captured", () => {
    const { actions } = setupWith({ autoLock: true, locked: false }, "battle");
    assert.equal(actions.pointer.get().locked, true);
    actions.setLayers(["battle", "settings"]);
    assert.equal(actions.pointer.get().locked, false);
  });
});

describe("Actions: walking, the mouse turns the camera", () => {
  const walking = (answer?: LockAnswer) => setupWith({ autoLock: true, locked: false, answer }, "title");

  test("captured as you're let into the world; every move turns the camera, no button held, but the first", () => {
    const { actions, move, canvas } = walking();
    actions.setLayers(["overworld"]);
    assert.deepEqual(canvas.requests, [{ unadjustedMovement: true }]);
    move(400, 300);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, "the jump into the capture");
    move(3, -2);
    move(4, 1);
    assert.deepEqual(actions.lookDelta(), { dx: 7, dy: -1 });
    assert.deepEqual(actions.poll().flicks, []);
  });

  test("every screen over it frees the pointer, and closing it captures it again with no click", () => {
    for (const over of ["bag", "dialogue", "questbook", "chat", "admin", "settings", "creation"] as const) {
      const { actions, move, mouse } = walking();
      actions.setLayers(["overworld"]);
      actions.setLayers(["overworld", over]);
      assert.equal(mouse.locked, false, over);
      move(9, 9);
      actions.setLayers(["overworld"]);
      assert.equal(mouse.locked, true, over);
      assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, over);
    }
  });

  test("what's to click while you walk on (the character panel, a challenge) frees it, the keys still the world's", () => {
    const { actions, mouse, press } = walking();
    actions.setLayers(["overworld"]);
    actions.setLayers(["overworld"], true);
    assert.equal(mouse.locked, false);
    press("KeyW");
    assert.equal(actions.poll().move.z, 1);
    actions.setLayers(["overworld"], false);
    assert.equal(mouse.locked, true);
  });

  test("the free-pointer key frees it while held, kept from the page, and a drag still turns the camera", () => {
    const { actions, mouse, press, release, move, click, unclick } = walking();
    actions.setLayers(["overworld"]);
    assert.equal(press("AltLeft").defaultPrevented, true);
    assert.equal(mouse.locked, false);
    press("AltLeft", true);
    move(9, 9);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    assert.equal(press("KeyD").defaultPrevented, true, "Alt+D is the browser's address bar");
    click(2);
    move(DRAG.startPx, 0);
    assert.deepEqual(actions.lookDelta(), { dx: DRAG.startPx, dy: 0 });
    unclick(2);
    assert.equal(release("AltLeft").defaultPrevented, true);
    assert.equal(mouse.locked, true);
  });

  test("another key put on it does the same, and Alt then nothing", () => {
    const { actions, mouse, press, bindings } = walking();
    bindings.bind({ group: "overworld", action: "freePointer" }, "KeyG", "AltLeft");
    actions.setLayers(["overworld"]);
    press("AltLeft");
    assert.equal(mouse.locked, true);
    press("KeyG");
    assert.equal(mouse.locked, false);
  });

  test("Alt+Tab away with it held: it isn't stuck, and the pointer is captured as the window comes back", () => {
    const { actions, mouse, press, blur, focus, canvas } = walking();
    actions.setLayers(["overworld"]);
    press("AltLeft");
    blur();
    assert.equal(canvas.requests.length, 1, "nothing asked while away");
    focus();
    assert.equal(mouse.locked, true);
  });

  test("Esc opens the settings, as in a fight; closed with Esc, it's captured as Esc comes up", () => {
    const { actions, mouse, escape, press, release, listen } = walking();
    actions.setLayers(["overworld"]);
    const menu = listen("menu", () => { actions.setLayers(["overworld", "settings"]); return true; });
    escape();
    assert.equal(menu.got.length, 1);
    menu.stop();
    listen("menu", () => { actions.setLayers(["overworld"]); return true; });
    mock.timers.enable({ apis: ["Date"], now: Date.now() + ESC_ECHO_MS });
    try {
      press("Escape");
      assert.equal(mouse.locked, false);
      release("Escape");
      assert.equal(mouse.locked, true);
    } finally { mock.timers.reset(); }
  });

  test("refused, a drag and the wheel still work; a walk key asks again, and one click does", async () => {
    const { actions, press, click, unclick, move, wheel, canvas } = walking("refuse");
    actions.setLayers(["overworld"]);
    await settle();
    assert.equal(canvas.requests.length, 1);
    press("KeyW");
    await settle();
    assert.equal(canvas.requests.length, 2);
    click(2);
    await settle();
    assert.equal(canvas.requests.length, 3);
    move(DRAG.startPx, 0);
    unclick(2);
    assert.deepEqual(actions.lookDelta(), { dx: DRAG.startPx, dy: 0 });
    wheel(WHEEL.notchPx);
    assert.equal(actions.poll().zoom, 1);
  });
});

describe("Actions: with Auto mouse lock off, a camera drag in the overworld captures the pointer while it's held", () => {
  const overworld = (answer?: LockAnswer) => setupWith({ autoLock: false, locked: false, answer }, "overworld");

  test("past DRAG.startPx the pointer locks, asking for raw movement; a click or a shorter drag doesn't", () => {
    for (const b of [1, 2]) {
      const { actions, move, click, unclick, canvas, mouse } = overworld();
      click(b);
      move(DRAG.startPx - 1, 0);
      unclick(b);
      actions.poll();
      assert.equal(canvas.requests.length, 0, `${b}: a click`);
      click(b);
      move(DRAG.startPx - 1, 0);
      assert.equal(canvas.requests.length, 0, `${b}: short`);
      move(1, 0);
      assert.deepEqual(canvas.requests, [{ unadjustedMovement: true }], `${b}: dragged`);
      assert.equal(mouse.locked, true);
      move(20, 0);
      assert.equal(canvas.requests.length, 1, `${b}: asked once`);
    }
  });

  test("locked, the movement turns the camera px for px as before, but the jump a browser may report as it locks", () => {
    const { actions, move, click } = overworld();
    click(2);
    move(DRAG.startPx, 0);
    assert.deepEqual(actions.lookDelta(), { dx: DRAG.startPx, dy: 0 });
    move(500, -300);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, "the first move after the lock");
    move(3, -2);
    move(4, 1);
    assert.deepEqual(actions.lookDelta(), { dx: 7, dy: -1 });
    assert.equal(actions.poll().dragging, true);
  });

  test("letting go of the button lets go of the lock, with no item turned", () => {
    const { actions, move, click, unclick, doc, mouse } = overworld();
    click(2);
    move(DRAG.startPx, 0);
    actions.lookDelta();
    unclick(2);
    assert.equal(doc.exits, 1);
    assert.equal(mouse.locked, false);
    move(5, 5);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("refused, the drag turns the camera as it did, with the pointer free", async () => {
    const { actions, move, click, unclick, canvas, doc, mouse } = overworld("refuse");
    click(2);
    move(DRAG.startPx, 0);
    await settle();
    move(5, 0);
    assert.equal(mouse.locked, false);
    assert.equal(canvas.requests.length, 1, "not asked again on every move");
    assert.deepEqual(actions.lookDelta(), { dx: DRAG.startPx + 5, dy: 0 });
    unclick(2);
    assert.equal(doc.exits, 0);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("where raw movement isn't supported, the plain lock", async () => {
    const { move, click, canvas, mouse } = overworld("noRaw");
    click(2);
    move(DRAG.startPx, 0);
    await settle();
    assert.equal(canvas.requests.length, 2);
    assert.notEqual(canvas.requests[1]?.unadjustedMovement, true);
    assert.equal(mouse.locked, true);
  });

  test("Esc or leaving the tab mid-drag ends the drag, nothing fires as the button comes up, the next drag locks again", () => {
    const { actions, move, click, unclick, escape, canvas, mouse, listen } = overworld();
    const menu = listen("menu");
    click(2);
    move(DRAG.startPx, 0);
    actions.lookDelta();
    escape();
    assert.equal(mouse.locked, false);
    move(5, 0);
    move(5, 0);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    unclick(2);
    assert.deepEqual(actions.poll().pressed, []);
    assert.deepEqual(menu.got, [], "the drag's lock, not the game's");
    click(2);
    move(DRAG.startPx, 0);
    assert.equal(canvas.requests.length, 2);
    assert.equal(mouse.locked, true);
  });

  test("a lock granted after the button came up, or a screen opened, is let go at once", () => {
    const { actions, move, click, unclick, grant, doc, mouse } = overworld("later");
    click(2);
    move(DRAG.startPx, 0);
    unclick(2);
    grant();
    assert.equal(doc.exits, 1);
    assert.equal(mouse.locked, false);
    assert.deepEqual(actions.poll().pressed, []);
    click(2);
    move(DRAG.startPx, 0);
    actions.setLayers(["overworld", "bag"]);
    grant();
    assert.equal(doc.exits, 2);
    assert.equal(mouse.locked, false);
  });

  test("in the arena, captured already, a drag neither asks for the lock nor lets go of it", () => {
    const { actions, move, click, unclick, canvas, doc } = setup("battle");
    click(2);
    move(DRAG.startPx + 1, 0);
    unclick(2);
    assert.equal(canvas.requests.length, 0);
    assert.equal(doc.exits, 0);
    assert.deepEqual(actions.poll().pressed, []);
  });

  test("a drag still held as a fight starts leaves the lock to the arena, asked again for the OS's movement", () => {
    const { actions, move, click, unclick, canvas, doc, mouse } = overworld();
    click(2);
    move(DRAG.startPx, 0);
    actions.setLayers(["battle"]);
    unclick(2);
    assert.deepEqual(canvas.requests.map((r) => r?.unadjustedMovement), [true, false]);
    assert.equal(doc.exits, 0);
    assert.equal(mouse.locked, true);
  });

  test("a right drag let go, the mouse moving on before the next poll, is still no heavy attack", () => {
    const { actions, move, click, unclick } = setup("battle");
    click(2);
    move(DRAG.startPx, 0);
    actions.poll();
    unclick(2);
    move(3, 0);
    assert.deepEqual(actions.poll().pressed, []);
  });
});

describe("Actions: a drawn bow aims with the mouse", () => {
  test("free look on, every mouse move in the arena turns the camera, with no button and no flick", () => {
    const { actions, move } = setup("battle");
    actions.setFreeLook(true);
    move(3, -2);
    move(FLICK.distancePx, 0);
    assert.deepEqual(actions.lookDelta(), { dx: 3 + FLICK.distancePx, dy: -2 });
    assert.deepEqual(actions.poll().flicks, []);
    actions.setFreeLook(false);
    move(FLICK.distancePx, 0);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    assert.deepEqual(actions.poll().flicks, ["right"]);
  });

  test("a screen over the arena doesn't turn by it, and a new layer ends it", () => {
    const { actions, move } = setup("battle");
    actions.setFreeLook(true);
    actions.setLayers(["battle", "settings"]);
    move(5, 5);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 });
    actions.setLayers(["battle"]);
    move(5, 5);
    assert.deepEqual(actions.lookDelta(), { dx: 0, dy: 0 }, "ended by the layer change");
  });
});

const FAR = FLICK.distancePx;

describe("Actions: the mouse aims and attacks", () => {
  test("a flick aims four ways: the side it moves toward, snapped to the nearest; down aims the rising cut", () => {
    const flicks = [
      [-1, 0, "lr"], [1, 0, "rl"], [0, -1, "tb"], [0, 1, "bt"],
      [-1, -0.6, "lr"], [-0.6, -1, "tb"], [1, 0.6, "rl"], [0.6, 1, "bt"], [-0.6, 1, "bt"], [1, -0.6, "rl"],
    ] as const;
    for (const [x, y, way] of flicks) {
      const { aim, move } = setup();
      move(x * FAR / 2, y * FAR / 2);
      move(x * FAR / 2, y * FAR / 2);
      assert.equal(aim(way === "tb" ? "lr" : "tb"), way, `${x},${y}`);
    }
  });

  test("no key aims: the old grid keys are free", () => {
    for (const key of ["KeyU", "KeyI", "KeyO", "KeyJ", "KeyL", "KeyM", "Comma", "Period"]) {
      const { aim, press } = setup();
      press(key);
      assert.equal(aim("lr"), "lr", key);
    }
  });

  test("a left click is a light attack, a right click a heavy one", () => {
    const { attack, click, unclick } = setup();
    click(0);
    assert.equal(attack(), "light");
    unclick(0);
    click(2);
    unclick(2);
    assert.equal(attack(), "heavy");
  });

  test("K stabs, left Shift blocks (a tap shorter than a step too)", () => {
    const { read, press, release } = setup();
    press("KeyK");
    assert.equal(read().attack, "stab");
    press("ShiftLeft");
    release("ShiftLeft");
    assert.equal(read().block, true);
    press("ShiftLeft");
    assert.equal(read().block, true, "held");
    release("ShiftLeft");
    assert.equal(read().block, false);
  });

  test("the back side button stabs (K too); the scroll wheel doesn't", () => {
    const { read, click, wheel } = setup();
    click(3);
    assert.equal(read().attack, "stab");
    wheel(WHEEL.notchPx);
    wheel(-WHEEL.notchPx, WHEEL.restMs);
    assert.equal(read().attack, null);
  });

  test("small or slow movement never flicks", () => {
    const { aims, move } = setup();
    move(FAR - 1, 0);
    for (let i = 0; i < 20; i++) move(FAR / 4, 0, i === 0 ? FLICK.windowMs : FLICK.windowMs / 3);
    assert.deepEqual(aims(), []);
  });

  test("one long sweep, however long, is one flick", () => {
    const { aims, move } = setup();
    for (let i = 0; i < 40; i++) move(FAR / 4, i % 3 === 0 ? 2 : 0, 8);
    assert.deepEqual(aims(), ["right"]);
  });

  test("turning back at once flicks the other way, with no pause needed", () => {
    const { aims, move } = setup();
    move(FAR, 0);
    move(-FAR / 2, 0);
    move(-FAR / 2, 0);
    assert.deepEqual(aims(), ["right", "left"]);
  });

  test("after a rest, a move the same way flicks again", () => {
    const { aims, move } = setup();
    move(FAR, 0);
    move(FAR, 0, FLICK.restMs + 1);
    assert.deepEqual(aims(), ["right", "right"]);
  });

  test("the sensitivity scales the distance", () => {
    const { aims, move, mouseSettings } = setup();
    mouseSettings.setFlickSensitivity(2);
    move(FAR / 2, 0);
    assert.deepEqual(aims(), ["right"]);
    mouseSettings.setFlickSensitivity(0.5);
    move(0, -FAR, FLICK.restMs + 1);
    assert.deepEqual(aims(), []);
    move(0, -FAR);
    assert.deepEqual(aims(), ["up"]);
  });

  test("a middle-button drag turns the camera and never flicks", () => {
    const { actions, aims, move, click, unclick } = setup();
    click(1);
    move(FAR, 0);
    unclick(1);
    assert.deepEqual(aims(), []);
    assert.deepEqual(actions.lookDelta(), { dx: FAR, dy: 0 });
  });

  test("only in the arena, with nothing over it", () => {
    for (const layers of [["overworld"], ["battle", "settings"], ["overworld", "bag"]] as Layer[][]) {
      const { actions, aims, move } = setup(...layers);
      move(FAR, 0);
      actions.setLayers(["battle"]);
      assert.deepEqual(aims(), [], layers.join());
    }
  });

  test("two flicks in one tick: the later, a downward one too", () => {
    const { aim, move } = setup();
    move(FAR, 0);
    move(-FAR, 0);
    assert.equal(aim(), "lr");
    move(FAR, 0, FLICK.restMs + 1);
    move(0, FAR);
    assert.equal(aim(), "bt");
  });

  test("a flick is in one poll only", () => {
    const { aims, move } = setup();
    move(FAR, 0);
    assert.deepEqual(aims(), ["right"]);
    assert.deepEqual(aims(), []);
  });
});

describe("Actions: the scroll wheel zooms", () => {
  test("a mouse wheel's notch is one notch of zoom: down (toward you) out, up in", () => {
    for (const layer of ["battle", "overworld"] as const) {
      const { actions, wheel } = setup(layer);
      wheel(WHEEL.notchPx);
      assert.equal(actions.poll().zoom, 1, layer);
      assert.equal(actions.poll().zoom, 0, `${layer}: once`);
      wheel(-WHEEL.notchPx, WHEEL.restMs);
      wheel(-WHEEL.notchPx);
      assert.equal(actions.poll().zoom, -2, layer);
    }
  });

  test("one event is a notch at most; a wheel counting in lines is a notch to three", () => {
    const { actions, wheel } = setup();
    wheel(5 * WHEEL.notchPx);
    assert.equal(actions.poll().zoom, 1);
    wheel(3, 16, 1);
    assert.ok(Math.abs(actions.poll().zoom - 1) < 1e-9, "three lines, straight after: a notch");
  });

  test("a trackpad's stream counts by its pixels, but the first after a rest is a whole notch (a slow wheel's)", () => {
    const { actions, wheel } = setup();
    wheel(4, WHEEL.restMs);
    assert.equal(actions.poll().zoom, 1, "a lone small event: a notch");
    for (let i = 0; i < 10; i++) wheel(10, 16);
    assert.ok(Math.abs(actions.poll().zoom - 1) < 1e-9, "a stream: its pixels' share");
  });

  test("under a screen the wheel does nothing", () => {
    const { actions, wheel } = setup("battle", "settings");
    wheel(WHEEL.notchPx);
    actions.setLayers(["battle"]);
    assert.equal(actions.poll().zoom, 0);
  });
});
