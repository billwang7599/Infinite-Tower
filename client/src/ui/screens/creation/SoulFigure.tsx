/**
 * Who you are, before the tower gives you a body: a soft light (the soul from our world, plan/lore.md) and, standing in
 * it, you as a conversation will show you, with the body others see beside it, turning; under them the name as it's typed.
 */
import { playerLook, type Character } from "@infinite-tower/shared";
import { TurningChibi } from "../../components/TurningChibi.js";
import { YourPortrait } from "../../components/YourPortrait.js";

interface SoulFigureProps {
  character: Character;
  still: boolean;
  /** The screen's (creationScale). */
  zoom: number;
}

export function SoulFigure({ character, still, zoom }: SoulFigureProps) {
  return (
    <figure id="creation-soul" className="relative flex flex-col items-center gap-2">
      <div className="relative flex h-64 items-end gap-2">
        <span className={`absolute -inset-x-16 -inset-y-2 rounded-full bg-radial from-gilt/40 via-gilt/15 to-transparent to-70% ${
          still ? "" : "animate-breathe [animation-duration:5s]"
        }`} />
        <div className="relative"><YourPortrait id="creation-portrait" of={character} sizePx={256} zoom={zoom} /></div>
        <div className="relative h-44 w-36"><TurningChibi id="creation-preview" look={playerLook(character)} still={still} /></div>
      </div>
      <figcaption className="flex min-h-10 flex-col items-center">
        <span className="text-[28px]/10 tracking-[0.18em] text-ink uppercase">{character.name.trim() || "\u00a0"}</span>
        <span className="mt-1 h-px w-56 bg-linear-to-r from-transparent via-gilt/60 to-transparent" />
      </figcaption>
    </figure>
  );
}
