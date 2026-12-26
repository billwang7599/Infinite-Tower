/** A bust as big as it's told, in crisp pixels. Every one is drawn facing the screen's left; `mirrored` turns it right. */
import { useLayoutEffect, useRef } from "react";
import type { Canvas } from "../../gfx/portraits/canvas.js";

interface BustProps {
  bust: Canvas;
  mirrored?: boolean;
  /** From fitDialogue, so each of its pixels is a whole number of the screen's. */
  sizePx: number;
  className?: string;
}

export function Bust({ bust, mirrored = false, sizePx, className = "" }: BustProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = bust;

  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    bust.pixels.forEach((colour, i) => {
      if (!colour) return;
      const x = i % width;
      ctx.fillStyle = colour;
      ctx.fillRect(mirrored ? width - 1 - x : x, Math.floor(i / width), 1, 1);
    });
  }, [bust, mirrored, width, height]);

  return (
    <canvas
      ref={canvas} width={width} height={height} aria-hidden style={{ width: sizePx, height: sizePx }}
      className={`block [image-rendering:pixelated] ${className}`}
    />
  );
}
