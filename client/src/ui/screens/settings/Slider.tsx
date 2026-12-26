import { BUTTON } from "../../components/styles.js";
import { FOCUS_RING } from "./styles.js";

interface SliderProps {
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  set: (value: number) => void;
  isDefault: boolean;
  reset: () => void;
}

/** A setting's slider, its value as a percentage, and a Reset that's only lit when it's off its default. */
export function Slider({ id, min, max, step, value, set, isDefault, reset }: SliderProps) {
  return (
    <span className="flex shrink-0 items-center gap-3">
      <input
        id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => set(e.currentTarget.valueAsNumber)} className={`w-44 cursor-pointer ${FOCUS_RING}`}
      />
      <output htmlFor={id} className="w-11 text-right text-[13px] font-semibold tabular-nums">
        {Math.round(value * 100)}%
      </output>
      <button
        type="button" disabled={isDefault} onClick={reset} aria-label="Reset"
        className={`${BUTTON.plain} px-2.5! disabled:invisible`}
      >
        Reset
      </button>
    </span>
  );
}
