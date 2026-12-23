/**
 * A few choices side by side, one picked (a radio group): for a setting with two to five short options, where a
 * dropdown would hide them. Arrow keys move the pick, as radios do.
 */
import { useRef, type KeyboardEvent } from "react";
import { stepTab } from "./tabKeys.js";

interface SegmentedProps<T extends string> {
  id: string;
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  pick: (value: T) => void;
}

export function Segmented<T extends string>({ id, label, options, value, pick }: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const key = e.key === "ArrowDown" ? "ArrowRight" : e.key === "ArrowUp" ? "ArrowLeft" : e.key;
    const next = stepTab(options.map((o) => o.value), value, key);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    pick(next);
    group.current?.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
  };
  return (
    <div
      ref={group} id={id} role="radiogroup" aria-label={label} onKeyDown={onKeyDown}
      className="flex shrink-0 cut-6 clip-cut bg-pit/70 p-0.5 inset-ring inset-ring-bone/20"
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value} type="button" role="radio" aria-checked={on} data-value={o.value} tabIndex={on ? 0 : -1}
            onClick={() => pick(o.value)}
            className={
              "cut-5 clip-cut cursor-pointer px-3 py-1 text-[13px] whitespace-nowrap transition-colors duration-150 "
              + "focus-visible:outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-bone "
              + (on ? "bg-cinnabar text-seal-ink" : "text-bone/65 hover:bg-bone/8 hover:text-bone")
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
