import type { CameraSettings } from "../../../settings/camera.js";
import { useStore } from "../../useStore.js";
import { FOCUS_RING, SETTING_LABEL, SETTING_ROW } from "./styles.js";

export function CalmFxRow({ camera }: { camera: CameraSettings }) {
  const calm = useStore(camera, (s) => s.calmFx);
  return (
    <div className={SETTING_ROW}>
      <label htmlFor="calm-fx" className="flex flex-col">
        <span className={SETTING_LABEL}>Reduce flashes and shake</span>
        <span className="text-xs text-white/45">Dimmer hit flashes, and less camera shake and punch in fights</span>
      </label>
      <input
        id="calm-fx"
        type="checkbox"
        checked={calm}
        onChange={(e) => camera.setCalmFx(e.currentTarget.checked)}
        className={`size-4 cursor-pointer accent-victory ${FOCUS_RING}`}
      />
    </div>
  );
}
