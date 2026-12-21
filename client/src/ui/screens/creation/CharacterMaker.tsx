/**
 * The creation panel: a name, then a row per choice (options.ts). Up / Down (or W / S off the name) pick a row,
 * Left / Right (A / D) step through its options; the mouse works too. Enter, or Begin, asks to confirm.
 */
import { CHARACTER_NAME_RULES, rulesHint } from "@infinite-tower/shared";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Actions } from "../../../core/actions.js";
import { NO_FOCUS } from "../../components/noFocus.js";
import { useAction } from "../../components/useAction.js";
import { optionName, ROWS, stepped, valueOf, type Choices, type Row } from "./options.js";
import { BUTTON, CAPS, SHEET } from "./styles.js";

/** Rows: the name, then ROWS. */
const NAME_ROW = 0;

interface MakerProps {
  name: string;
  setName: (name: string) => void;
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

export function CharacterMaker({ name, setName, choices, setChoices, begin, error, enabled, shown, input }: MakerProps) {
  const [row, setRow] = useState(NAME_ROW);
  const nameField = useRef<HTMLInputElement>(null);

  // Typing goes to the name only while its row is picked, so letters can't be lost to it from another row.
  useEffect(() => {
    if (enabled && row === NAME_ROW) nameField.current?.focus();
    else nameField.current?.blur();
  }, [row, enabled]);

  useAction(input, ["menuUp", "menuDown", "menuLeft", "menuRight", "confirm"], (action) => {
    if (!enabled) return false;
    const picked = ROWS[row - 1];
    if (action === "menuUp" || action === "menuDown") {
      setRow((r) => (r + (action === "menuUp" ? -1 : 1) + ROWS.length + 1) % (ROWS.length + 1));
    } else if (picked && (action === "menuLeft" || action === "menuRight")) {
      setChoices(stepped(choices, picked, action === "menuLeft" ? -1 : 1));
    } else if (action === "confirm") begin();
    else return false;
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    begin();
  };

  return (
    <form
      id="character-maker" onSubmit={submit} aria-disabled={!enabled}
      className={`flex w-[min(440px,40vw)] flex-col transition-opacity duration-500 ${SHEET} ${
        !shown ? "pointer-events-none opacity-0" : !enabled ? "pointer-events-none opacity-60" : ""
      }`}
    >
      <label
        data-row="name" onClick={() => setRow(NAME_ROW)}
        className={`flex flex-col gap-1 px-5 pt-4 pb-3 ${row === NAME_ROW ? PICKED : ""}`}
      >
        <span className={CAPS}>Name</span>
        <input
          ref={nameField} name="character-name" required autoComplete="off" spellCheck={false}
          minLength={CHARACTER_NAME_RULES.min} maxLength={CHARACTER_NAME_RULES.max}
          pattern={CHARACTER_NAME_RULES.pattern} title={rulesHint(CHARACTER_NAME_RULES)}
          value={name} onChange={(e) => setName(e.target.value)} onFocus={() => setRow(NAME_ROW)}
          className={NAME_INPUT}
        />
      </label>
      <div className="flex flex-col border-y border-ink/8 py-1.5">
        {ROWS.map((r, i) => (
          <ChoiceRow
            key={r.key} row={r} value={valueOf(choices, r.key)} picked={row === i + 1}
            select={() => setRow(i + 1)} step={(by) => setChoices(stepped(choices, r, by))}
          />
        ))}
      </div>
      <p id="creation-error" role="alert" className="min-h-6 px-5 pt-2 text-sm text-ink-error">{error}</p>
      <footer className="flex items-center justify-end px-5 pt-1 pb-4">
        <button type="submit" {...NO_FOCUS} className={BUTTON.primary}>Begin</button>
      </footer>
    </form>
  );
}

const NAME_INPUT =
  "border-b border-ink/20 bg-transparent py-1 text-xl tracking-wide text-ink outline-none focus:border-gilt";
/** The picked row: a gold bar down its left edge, on a faint grey. */
const PICKED = "bg-ink/[0.045] shadow-[inset_3px_0_0_var(--color-gilt)]";

interface RowProps {
  row: Row;
  value: string;
  picked: boolean;
  select: () => void;
  step: (by: 1 | -1) => void;
}

function ChoiceRow({ row, value, picked, select, step }: RowProps) {
  return (
    <div
      data-row={row.key} data-value={value} role="group" aria-label={row.label} onMouseDown={select}
      className={`grid h-9 grid-cols-[8.5rem_1fr] items-center px-5 ${picked ? PICKED : ""}`}
    >
      <span className={CAPS}>{row.label}</span>
      <div className="flex items-center justify-between text-ink">
        <Arrow label="Previous" onClick={() => step(-1)}>‹</Arrow>
        <span className="flex flex-col items-center gap-1">
          <span className="text-[15px] tracking-wide">{optionName(value)}</span>
          <span className="flex gap-1">
            {row.options.map((id) => (
              <span key={id} className={`size-1 rounded-full ${id === value ? "bg-gilt" : "bg-ink/20"}`} />
            ))}
          </span>
        </span>
        <Arrow label="Next" onClick={() => step(1)}>›</Arrow>
      </div>
    </div>
  );
}

function Arrow({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button
      type="button" {...NO_FOCUS} aria-label={label} onClick={onClick}
      className="flex size-7 cursor-pointer items-center justify-center text-xl text-ink/45 hover:text-gilt"
    >
      {children}
    </button>
  );
}
