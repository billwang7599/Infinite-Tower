/**
 * Mouse / trackpad, its buttons named by MouseEvent.button ("Mouse0" the left). While the game wants it (the world with
 * nothing over it, a fight or the overworld) it's captured (pointer lock) by Auto mouse lock, or by a press on the
 * canvas, and let go with Esc. A fight hears it only while it's captured. Where it isn't wanted (a screen is up, the
 * free-pointer key is held) it counts on the canvas as it is, captured only while a camera drag lasts.
 */
import { clamp } from "@infinite-tower/shared";
import { Buttons } from "./buttons.js";

interface LockChange {
  /** Whether the current mode wanted the mouse before, and now. */
  wasLockable: boolean;
  lockable: boolean;
  autoLock: boolean;
  locked: boolean;
}

/**
 * Capture the mouse without a click only at the moment it becomes wanted (a fight starts, or a screen over it closes).
 * So a lock lost some other way stays let go until the player clicks.
 */
export function shouldAutoLock({ wasLockable, lockable, autoLock, locked }: LockChange): boolean {
  return autoLock && lockable && !wasLockable && !locked;
}

/** How the current mode wants the mouse, when it does. */
export interface LockWish {
  /** Capture it without a click. */
  autoLock: boolean;
  /** Ask for raw movement (no acceleration), where there is any. */
  raw?: boolean;
  /** It counts uncaptured too, so a browser that refuses the capture still leaves the drag and the wheel. */
  loose?: boolean;
}

type MoveListener = (dx: number, dy: number, atMs: number) => void;
type LockListener = (locked: boolean, byPlayer: boolean) => void;
/** Notches of a mouse wheel: + toward you. */
type WheelListener = (notches: number) => void;

const BUTTON_BITS = [1, 4, 2, 8, 16];
// A trackpad's scroll is a stream of small events, each its pixels' share of a notch (one event a notch at most); the
// first after a rest is a whole notch, as macOS sends a slow wheel's notch as a few pixels.
export const WHEEL = { notchPx: 100, linesPerNotch: 3, restMs: 150 } as const;

export class Mouse extends Buttons {
  private moved: MoveListener = () => {};
  private wheeled: WheelListener = () => {};
  private lockChanged: LockListener = () => {};
  private lastWheelMs = -Infinity;
  locked = false;
  /** Only capture the mouse when the current mode wants it. */
  private lockable = false;
  private autoLockDue = false;
  private wish: LockWish = { autoLock: false };
  /** The browser said no (Chrome does for a second after an Esc, without a click or a key): ask again on a key. */
  private refused = false;
  /** Captured as the window lost its focus: taken back as it returns. */
  private lostToBlur = false;
  /** The game asked the browser to let go, which it confirms a moment later: that change isn't the player's Esc. */
  private lettingGo = false;
  private escHeld = false;
  private rawSupported = true;
  private rawMovement = false;
  private dragLockButtons: readonly string[] | null = null;
  private skipNextMove = false;

