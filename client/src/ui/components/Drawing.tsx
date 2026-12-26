/** A portrait in its own pixels on a canvas, as big as `style` makes it: a townsperson's picture, or your drawing. */
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { roundCuts, type Pixels } from "../../gfx/portraits/roundCuts.js";

export type Face = Pixels | HTMLImageElement;

const isPicture = (face: Face): face is HTMLImageElement => "decode" in face;

function draw(ctx: CanvasRenderingContext2D, face: Face): void {
  const { width, height } = face, pixels = ctx.createImageData(width, height);
  if (isPicture(face)) {
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(face, 0, 0);
    pixels.data.set(ctx.getImageData(0, 0, width, height).data);
    roundCuts(pixels);
  } else pixels.data.set(face.data);
  ctx.putImageData(pixels, 0, 0);
}

interface DrawingProps {
  face: Face;
  mirrored?: boolean;
  style: CSSProperties;
  className?: string;
}

export function Drawing({ face, mirrored = false, style, className = "" }: DrawingProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = face;

  // Before it's shown, so it's never seen empty.
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (ctx) draw(ctx, face);
  }, [face, width, height]);

  return (
    <canvas
      ref={canvas} width={width} height={height} aria-hidden style={style}
      className={`max-w-none [image-rendering:pixelated] ${mirrored ? "-scale-x-100" : ""} ${className}`}
    />
  );
}
