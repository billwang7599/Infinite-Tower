import { QUALITY_CHOICES, type QualityChoice } from "@infinite-tower/shared";
import type { GraphicsSettings } from "../../../settings/graphics.js";
import { useStore } from "../../useStore.js";
import { QUALITY_LABELS } from "./graphicsLabels.js";
import { FOCUS_RING, SECTION_TITLE, SETTING_LABEL, SETTING_ROW } from "./styles.js";

export function GraphicsSection({ graphics }: { graphics: GraphicsSettings }) {
  const choice = useStore(graphics, (s) => s.quality);
  return (
    <section id="graphics-settings" className="mt-6">
      <h3 className={SECTION_TITLE}>Graphics</h3>
      <div className={`mt-2 ${SETTING_ROW}`}>
        <label htmlFor="graphics-quality" className="flex flex-col">
          <span className={SETTING_LABEL}>Quality</span>
          <span className="text-xs text-bone/45">Light, fog, shadows and effects; Auto lowers it if frames run slow</span>
        </label>
        <select
          id="graphics-quality"
          value={choice}
          onChange={(e) => graphics.setQuality(
            QUALITY_CHOICES.find((c) => c === e.currentTarget.value) ?? ("auto" satisfies QualityChoice),
          )}
          className={`cursor-pointer rounded-sm border border-bone/20 bg-stone px-2 py-1 text-[13px] text-bone ${FOCUS_RING}`}
        >
          {QUALITY_CHOICES.map((c) => <option key={c} value={c}>{QUALITY_LABELS[c]}</option>)}
        </select>
      </div>
    </section>
  );
}
