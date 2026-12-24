import { CAMERA_SENSITIVITY, FLICK_SENSITIVITY } from "@infinite-tower/shared";
import type { CameraSettings } from "../../../settings/camera.js";
import type { MouseSettings } from "../../../settings/mouse.js";
import { useStore } from "../../useStore.js";
import { CalmFxRow } from "./CalmFxRow.js";
import { SettingGroup, SettingRow } from "./SettingRow.js";
import { Slider } from "./Slider.js";
import { FOCUS_RING } from "./styles.js";

export function CameraSection({ camera, mouse }: { camera: CameraSettings; mouse: MouseSettings }) {
  const sensitivity = useStore(camera, (s) => s.sensitivity);
  const flick = useStore(mouse, (s) => s.flickSensitivity);
  const autoLock = useStore(mouse, (s) => s.autoLock);
  return (
    <SettingGroup id="camera-settings" title="Camera and mouse">
      <SettingRow htmlFor="camera-sensitivity" label="Sensitivity"
        hint="The mouse on the overworld, right or middle drag, and the arrow keys">
        <Slider
          id="camera-sensitivity" min={CAMERA_SENSITIVITY.min} max={CAMERA_SENSITIVITY.max}
          step={CAMERA_SENSITIVITY.step} value={sensitivity} set={(v) => camera.setSensitivity(v)}
          isDefault={camera.sensitivityIsDefault()} reset={() => camera.reset()}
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
        hint="The mouse turns the camera as you walk, and is held in fights, without a click. Off: hold right click and drag">
        <input
          id="mouse-auto-lock" type="checkbox" checked={autoLock}
          onChange={(e) => mouse.setAutoLock(e.currentTarget.checked)} className={`shrink-0 cursor-pointer ${FOCUS_RING}`}
        />
      </SettingRow>
      <CalmFxRow camera={camera} />
    </SettingGroup>
  );
}
