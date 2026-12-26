/** A bust standing free, in crisp pixels. Every one is drawn facing the screen's left; `mirrored` turns it right. */
import { useLayoutEffect, useRef } from "react";
import type { Canvas } from "../../gfx/portraits/canvas.js";
import { roundCuts } from "../../gfx/portraits/roundCuts.js";
import type { BustFit } from "./fit.js";

export type Face = Canvas | HTMLImageElement;

interface BustProps {
  face: Face;
  mirrored?: boolean;
  /** From fitDialogue, so each of its pixels is a whole number of the screen's. */
  fit: BustFit;
  framePx: number;
  className?: string;
}

const isPicture = (face: Face): face is HTMLImageElement => "decode" in face;

function draw(ctx: CanvasRenderingContext2D, face: Face, width: number): void {
  if (isPicture(face)) {
    ctx.drawImage(face, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, face.height);
    roundCuts(pixels);
    ctx.putImageData(pixels, 0, 0);
    return;
  }
  face.pixels.forEach((colour, i) => {
    if (!colour) return;
    ctx.fillStyle = colour;
    ctx.fillRect(i % width, Math.floor(i / width), 1, 1);
  });
}

export function Bust({ face, mirrored = false, fit, framePx, className = "" }: BustProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = face;

  // Before it's shown, so it's never seen empty.
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, face, width);
  }, [face, width, height]);

  const left = mirrored ? framePx - fit.leftPx - fit.sizePx : fit.leftPx;
  return (
    <div className="relative" style={{ width: framePx, height: framePx }}>
      <canvas
        ref={canvas} width={width} height={height} aria-hidden
        style={{ width: fit.sizePx, height: fit.sizePx, left, top: fit.topPx }}
        className={`absolute max-w-none [image-rendering:pixelated] ${mirrored ? "-scale-x-100" : ""} ${className}`}
      />
    </div>
  );
}
