import type { CameraSettings } from "../../../settings/camera.js";
import { useStore } from "../../useStore.js";
import { SettingRow } from "./SettingRow.js";
import { FOCUS_RING } from "./styles.js";

export function CalmFxRow({ camera }: { camera: CameraSettings }) {
  const calm = useStore(camera, (s) => s.calmFx);
  return (
    <SettingRow htmlFor="calm-fx" label="Reduce flashes and shake"
      hint="Dimmer hit flashes, and less camera shake and punch in fights">
      <input
        id="calm-fx" type="checkbox" checked={calm}
        onChange={(e) => camera.setCalmFx(e.currentTarget.checked)} className={`shrink-0 cursor-pointer ${FOCUS_RING}`}
      />
    </SettingRow>
  );
}
