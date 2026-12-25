/** The overworld's chibi, turning a step at a time through its eight ways round. A click turns it on, and it waits there. */
import type { Look } from "@infinite-tower/shared";
import { useEffect, useRef, useState } from "react";
import { NO_FOCUS } from "../../components/noFocus.js";
import { CHIBI_PX, drawChibiAt, nextWay } from "./turnabout.js";

/** How long each way is shown, by itself (longer with reduced motion) and after a click. */
const TURN_MS = { moving: 800, still: 2000, clicked: 5000 };

export function TurningChibi({ look, still }: { look: Look; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [{ way, clicked }, turn] = useState({ way: 0, clicked: false });

  useEffect(() => {
    const ms = clicked ? TURN_MS.clicked : still ? TURN_MS.still : TURN_MS.moving;
    const timer = setTimeout(() => turn({ way: nextWay(way), clicked: false }), ms);
    return () => clearTimeout(timer);
  }, [way, clicked, still]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, CHIBI_PX, CHIBI_PX);
    drawChibiAt(look, way, (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    });
  }, [look, way]);

  return (
    <button
      type="button" id="creation-preview" {...NO_FOCUS} aria-label="Turn around" data-way={way}
      data-hair={`${look.hair} ${look.hairColor}`} onClick={() => turn({ way: nextWay(way), clicked: true })}
      className="absolute inset-0 flex cursor-pointer items-center justify-center"
    >
      {/* A whole number of screen pixels to each of its own. */}
      <canvas ref={canvas} width={CHIBI_PX} height={CHIBI_PX} className="size-36 [image-rendering:pixelated]" />
    </button>
  );
}
