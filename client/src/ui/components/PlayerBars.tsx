import { useStageSize, vitalsWidthPx } from "../hud/layout.js";
import { VitalBar } from "../hud/VitalBar.js";
import { hpLow, staminaState } from "../hud/vitals.js";

interface PlayerBarsProps {
  hpFraction: number;
  staminaFraction: number;
  /** The bar's top held by wear (0..1), drawn as a cracked, darkened end. */
  staminaWorn?: number;
  hp?: number;
  hpMax?: number;
}

const STAMINA_FILL = {
  full: "from-stamina to-stamina-dark", ok: "from-stamina to-stamina-dark",
  low: "from-stamina-low to-stamina-low-dark", empty: "from-stamina-low to-stamina-low-dark",
} as const;

/**
 * HP over stamina, on a dark plate that fades out to the right, so they read over a bright meadow as over a bog.
 * The plate is drawn outside the box, so the layout (its width: layout.ts) never moves.
 */
export function PlayerBars({ hpFraction, staminaFraction, staminaWorn = 0, hp, hpMax }: PlayerBarsProps) {
  const stamina = staminaState(staminaFraction);
  const low = hpLow(hpFraction);
  const widthPx = vitalsWidthPx(useStageSize().width);
  return (
    <div id="vitals" data-stamina={stamina} data-hp-low={low || undefined} className="relative isolate" style={{ width: widthPx }}>
      <div
        aria-hidden
        className={
          "pointer-events-none absolute -inset-y-3 -right-24 -left-4 -z-10 "
          + "bg-linear-to-r from-pit/65 via-pit/40 via-65% to-transparent "
          + "[mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]"
        }
      />
      <VitalBar
        id="hp-bar" fraction={hpFraction} fill="from-hp to-hp-dark" chip="bg-chip" className="h-2.5 min-[1600px]:h-3"
        fillClassName={low ? "animate-vital-pulse motion-reduce:animate-none" : ""}
      />
      <VitalBar
        id="stamina-bar" fraction={staminaFraction} fill={STAMINA_FILL[stamina]} chip="bg-bone/35"
        className="h-1.5 [--point:3px]" emptied={stamina === "empty"} worn={staminaWorn}
        fillClassName={stamina === "low" ? "animate-vital-pulse motion-reduce:animate-none" : ""}
      />
      {hpMax !== undefined && hpMax > 0 && (
        <span
          id="hp-numbers"
          className={`absolute -top-0.5 left-full ml-2.5 text-[13px]/4 font-semibold tracking-[0.08em] whitespace-nowrap
            tabular-nums transition-colors duration-300 ${low ? "text-hp" : ""}`}
        >
          {hp} <span className="text-bone/70">/ {hpMax}</span>
        </span>
      )}
    </div>
  );
}
