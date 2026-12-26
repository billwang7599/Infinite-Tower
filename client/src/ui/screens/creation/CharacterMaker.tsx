/**
 * The creation panel: a name, unless it has one, then a row per choice (options.ts). Up / Down or Tab (or W / S off the
 * name) pick a row, Left / Right (A / D) step through its options; the mouse works too. Enter, or the button, asks to
 * confirm.
 */
import { CHARACTER_NAME_RULES, rulesHint } from "@infinite-tower/shared";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { Actions } from "../../../core/actions.js";
import { NO_FOCUS } from "../../components/noFocus.js";
import { useAction } from "../../components/useAction.js";
import { optionName, stepped, swatchOf, valueOf, type Choices, type Row } from "./options.js";
import { BUTTON, CAPS, SHEET } from "./styles.js";

interface MakerProps {
  /** null: not asked for. */
  naming: { name: string; setName: (name: string) => void } | null;
  rows: readonly Row[];
  choices: Choices;
  setChoices: (choices: Choices) => void;
  /** Checked and asks to confirm (CreationScreen). */
  begin: () => void;
  error: string | null;
  /** Off while the System asks to confirm, and after. */
  enabled: boolean;
  /** Faded out once the character is sent. */
  shown: boolean;
  input: Actions;
}

export function CharacterMaker({ naming, rows, choices, setChoices, begin, error, enabled, shown, input }: MakerProps) {
  const [row, setRow] = useState(0);
  /** Rows: the name if it's asked for, then `rows`. */
  const named = naming ? 1 : 0, count = rows.length + named, onName = naming !== null && row === 0;
  const nameField = useRef<HTMLInputElement>(null);

  // Typing goes to the name only while its row is picked, so letters can't be lost to it from another row.
  useEffect(() => {
    if (enabled && onName) nameField.current?.focus();
    else nameField.current?.blur();
  }, [onName, enabled]);

  const goTo = (by: 1 | -1) => setRow((r) => (r + by + count) % count);
  useAction(input, ["menuUp", "menuDown", "menuLeft", "menuRight", "confirm"], (action) => {
    if (!enabled) return false;
    const picked = rows[row - named];
    if (action === "menuUp" || action === "menuDown") {
      goTo(action === "menuUp" ? -1 : 1);
    } else if (picked && (action === "menuLeft" || action === "menuRight")) {
      setChoices(stepped(choices, picked, action === "menuLeft" ? -1 : 1));
    } else if (action === "confirm") begin();
    else return false;
  });

  // A text field keeps its Tab from the game's keys (core/keyboard.ts), and the browser would leave the panel with it.
  const tabOn = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    goTo(e.shiftKey ? -1 : 1);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    begin();
  };

  return (
    <form
      id="character-maker" onSubmit={submit} aria-disabled={!enabled}
      className={`flex flex-col transition-opacity duration-500 ${SHEET} ${
        !shown ? "pointer-events-none opacity-0" : !enabled ? "pointer-events-none opacity-60" : ""
      }`}
    >
      {naming && (
        <label
          data-row="name" onClick={() => setRow(0)} className={`flex flex-col gap-1 px-5 pt-4 pb-3 ${onName ? PICKED : ""}`}
        >
          <span className={CAPS}>Name</span>
          <input
            ref={nameField} name="character-name" required autoComplete="off" spellCheck={false}
            minLength={CHARACTER_NAME_RULES.min} maxLength={CHARACTER_NAME_RULES.max}
            pattern={CHARACTER_NAME_RULES.pattern} title={rulesHint(CHARACTER_NAME_RULES)}
            value={naming.name} onChange={(e) => naming.setName(e.target.value)} onFocus={() => setRow(0)}
            onKeyDown={tabOn}
            className={NAME_INPUT}
          />
        </label>
      )}
      <div className={`flex flex-col border-ink/15 py-1.5 ${naming ? "border-y" : "border-b"}`}>
        {rows.map((r, i) => (
          <ChoiceRow
            key={r.key} row={r} value={valueOf(choices, r.key)} picked={row === i + named}
            select={() => setRow(i + named)} step={(by) => setChoices(stepped(choices, r, by))}
          />
        ))}
      </div>
      <p id="creation-error" role="alert" className="min-h-6 px-5 pt-2 text-[15px] text-ink-error">{error}</p>
      <footer className="mt-auto flex items-center justify-end px-5 pt-1 pb-5">
        <button type="submit" {...NO_FOCUS} className={BUTTON.primary}>{naming ? "Begin" : "Done"}</button>
      </footer>
    </form>
  );
}

const NAME_INPUT =
  "border-b-2 border-ink/35 bg-transparent py-1 text-[22px] tracking-wide text-ink outline-none hover:border-ink/60 "
  + "focus:border-gilt-deep";
/** The picked row: a gold bar down its left edge, on a faint gold. */
const PICKED = "bg-gilt/12 shadow-[inset_4px_0_0_var(--color-gilt-deep)]";

interface RowProps {
  row: Row;
  value: string;
  picked: boolean;
  select: () => void;
  step: (by: 1 | -1) => void;
}

function ChoiceRow({ row, value, picked, select, step }: RowProps) {
  const swatch = swatchOf(row.key, value);
  return (
    <div
      data-row={row.key} data-value={value} role="group" aria-label={row.label} onMouseDown={select}
      className={`grid h-13 grid-cols-[8.5rem_1fr] items-center px-5 ${picked ? PICKED : ""}`}
    >
      <span className={CAPS}>{row.label}</span>
      <div className="flex items-center justify-between text-ink">
        <Arrow label="Previous" onClick={() => step(-1)} path="M10 3 5 8l5 5" />
        <span className="flex flex-col items-center gap-1">
          <span className="flex items-center gap-2 text-lg/6 tracking-wide">
            {swatch && (
              <span
                data-swatch={swatch} aria-hidden className="size-4 rounded-[2px] border border-ink/45"
                style={{ backgroundColor: swatch }}
              />
            )}
            {optionName(value)}
          </span>
          <span className="flex gap-1">
            {row.options.map((id) => (
              <span key={id} className={`size-1.5 rounded-full ${id === value ? "bg-gilt-deep" : "bg-ink/30"}`} />
            ))}
          </span>
        </span>
        <Arrow label="Next" onClick={() => step(1)} path="m6 3 5 5-5 5" />
      </div>
    </div>
  );
}

function Arrow({ label, onClick, path }: { label: string; onClick: () => void; path: string }) {
  return (
    <button
      type="button" {...NO_FOCUS} aria-label={label} onClick={onClick}
      className={
        "flex size-9 cursor-pointer items-center justify-center rounded-[2px] border border-ink/45 text-ink "
        + "transition-colors hover:border-gilt-deep hover:bg-gilt-deep hover:text-white"
      }
    >
      <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-[2.2]" aria-hidden><path d={path} /></svg>
    </button>
  );
}
