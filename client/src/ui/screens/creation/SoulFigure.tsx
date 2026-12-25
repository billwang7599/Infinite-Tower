/**
 * Who you are, before the tower gives you a body: a soft light (the soul from our world, plan/lore.md) and, standing
 * in it once there's one to show, the body as others will see it, turning; under it the name as it's typed.
 */
import type { Look } from "@infinite-tower/shared";
import { TurningChibi } from "../../components/TurningChibi.js";

export function SoulFigure({ name, look, still }: { name: string; look: Look; still: boolean }) {
  return (
    <figure id="creation-soul" className="relative flex flex-col items-center gap-3">
      <div className="relative size-48">
        <span className={`absolute inset-0 rounded-full bg-radial from-gilt/35 via-gilt/10 to-transparent to-70% ${
          still ? "" : "animate-breathe [animation-duration:5s]"
        }`} />
        <span className="absolute inset-[12%] rounded-full bg-radial from-white from-20% via-[#f6ead0] to-gilt/0 to-75%" />
        <span className="absolute inset-[6%] rounded-full border border-gilt/60" />
        <TurningChibi id="creation-preview" look={look} still={still} />
      </div>
      <figcaption className="flex min-h-10 flex-col items-center">
        <span className="text-[28px]/10 tracking-[0.18em] text-ink uppercase">{name.trim() || "\u00a0"}</span>
        <span className="mt-1 h-px w-56 bg-linear-to-r from-transparent via-gilt/60 to-transparent" />
      </figcaption>
    </figure>
  );
}
