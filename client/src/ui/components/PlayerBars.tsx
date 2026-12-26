import { HUD_GLOW, HUD_HAZE, HUD_QUIET } from "./styles.js";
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
 * HP over stamina. A faint blurred shade hugs the bars, so the pale stamina reads on pale stone; the numbers have a
 * haze of their own. Both are drawn outside the box, so the layout (its width: layout.ts) never moves.
 */
export function PlayerBars({ hpFraction, staminaFraction, staminaWorn = 0, hp, hpMax }: PlayerBarsProps) {
  const stamina = staminaState(staminaFraction);
  const low = hpLow(hpFraction);
  const widthPx = vitalsWidthPx(useStageSize().width);
  return (
    <div id="vitals" data-stamina={stamina} data-hp-low={low || undefined} className="relative isolate" style={{ width: widthPx }}>
      <div aria-hidden className="pointer-events-none absolute -inset-1 -z-10 bg-pit/45 blur-[5px]" />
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
          className={`absolute isolate -top-0.5 left-full -z-1 ml-2.5 text-[13px]/4 font-semibold tracking-[0.08em] whitespace-nowrap
            tabular-nums transition-colors duration-300 ${HUD_GLOW} ${low ? "text-hp-text" : ""}`}
        >
          <span aria-hidden className={HUD_HAZE} />
          {hp} <span className={HUD_QUIET}>/ {hpMax}</span>
        </span>
      )}
    </div>
  );
}
