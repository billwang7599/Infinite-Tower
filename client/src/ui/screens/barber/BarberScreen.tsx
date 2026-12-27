/**
 * The barber's: every style and colour, you turning with what's picked, and one price. Up / Down pick a row, Left /
 * Right step through it, as at creation; the mouse works too. Nothing is paid until the button, or Enter.
 */
import { DEFAULT_HAIR, formatPrice, moneyIn, playerLook, type Character } from "@infinite-tower/shared";
import { useState } from "react";
import { Modal } from "../../components/Modal.js";
import { NO_FOCUS } from "../../components/noFocus.js";
import { BUTTON, FOCUS_RING, LABEL, TEXT, WELL } from "../../components/styles.js";
import { TurningChibi } from "../../components/TurningChibi.js";
import { YourPortrait } from "../../components/YourPortrait.js";
import { useAction } from "../../components/useAction.js";
import { useGame } from "../../context.js";
import { useStore } from "../../useStore.js";
import {
  hairOf, optionName, rowsFor, stepped, swatchOf, valueOf, type Choices, type Row,
} from "../creation/options.js";
import { useReducedMotion } from "../title/useSequence.js";
import { cutOffer } from "./visit.js";

const ROWS = rowsFor("hair");

export function BarberScreen() {
  const { ui } = useGame();
  const haircut = useStore(ui.shop, (s) => s.view?.haircut);
  const character = useStore(ui.you, (s) => s.character);
  return haircut && character ? <Visit character={character} price={haircut.price} /> : null;
}

function Visit({ character, price }: { character: Character; price: number }) {
  const { ui, input, actions: { request, closeShop: leave } } = useGame();
  const gear = useStore(ui.you, (s) => s.gear);
  const still = useReducedMotion();
  const now = character.hair ?? DEFAULT_HAIR;
  const [choices, setChoices] = useState<Choices>({ gender: character.gender, ...now });
  const [row, setRow] = useState(0);
  const picked = hairOf(choices), money = moneyIn(gear.bag, gear.pack, gear.cloth);
  const { ready, note } = cutOffer(now, picked, price, money);
  const cut = () => {
    if (ready) request({ t: "haircut", hair: picked });
  };

  useAction(input, ["menuUp", "menuDown", "menuLeft", "menuRight", "confirm", "closeBarber"], (action, repeat) => {
    if (action === "menuUp" || action === "menuDown") setRow((r) => (r + 1) % ROWS.length);
    else if (action === "menuLeft" || action === "menuRight") {
      setChoices((c) => stepped(c, ROWS[row]!, action === "menuLeft" ? -1 : 1));
    } else if (repeat) return;
    else if (action === "closeBarber") leave();
    // A button reached with Tab is what Enter presses.
    else if (document.activeElement instanceof HTMLButtonElement) return false;
    else cut();
  });

  return (
    <Modal id="barber" title="Barber" width="w-[min(840px,94vw)]" close={leave}>
      <div className="flex min-h-0 flex-1 gap-6 overflow-y-auto px-7 pt-3 pb-4">
        <div className={`relative flex h-64 w-88 shrink-0 cut-12 clip-cut ${WELL}`}>
          {/* Light behind them, so dark hair shows on dark stone. */}
          <span className="absolute inset-0 bg-radial-[ellipse_at_38%_45%] from-bone/75 from-15% via-bone/30 to-transparent to-80%" />
          <div className="relative -ml-3 flex w-60 items-end justify-center">
            <YourPortrait id="barber-portrait" of={{ ...character, hair: picked }} sizePx={256} />
          </div>
          <div className="relative -ml-3 flex-1">
            <TurningChibi id="barber-preview" look={playerLook({ ...character, hair: picked })} still={still} />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {ROWS.map((r, i) => (
            <Options
              key={r.key} row={r} value={valueOf(choices, r.key)} worn={valueOf({ ...choices, ...now }, r.key)}
              active={row === i}
              pick={(id) => {
                setRow(i);
                setChoices({ ...choices, [r.key]: id });
              }}
            />
          ))}
        </div>
      </div>
      <footer className="mx-7 mb-6 flex items-center gap-3 border-t border-bone/13 pt-4">
        <div className="mr-auto flex flex-col">
          <span className="text-[15px] tabular-nums">
            <span className={LABEL}>Price</span>{" "}
            <span id="barber-price" className={`font-semibold ${money < price ? "text-error" : ""}`}>
              {formatPrice(price)}
            </span>
            <span className={`ml-5 ${LABEL}`}>Your coins</span>{" "}
            <span id="barber-money" className="font-semibold">{formatPrice(money)}</span>
          </span>
          <span id="barber-note" className={TEXT.hint}>{note}</span>
        </div>
        <button type="button" id="barber-leave" {...NO_FOCUS} className={BUTTON.plain} onClick={leave}>Leave</button>
        <button
          type="button" id="barber-cut" {...NO_FOCUS} className={BUTTON.primary} disabled={!ready} onClick={cut}
        >
          Pay
        </button>
      </footer>
    </Modal>
  );
}

interface OptionsProps {
  row: Row;
  value: string;
  /** What they came in with, marked. */
  worn: string;
  /** The row the keys step through. */
  active: boolean;
  pick: (id: string) => void;
}

function Options({ row, value, worn, active, pick }: OptionsProps) {
  return (
    <div role="group" aria-label={row.label} data-row={row.key} data-value={value} data-active={active}>
      <div className="mb-2 flex items-center gap-2">
        <span aria-hidden className={`size-1.5 rotate-45 ${active ? "bg-cinnabar" : "bg-bone/25"}`} />
        <span className={LABEL}>{row.label}</span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {row.options.map((id) => {
          const swatch = swatchOf(row.key, id), on = id === value;
          return (
            <button
              key={id} type="button" {...NO_FOCUS} data-option={id} aria-pressed={on} onClick={() => pick(id)}
              title={id === worn ? "What you wear now" : undefined}
              className={
                `flex cursor-pointer flex-col items-center gap-1 px-1 py-1.5 text-[13px]/4 transition-colors ${FOCUS_RING} `
                + (on ? "bg-cinnabar/15 text-bone inset-ring-2 inset-ring-cinnabar"
                  : "bg-pit/40 text-bone/75 inset-ring inset-ring-bone/15 hover:text-bone hover:inset-ring-bone/45")
              }
            >
              {swatch && (
                <span
                  aria-hidden className="h-4 w-full max-w-12 inset-ring inset-ring-bone/40"
                  style={{ backgroundColor: swatch }}
                />
              )}
              <span className={id === worn ? "underline decoration-bone/50 underline-offset-4" : ""}>
                {optionName(id)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