  constructor(
    private readonly canvas: HTMLCanvasElement, private readonly doc: Document = document, win: Window = window,
  ) {
    super();
    doc.addEventListener("pointerlockchange", () => {
      const was = this.locked, byGame = this.lettingGo;
      this.lettingGo = false;
      this.locked = doc.pointerLockElement === canvas;
      if (this.locked) this.refused = this.lostToBlur = false;
      else if (was && this.lockable && !doc.hasFocus()) this.lostToBlur = true;
      if (this.locked !== was) {
        this.lockChanged(this.locked, !this.locked && !byGame && this.lockable && doc.hasFocus());
      }
      if (!this.locked) {
        this.dragLockButtons = null;
        this.releaseAll();
        // Wanted again before the browser had let go (a screen opened and closed at once): taken back.
        if (byGame && this.lockable && this.wish.autoLock) {
          this.autoLockDue = true;
          if (!this.escHeld) this.lockIfDue();
        }
      } else if (this.lockable || this.dragLockButtons) {
        // A browser may report the jump into the lock as the first move after it.
        if (!was) this.skipNextMove = true;
      } else {
        // A request answered after the game stopped wanting the mouse, or after the drag.
        this.letGo();
      }
    });
    // Babylon's scene cancels every pointerdown, and then the browser sends no mousedown, mouseup or held mousemove.
    canvas.addEventListener("pointerdown", (e) => {
      this.button(e);
      if (!this.locked && this.lockable) void this.lock(this.wish.raw);
    });
    win.addEventListener("focus", () => {
      if (this.lostToBlur && this.wish.autoLock) this.autoLockDue = this.lockable;
      this.lostToBlur = false;
      this.lockIfDue();
    });
    win.addEventListener("pointerup", (e) => this.button(e));
    doc.addEventListener("pointermove", (e) => {
      // A button pressed or let go while another is down.
      if (e.button >= 0) this.button(e);
      const skip = this.skipNextMove;
      this.skipNextMove = false;
      if (this.counts && !skip) this.moved(e.movementX, e.movementY, e.timeStamp);
    });
    canvas.addEventListener("wheel", (e) => {
      if (!this.counts || e.deltaY === 0) return;
      e.preventDefault();
      const notches = e.deltaMode === 0 ? e.deltaY / WHEEL.notchPx
        : e.deltaMode === 1 ? e.deltaY / WHEEL.linesPerNotch : Math.sign(e.deltaY);
      const rested = e.timeStamp - this.lastWheelMs >= WHEEL.restMs;
      this.lastWheelMs = e.timeStamp;
      this.wheeled(rested ? Math.sign(notches) : clamp(notches, -1, 1));
    }, { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("auxclick", (e) => e.preventDefault());
  }

  private get counts(): boolean {
    return this.locked || !this.lockable || !!this.wish.loose;
  }

  private button(e: MouseEvent): void {
    const name = `Mouse${e.button}`;
    if ((e.buttons & (BUTTON_BITS[e.button] ?? 0)) !== 0) {
      if (this.counts) this.press(name);
      return;
    }
    this.release(name);
    if (this.dragLockButtons && !this.dragLockButtons.some((b) => this.held.has(b))) {
      this.dragLockButtons = null;
      if (this.locked) this.letGo();
    }
  }

  onMove(listener: MoveListener): void {
    this.moved = listener;
  }

  onWheel(listener: WheelListener): void {
    this.wheeled = listener;
  }

  onLock(listener: LockListener): void {
    this.lockChanged = listener;
  }

  /** Whether the current mode wants the mouse: let go of it if not; newly wanted, captured if `autoLock`, Esc up. */
  setLockable(lockable: boolean, wish: LockWish, escHeld = false): void {
    const wasLockable = this.lockable, { autoLock, raw = false } = wish;
    this.lockable = lockable;
    this.wish = wish;
    this.escHeld = escHeld;
    if (lockable) this.dragLockButtons = null;
    else this.refused = this.lostToBlur = false;
    this.autoLockDue = lockable
      && (this.autoLockDue || shouldAutoLock({ wasLockable, lockable, autoLock, locked: this.locked }));
    // Captured already (from the overworld into a fight, or back): only the kind of movement is asked again.
    const rawChanges = this.rawMovement !== (raw && this.rawSupported);
    if (lockable && this.locked && !this.lettingGo && rawChanges) void this.lock(raw);
    if (!escHeld) this.lockIfDue();
    if (!lockable) this.unlock();
  }

  /** Not while another window has the focus: it waits for this one's. */
  lockIfDue(): void {
    if (this.autoLockDue && !this.doc.hasFocus()) return;
    if (this.autoLockDue && !this.locked) void this.lock(this.wish.raw);
    this.autoLockDue = false;
  }

  /** On a key press, which a browser takes for the player's say-so: asks again for a capture it refused. */
  lockIfRefused(): void {
    if (this.refused && this.lockable && !this.locked) void this.lock(this.wish.raw);
  }

  lockWhileHeld(buttons: readonly string[]): void {
    if (this.locked || this.lockable) return;
    this.dragLockButtons = buttons;
    void this.lock(true);
  }

  /** Never rejects: a browser may refuse without a recent click (then a press on the canvas asks again). */
  async lock(unadjustedMovement = false): Promise<void> {
    unadjustedMovement &&= this.rawSupported;
    this.rawMovement = unadjustedMovement;
    try {
      await this.canvas.requestPointerLock?.({ unadjustedMovement });
    } catch (e) {
      if (unadjustedMovement && e instanceof DOMException && e.name === "NotSupportedError") {
        this.rawSupported = false;
        await this.lock(false);
      } else this.refused = this.lockable && this.wish.autoLock;
    }
  }

  /** Lets go of the pointer lock and forgets all buttons. */
  unlock(): void {
    this.dragLockButtons = null;
    if (this.locked) this.letGo();
    this.releaseAll(true);
  }

  private letGo(): void {
    this.lettingGo = true;
    this.doc.exitPointerLock();
  }
}
