import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Mouse, shouldAutoLock } from "../../src/core/mouse.js";
import { fakePointerLock, settle, type LockAnswer } from "../fixtures/pointer-lock.js";

function setup(answer: LockAnswer = "grant") {
  const { win, doc, canvas, grant, escape, letGo, blur, focus } = fakePointerLock(answer);
  const mouse = new Mouse(canvas as unknown as HTMLCanvasElement, doc as unknown as Document, win);
  const click = (button = 0) =>
    canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button, buttons: [1, 4, 2][button] }));
  const changes: { locked: boolean; byPlayer: boolean }[] = [];
  mouse.onLock((locked, byPlayer) => changes.push({ locked, byPlayer }));
  return { mouse, canvas, doc, click, escape, letGo, grant, blur, focus, changes };
}

describe("shouldAutoLock", () => {
  const base = { wasLockable: false, lockable: true, autoLock: true, locked: false };

  test("locks as the mouse becomes capturable (a battle starts, a screen over it closes)", () => {
    assert.equal(shouldAutoLock(base), true);
  });

  test("not with the setting off", () => {
    assert.equal(shouldAutoLock({ ...base, autoLock: false }), false);
  });

  test("not while it stays capturable, so a lock let go with Esc mid-fight stays let go", () => {
    assert.equal(shouldAutoLock({ ...base, wasLockable: true }), false);
  });

  test("not when it isn't capturable, nor when it's already locked", () => {
    assert.equal(shouldAutoLock({ ...base, lockable: false }), false);
    assert.equal(shouldAutoLock({ ...base, wasLockable: true, lockable: false }), false);
    assert.equal(shouldAutoLock({ ...base, locked: true }), false);
  });
});

