import { QUALITY_CHOICES } from "@infinite-tower/shared";
import type { GraphicsSettings } from "../../../settings/graphics.js";
import { Segmented } from "../../components/Segmented.js";
import { useStore } from "../../useStore.js";
import { QUALITY_LABELS } from "./graphicsLabels.js";
import { SettingGroup, SettingRow } from "./SettingRow.js";

const OPTIONS = QUALITY_CHOICES.map((c) => ({ value: c, label: QUALITY_LABELS[c] }));

export function GraphicsSection({ graphics }: { graphics: GraphicsSettings }) {
  const choice = useStore(graphics, (s) => s.quality);
  return (
    <SettingGroup id="graphics-settings" title="Graphics">
      <SettingRow htmlFor="graphics-quality" label="Quality"
        hint="Light, fog, shadows and effects; Auto lowers it if frames run slow">
        <Segmented
          id="graphics-quality" label="Quality" options={OPTIONS} value={choice} pick={(c) => graphics.setQuality(c)}
        />
      </SettingRow>
    </SettingGroup>
  );
}
