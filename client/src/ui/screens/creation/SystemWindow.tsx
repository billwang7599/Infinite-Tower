/**
 * The System speaking: a window with its line typed out. With `choices`, the line is a question and the choices
 * sit under it once it's typed (`picked` is highlighted); otherwise a blinking mark says a key or a click goes on.
 */
import { NO_FOCUS } from "../../components/noFocus.js";
import { BUTTON, CAPS, SHEET } from "./styles.js";
import type { Typed } from "./useTyped.js";

interface WindowProps {
  typed: Typed;
  /** Whether the blinking "go on" mark shows once the line is typed. */
  goesOn: boolean;
  choices?: { labels: readonly string[]; picked: number; pick: (i: number) => void };
  onClick?: () => void;
  /** Its width. */
  className: string;
}

export function SystemWindow({ typed, goesOn, choices, onClick, className }: WindowProps) {
  return (
    <section
      id="system-window" aria-live="polite" onClick={onClick}
      className={`flex origin-top flex-col animate-window-in motion-reduce:animate-none ${SHEET} ${className} ${
        onClick ? "cursor-pointer" : ""
      }`}
    >
      <header className={`flex items-center gap-2.5 border-b border-ink/15 px-5 py-2.5 ${CAPS}`}>
        <span className="size-2 rotate-45 bg-gilt" />
        System
      </header>
      <p id="system-line" className="min-h-[4.5em] px-5 pt-4 pb-3 text-lg/relaxed text-ink">
        {typed.shown}
        {typed.done && goesOn && <span className="ml-2 inline-block animate-blink text-sm text-gilt-deep">▼</span>}
      </p>
      {choices && typed.done && (
        <div className="mt-auto flex gap-3 px-5 pb-5">
          {choices.labels.map((label, i) => (
            <button
              key={label} type="button" {...NO_FOCUS} data-choice={i} onClick={() => choices.pick(i)}
              className={i === choices.picked ? BUTTON.primary : BUTTON.plain}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
