/**
 * The arena camera's sensitivity (one multiplier, for the mouse and keys alike), the overworld camera's turns and
 * fewer flashes in fights. A battle view in an old save is dropped: fights have one view.
 */
import { CAMERA_SENSITIVITY, OVERWORLD_CAMERA_ANGLES, type SavedSettings } from "@infinite-tower/shared";
import { Store } from "../ui/store.js";
import { savedOnSlider, snapToSlider } from "./slider.js";

type SavedCamera = SavedSettings["camera"];

interface CameraPrefs {
  sensitivity: number;
  overworldTurns: number;
  /** Fewer flashes and less shake in fights (visuals/battle/fx/tier.ts). */
  calmFx: boolean;
}

export class CameraSettings extends Store<CameraPrefs> {
  constructor() {
    super({ sensitivity: CAMERA_SENSITIVITY.default, overworldTurns: 0, calmFx: false });
  }

  /** Anything unreadable or out of range falls back to the default. */
  restore(saved: SavedCamera): void {
    const turns = saved?.overworldTurns;
    const turnsOk = Number.isFinite(turns) && turns! >= 0 && turns! < OVERWORLD_CAMERA_ANGLES;
    this.set({
      sensitivity: savedOnSlider(CAMERA_SENSITIVITY, saved?.sensitivity, CAMERA_SENSITIVITY.default),
      overworldTurns: turnsOk ? turns! : 0,
      calmFx: saved?.calmFx === true,
    });
  }

  toSaved(): NonNullable<SavedCamera> {
    const { sensitivity, overworldTurns, calmFx } = this.get();
    return {
      ...(this.sensitivityIsDefault() ? {} : { sensitivity }), ...(overworldTurns === 0 ? {} : { overworldTurns }),
      ...(calmFx ? { calmFx } : {}),
    };
  }

  setCalmFx(calmFx: boolean): void {
    this.set({ calmFx });
  }

  setSensitivity(value: number): void {
    this.set({ sensitivity: snapToSlider(CAMERA_SENSITIVITY, value) });
  }

  /** In quarter turns, any part of one. */
  turnOverworld(by: number): void {
    const turns = (this.get().overworldTurns + by) % OVERWORLD_CAMERA_ANGLES;
    this.set({ overworldTurns: (turns + OVERWORLD_CAMERA_ANGLES) % OVERWORLD_CAMERA_ANGLES });
  }

  override reset(): void {
    this.setSensitivity(CAMERA_SENSITIVITY.default);
  }

  sensitivityIsDefault(): boolean {
    return this.get().sensitivity === CAMERA_SENSITIVITY.default;
  }
}
