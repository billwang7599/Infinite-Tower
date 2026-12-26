/**
 * A row of tabs over one panel. Arrow keys move between them (and pick as they go), Home and End jump to the ends;
 * only the picked tab is in the tab order, as WAI-ARIA's tabs pattern has it.
 */
import { useRef, type KeyboardEvent } from "react";
import { FOCUS_RING } from "./styles.js";
import { stepTab } from "./tabKeys.js";

interface TabsProps<T extends string> {
  id: string;
  tabs: readonly { id: T; label: string }[];
  picked: T;
  pick: (tab: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ id, tabs, picked, pick, className = "" }: TabsProps<T>) {
  const list = useRef<HTMLDivElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const next = stepTab(tabs.map((t) => t.id), picked, e.key);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    pick(next);
    list.current?.querySelector<HTMLElement>(`[data-tab="${next}"]`)?.focus();
  };
  return (
    <div ref={list} role="tablist" id={id} onKeyDown={onKeyDown} className={`flex gap-6 ${className}`}>
      {tabs.map((tab) => {
        const on = tab.id === picked;
        return (
          <button
            key={tab.id} type="button" role="tab" data-tab={tab.id} id={`${id}-${tab.id}`}
            aria-selected={on} aria-controls={`${id}-panel`} tabIndex={on ? 0 : -1} onClick={() => pick(tab.id)}
            className={
              "relative cursor-pointer pt-1 pb-2.5 text-[12px] font-semibold tracking-[0.24em] uppercase "
              + "transition-colors duration-150 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 "
              + "after:origin-left after:bg-cinnabar after:transition-transform after:duration-200 after:ease-out "
              + "motion-reduce:after:transition-none "
              + (on ? "text-bone after:scale-x-100 " : "text-bone/50 after:scale-x-0 hover:text-bone/85 ")
              + FOCUS_RING
            }
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