describe("Mouse lock", () => {
  test("with auto lock on, becoming lockable asks for the lock, once", () => {
    const { mouse, canvas } = setup();
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    assert.equal(canvas.requests.length, 1);
    assert.equal(mouse.locked, true);
    mouse.setLockable(true, { autoLock: true });
    assert.equal(canvas.requests.length, 1);
  });

  test("Esc held as it becomes wanted, the lock waits for Esc to come up; not wanted by then, nothing's asked", () => {
    const { mouse, canvas } = setup();
    mouse.setLockable(true, { autoLock: true }, true);
    assert.equal(canvas.requests.length, 0);
    mouse.lockIfDue();
    mouse.lockIfDue();
    assert.equal(canvas.requests.length, 1);
    assert.equal(mouse.locked, true);
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true }, true);
    mouse.setLockable(false, { autoLock: true });
    mouse.lockIfDue();
    assert.equal(canvas.requests.length, 1);
  });

  test("with auto lock off, nothing is asked until a click", () => {
    const { mouse, canvas, click } = setup();
    mouse.setLockable(false, { autoLock: false });
    mouse.setLockable(true, { autoLock: false });
    assert.equal(canvas.requests.length, 0);
    click();
    assert.equal(canvas.requests.length, 1);
    assert.equal(mouse.locked, true);
  });

  test("a press with any button on the game asks for it", () => {
    for (const button of [0, 1, 2]) {
      const { mouse, canvas, click } = setup();
      mouse.setLockable(true, { autoLock: false });
      click(button);
      assert.equal(canvas.requests.length, 1, `${button}`);
      assert.equal(mouse.locked, true);
    }
  });

  test("a drag's lock asks for raw movement; still held as the mouse becomes wanted, it's asked again for the OS's", () => {
    const { mouse, canvas } = setup();
    mouse.lockWhileHeld(["Mouse2"]);
    mouse.setLockable(true, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    assert.deepEqual(canvas.requests, [{ unadjustedMovement: true }, { unadjustedMovement: false }]);
    assert.equal(mouse.locked, true);
  });

  test("a lock lost while still wanted is the player's (Esc); let go by the game or with the window's focus, it isn't", () => {
    const { mouse, escape, changes } = setup();
    mouse.setLockable(true, { autoLock: true });
    escape();
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    mouse.setLockable(false, { autoLock: true });
    assert.deepEqual(changes, [
      { locked: true, byPlayer: false }, { locked: false, byPlayer: true },
      { locked: true, byPlayer: false }, { locked: false, byPlayer: false },
    ]);
    const lostFocus = setup();
    lostFocus.mouse.setLockable(true, { autoLock: true });
    lostFocus.blur();
    assert.deepEqual(lostFocus.changes.at(-1), { locked: false, byPlayer: false });
  });

  test("a click asks nothing while the mouse isn't wanted", () => {
    const { mouse, canvas, click } = setup();
    mouse.setLockable(false, { autoLock: true });
    click();
    assert.equal(canvas.requests.length, 0);
  });

  test("a refused request is dropped quietly, and a click still asks", async () => {
    const { mouse, canvas, click } = setup("refuse");
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    await settle();
    assert.equal(mouse.locked, false);
    click();
    await settle();
    assert.equal(canvas.requests.length, 2);
    await assert.doesNotReject(mouse.lock());
  });

  test("let go with Esc mid-fight, it isn't taken back; leaving and coming back locks again", () => {
    const { mouse, canvas, escape } = setup();
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    escape();
    assert.equal(mouse.locked, false);
    mouse.setLockable(true, { autoLock: true });
    assert.equal(canvas.requests.length, 1);
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    assert.equal(canvas.requests.length, 2);
    assert.equal(mouse.locked, true);
  });

  test("no longer lockable (leaving the battle, a screen opens) lets go of the lock", () => {
    const { mouse, doc } = setup();
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    mouse.setLockable(false, { autoLock: true });
    assert.equal(doc.exits, 1);
    assert.equal(mouse.locked, false);
  });

  test("a lock granted after the mouse stopped being wanted is let go at once", () => {
    const { mouse, doc, grant } = setup("later");
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true });
    mouse.setLockable(false, { autoLock: true });
    grant();
    assert.equal(doc.exits, 1);
    assert.equal(mouse.locked, false);
  });

  test("lost with the window's focus, it's asked for again as the window gets it back, not before", () => {
    const { mouse, canvas, blur, focus } = setup();
    mouse.setLockable(true, { autoLock: true });
    blur();
    assert.equal(canvas.requests.length, 1);
    focus();
    assert.equal(canvas.requests.length, 2);
    assert.equal(mouse.locked, true);
  });

  test("newly wanted while another window has the focus, it waits for this one's", () => {
    const { mouse, canvas, blur, focus } = setup();
    blur();
    mouse.setLockable(true, { autoLock: true });
    assert.equal(canvas.requests.length, 0);
    focus();
    assert.equal(mouse.locked, true);
  });

  test("let go with Esc, the window's focus coming back doesn't take it again", () => {
    const { mouse, canvas, escape, focus } = setup();
    mouse.setLockable(true, { autoLock: true });
    escape();
    focus();
    assert.equal(canvas.requests.length, 1);
  });

  test("refused, the next key press asks again; never after an Esc, or once it isn't wanted", async () => {
    const refused = setup("refuse");
    refused.mouse.setLockable(true, { autoLock: true });
    await settle();
    refused.mouse.lockIfRefused();
    await settle();
    assert.equal(refused.canvas.requests.length, 2);
    refused.mouse.setLockable(false, { autoLock: true });
    refused.mouse.lockIfRefused();
    assert.equal(refused.canvas.requests.length, 2);
    const escaped = setup();
    escaped.mouse.setLockable(true, { autoLock: true });
    escaped.escape();
    escaped.mouse.lockIfRefused();
    assert.equal(escaped.canvas.requests.length, 1);
  });

  test("where there's no raw movement it's asked once, then only the plain lock", async () => {
    const { mouse, canvas } = setup("noRaw");
    mouse.setLockable(true, { autoLock: true, raw: true });
    await settle();
    mouse.setLockable(false, { autoLock: true });
    mouse.setLockable(true, { autoLock: true, raw: true });
    await settle();
    assert.deepEqual(canvas.requests.map((r) => r?.unadjustedMovement), [true, false, false]);
    assert.equal(mouse.locked, true);
  });
});

