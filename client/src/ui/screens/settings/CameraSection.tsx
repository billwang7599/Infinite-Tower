import { CAMERA_SENSITIVITY, FLICK_SENSITIVITY } from "@infinite-tower/shared";
import type { CameraSettings } from "../../../settings/camera.js";
import type { MouseSettings } from "../../../settings/mouse.js";
import { Segmented } from "../../components/Segmented.js";
import { useStore } from "../../useStore.js";
import { CalmFxRow } from "./CalmFxRow.js";
import { SettingGroup, SettingRow } from "./SettingRow.js";
import { Slider } from "./Slider.js";
import { FOCUS_RING } from "./styles.js";

const BATTLE_VIEWS = [
  { value: "shoulder", label: "Over the shoulder" }, { value: "firstPerson", label: "First person" },
] as const;

export function CameraSection({ camera, mouse }: { camera: CameraSettings; mouse: MouseSettings }) {
  const sensitivity = useStore(camera, (s) => s.sensitivity);
  const battleView = useStore(camera, (s) => s.battleView);
  const flick = useStore(mouse, (s) => s.flickSensitivity);
  const autoLock = useStore(mouse, (s) => s.autoLock);
  return (
    <SettingGroup id="camera-settings" title="Camera and mouse">
      <SettingRow htmlFor="camera-sensitivity" label="Sensitivity"
        hint="Right or middle drag and the arrow keys, unlocked">
        <Slider
          id="camera-sensitivity" min={CAMERA_SENSITIVITY.min} max={CAMERA_SENSITIVITY.max}
          step={CAMERA_SENSITIVITY.step} value={sensitivity} set={(v) => camera.setSensitivity(v)}
          isDefault={camera.sensitivityIsDefault()} reset={() => camera.reset()}
        />
      </SettingRow>
      <SettingRow htmlFor="battle-view" label="Battle view" hint="How a fight is seen; changes at once, mid-fight too">
        <Segmented
          id="battle-view" label="Battle view" options={BATTLE_VIEWS} value={battleView}
          pick={(v) => camera.setBattleView(v)}
        />
      </SettingRow>
      <SettingRow htmlFor="flick-sensitivity" label="Flick sensitivity" hint="Higher: a shorter flick of the mouse aims">
        <Slider
          id="flick-sensitivity" min={FLICK_SENSITIVITY.min} max={FLICK_SENSITIVITY.max}
          step={FLICK_SENSITIVITY.step} value={flick} set={(v) => mouse.setFlickSensitivity(v)}
          isDefault={flick === FLICK_SENSITIVITY.default}
          reset={() => mouse.setFlickSensitivity(FLICK_SENSITIVITY.default)}
        />
      </SettingRow>
      <SettingRow htmlFor="mouse-auto-lock" label="Auto mouse lock"
        hint="Capture the mouse as a fight starts or a menu over it closes, without a click">
        <input
          id="mouse-auto-lock" type="checkbox" checked={autoLock}
          onChange={(e) => mouse.setAutoLock(e.currentTarget.checked)} className={`shrink-0 cursor-pointer ${FOCUS_RING}`}
        />
      </SettingRow>
      <CalmFxRow camera={camera} />
    </SettingGroup>
  );
}
