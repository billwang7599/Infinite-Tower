/**
 * The arena camera's sensitivity (one multiplier, for the mouse and keys alike), the overworld camera's turns and how
 * a fight is seen.
 */
import {
  BATTLE_VIEWS, CAMERA_SENSITIVITY, OVERWORLD_CAMERA_ANGLES, type BattleView, type SavedSettings,
} from "@infinite-tower/shared";
import { Store } from "../ui/store.js";
import { savedOnSlider, snapToSlider } from "./slider.js";

type SavedCamera = SavedSettings["camera"];

interface CameraPrefs {
  sensitivity: number;
  overworldTurns: number;
  battleView: BattleView;
  /** Fewer flashes and less shake in fights (visuals/battle/fx/tier.ts). */
  calmFx: boolean;
}

const BATTLE_VIEW_DEFAULT: BattleView = "shoulder";

export class CameraSettings extends Store<CameraPrefs> {
  constructor() {
    super({ sensitivity: CAMERA_SENSITIVITY.default, overworldTurns: 0, battleView: BATTLE_VIEW_DEFAULT, calmFx: false });
  }

  /** Anything unreadable or out of range falls back to the default. */
  restore(saved: SavedCamera): void {
    const turns = saved?.overworldTurns;
    const turnsOk = Number.isFinite(turns) && turns! >= 0 && turns! < OVERWORLD_CAMERA_ANGLES;
    this.set({
      sensitivity: savedOnSlider(CAMERA_SENSITIVITY, saved?.sensitivity, CAMERA_SENSITIVITY.default),
      overworldTurns: turnsOk ? turns! : 0,
      battleView: BATTLE_VIEWS.find((view) => view === saved?.battleView) ?? BATTLE_VIEW_DEFAULT,
      calmFx: saved?.calmFx === true,
    });
  }

  toSaved(): NonNullable<SavedCamera> {
    const { sensitivity, overworldTurns, battleView, calmFx } = this.get();
    return {
      ...(this.sensitivityIsDefault() ? {} : { sensitivity }), ...(overworldTurns === 0 ? {} : { overworldTurns }),
      ...(battleView === BATTLE_VIEW_DEFAULT ? {} : { battleView }), ...(calmFx ? { calmFx } : {}),
    };
  }

  setCalmFx(calmFx: boolean): void {
    this.set({ calmFx });
  }

  setBattleView(battleView: BattleView): void {
    this.set({ battleView });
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
