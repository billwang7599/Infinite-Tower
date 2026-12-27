/** One of the two talking, standing free behind their end of the box: a shade dimmer while they listen. */
import { AnonymousPicture } from "../components/AnonymousPicture.js";
import type { Face } from "../components/Drawing.js";
import { Bust } from "./Bust.js";
import { BUST_INSET_PX, type BustFit } from "./fit.js";
import { isMirrored, SIDE_OF, type Who } from "./sides.js";

/** How far their foot goes down behind the box's edge, so no gap shows: whole pixels at every usual screen scale. */
const SUNK_PX = 4;
/** What would hang below the foot is cut off, not shown past the box's cut corner; the other sides are open. */
const CUT_AT_FOOT = "inset(-50% -50% 0)";
/** It follows the figure's own shape, and lifts it off ground as bright or as busy as itself. */
const SHADOW = "drop-shadow-[0_2px_4px_#000000a6]";

interface TalkerProps {
  who: Who;
  /** null: their picture couldn't be had. */
  face: Face | null;
  speaking: boolean;
  fit: BustFit;
  framePx: number;
}

export function Talker({ who, face, speaking, fit, framePx }: TalkerProps) {
  return (
    <div
      id={`dialogue-${who}`} data-speaking={speaking} className="absolute bottom-full -z-20"
      style={{ [SIDE_OF[who]]: BUST_INSET_PX, marginBottom: -SUNK_PX, clipPath: CUT_AT_FOOT }}
    >
      {face
        ? <Bust face={face} mirrored={isMirrored(who)} fit={fit} framePx={framePx} className={`${SHADOW} ${speaking ? "" : "brightness-95"}`} />
        : <AnonymousToken sizePx={framePx} />}
    </div>
  );
}

/** Only the round medallion, without the square it's set in elsewhere: a stone token standing on the box. */
function AnonymousToken({ sizePx }: { sizePx: number }) {
  return (
    <div className={`flex items-end ${SHADOW}`} style={{ width: sizePx, height: sizePx }}>
      <div className="w-full translate-y-[7%] [clip-path:circle(42.5%)]"><AnonymousPicture npc className="block w-full" /></div>
    </div>
  );
}
