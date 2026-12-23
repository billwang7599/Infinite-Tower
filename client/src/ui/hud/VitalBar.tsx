/**
 * A HUD bar (HP, stamina, the foe's): a carved track, a trailing chunk after a loss that holds then drains, and a
 * fill that eases instead of jumping. `tone` colours it for a state (low, empty) with a short fade between.
 */
import { useState } from "react";
import { chipTransition, fillTransition } from "./vitals.js";

interface VitalBarProps {
  id?: string;
  /** How full, 0..1. */
  fraction: number;
  /** Gradient stops for the fill, written out in full (e.g. "from-hp to-hp-dark") so Tailwind finds them. */
  fill: string;
  /** The trailing chunk's colour class, or none. */
  chip?: string;
  /** Extra classes on the track: its height, a ring for a state. */
  className: string;
  /** Extra classes on the fill (a pulse when low). */
  fillClassName?: string;
  /** Emptied: the whole track glows cinnabar, slowly, until it refills. */
  emptied?: boolean;
}

export function VitalBar({ id, fraction, fill, chip, className, fillClassName = "", emptied = false }: VitalBarProps) {
  const [last, setLast] = useState(fraction);
  const [eases, setEases] = useState({ fill: "none", chip: "none" });
  if (fraction !== last) {
    setLast(fraction);
    setEases({ fill: fillTransition(last, fraction), chip: chipTransition(last, fraction) });
  }
  return (
    <div id={id} data-emptied={emptied || undefined} className={`bar ${className}`}>
      {emptied && <div className="bar-layer w-full bg-linear-to-b from-cinnabar to-boss-dark animate-vital-empty motion-reduce:animate-none" />}
      {chip && <div className={`bar-layer ${chip}`} style={{ width: percent(fraction), transition: eases.chip }} />}
      <div
        className={`bar-layer bg-linear-to-b transition-colors duration-300 ${fill} ${fillClassName}`}
        style={{ width: percent(fraction), transition: `${eases.fill}, background-color 300ms` }}
      />
      {/* A lit top edge, so the fill reads as raised out of the carved track. */}
      <div className="bar-layer bg-linear-to-b from-white/25 to-transparent to-45%" style={{ width: percent(fraction),
        transition: eases.fill }} />
    </div>
  );
}

const percent = (fraction: number) => `${(Math.max(0, Math.min(1, fraction)) * 100).toFixed(1)}%`;