describe("wanted again before the browser has let go", () => {
  const auto = { autoLock: true };
  /** Captured, let go by the game for a screen, and the screen closed before the browser confirmed it. */
  function reopened(wish = auto, escHeld = false) {
    const it = setup();
    it.mouse.setLockable(true, wish);
    if (!it.mouse.locked) it.click();
    it.doc.slowExit = true;
    it.mouse.setLockable(false, wish);
    it.mouse.setLockable(true, wish, escHeld);
    it.changes.length = 0;
    return it;
  }
  const GAME = { locked: false, byPlayer: false }, PLAYER = { locked: false, byPlayer: true };
  const TAKEN = { locked: true, byPlayer: false };

  test("it isn't the player's Esc, and the mouse is taken back, once", () => {
    const { canvas, letGo, changes } = reopened();
    assert.equal(canvas.requests.length, 1);
    letGo();
    assert.deepEqual(changes, [GAME, TAKEN]);
    assert.equal(canvas.requests.length, 2);
  });

  test("a real Esc after such a release still counts, and the mouse stays let go", () => {
    const { mouse, canvas, letGo, escape, changes } = reopened();
    letGo();
    escape();
    assert.deepEqual(changes, [GAME, TAKEN, PLAYER]);
    assert.equal(mouse.locked, false);
    assert.equal(canvas.requests.length, 2);
  });

  test("so does one after a release confirmed while the screen was still up", () => {
    const { mouse, doc, letGo, escape, changes } = setup();
    mouse.setLockable(true, auto);
    doc.slowExit = true;
    mouse.setLockable(false, auto);
    letGo();
    mouse.setLockable(true, auto);
    escape();
    assert.deepEqual(changes, [TAKEN, GAME, TAKEN, PLAYER]);
  });

  test("asked for twice (a second screen, quickly), it's one release, and a real Esc after it still counts", () => {
    const { mouse, letGo, escape, changes } = reopened();
    mouse.setLockable(false, auto);
    mouse.setLockable(false, auto);
    mouse.setLockable(true, auto);
    letGo();
    escape();
    assert.deepEqual(changes, [GAME, TAKEN, PLAYER]);
  });

  test("with auto lock off it stays let go until a click, and an Esc after that counts", () => {
    const { canvas, letGo, click, escape, changes } = reopened({ autoLock: false });
    letGo();
    assert.deepEqual(changes, [GAME]);
    assert.equal(canvas.requests.length, 1);
    click();
    escape();
    assert.deepEqual(changes, [GAME, TAKEN, PLAYER]);
  });

  test("closed with an Esc still down, it's taken back as Esc comes up", () => {
    const { mouse, canvas, letGo } = reopened(auto, true);
    letGo();
    assert.equal(canvas.requests.length, 1);
    mouse.lockIfDue();
    mouse.setLockable(true, auto);
    assert.equal(canvas.requests.length, 2);
    assert.equal(mouse.locked, true);
  });

  test("closed with an Esc that came up before the browser let go, it's taken back at once", () => {
    const { mouse, letGo } = reopened(auto, true);
    mouse.lockIfDue();
    mouse.setLockable(true, auto);
    letGo();
    assert.equal(mouse.locked, true);
  });

  test("let go as the window lost its focus, it's taken back with the focus, and an Esc after that counts", () => {
    const { mouse, canvas, blur, focus, escape, changes } = reopened();
    blur();
    assert.equal(canvas.requests.length, 1);
    focus();
    assert.equal(canvas.requests.length, 2);
    assert.equal(mouse.locked, true);
    escape();
    assert.deepEqual(changes, [GAME, TAKEN, PLAYER]);
  });

  test("a refusal to give it back is asked again on a key", async () => {
    const { mouse, canvas, letGo } = reopened();
    const { requestPointerLock } = canvas;
    canvas.requestPointerLock = () => Promise.reject(new DOMException("refused", "NotAllowedError"));
    letGo();
    await settle();
    assert.equal(mouse.locked, false);
    canvas.requestPointerLock = requestPointerLock;
    mouse.lockIfRefused();
    assert.equal(mouse.locked, true);
  });

  test("a drag's release too; the other kind of movement is asked for only once it's let go", () => {
    const { mouse, canvas, doc, letGo, click, escape, changes } = setup();
    click(2);
    mouse.lockWhileHeld(["Mouse2"]);
    doc.slowExit = true;
    canvas.dispatchEvent(Object.assign(new Event("pointerdown"), { button: 2, buttons: 0 }));
    assert.equal(doc.exits, 1);
    mouse.setLockable(true, auto);
    assert.equal(canvas.requests.length, 1);
    letGo();
    escape();
    assert.deepEqual(changes, [TAKEN, GAME, TAKEN, PLAYER]);
    assert.deepEqual(canvas.requests, [{ unadjustedMovement: true }, { unadjustedMovement: false }]);
  });

  test("a late-answered request's release too", () => {
    const { mouse, doc, grant, letGo, escape, changes } = setup("later");
    mouse.setLockable(true, auto);
    mouse.setLockable(false, auto);
    doc.slowExit = true;
    grant();
    mouse.setLockable(true, auto);
    letGo();
    grant();
    escape();
    assert.deepEqual(changes, [TAKEN, GAME, TAKEN, PLAYER]);
  });
});
