/** A bust standing free, in crisp pixels. Every one is drawn facing the screen's left; `mirrored` turns it right. */
import { Drawing, type Face } from "../components/Drawing.js";
import type { BustFit } from "./fit.js";

interface BustProps {
  face: Face;
  mirrored?: boolean;
  /** From fitDialogue, so each of its pixels is a whole number of the screen's. */
  fit: BustFit;
  framePx: number;
  className?: string;
}

export function Bust({ face, mirrored = false, fit, framePx, className = "" }: BustProps) {
  const left = mirrored ? -fit.leftPx : fit.leftPx;
  return (
    <div className="relative" style={{ width: framePx, height: framePx }}>
      <Drawing
        face={face} mirrored={mirrored} style={{ width: framePx, height: framePx, left, top: fit.topPx }}
        className={`absolute ${className}`}
      />
    </div>
  );
}
