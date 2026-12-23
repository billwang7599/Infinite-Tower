/**
 * A look (gfx/look/) on a canvas: the chibi facing front. Size it with `className` at a whole multiple of the view's
 * size (VIEWS in gfx/look/art.ts), so every pixel stays square. Profile pictures are AnonymousPicture, never a look.
 */
import type { Look } from "@infinite-tower/shared";
import { useEffect, useRef } from "react";
import { VIEWS } from "../../gfx/look/art.js";
import { drawChibi } from "../../gfx/look/look.js";

export function LookPicture({ look, className }: { look: Look; className: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = VIEWS.chibi;
  useEffect(() => {
    const pic = drawChibi(look, "front");
    canvas.current?.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), width), 0, 0);
  }, [look, width]);
  return (
    <canvas
      ref={canvas} width={width} height={height} aria-hidden data-view="chibi"
      className={`[image-rendering:pixelated] ${className}`}
    />
  );
}
