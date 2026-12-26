/** One of the two talking, in a stone niche standing on the box's end: lit while they speak, dim while not. */
import { AnonymousPicture } from "../components/AnonymousPicture.js";
import { EngravedFrame } from "../components/EngravedFrame.js";
import { Bust, type Face } from "./Bust.js";
import { BUST_INSET_PX, type BustFit } from "./fit.js";

/** The frame's own lines, round the bust. */
const RIM_PX = 6;
/** How far the niche goes down behind the box, which hides its lower corners. */
const SUNK_PX = 14;

interface NicheProps {
  id: string;
  /** null: their picture couldn't be had. */
  face: Face | null;
  /** The end of the box they stand on; they face the other. */
  side: "left" | "right";
  speaking: boolean;
  fit: BustFit;
  framePx: number;
}

export function Niche({ id, face, side, speaking, fit, framePx }: NicheProps) {
  return (
    <div
      id={id} data-speaking={speaking} className="absolute bottom-full -z-20"
      style={{ [side]: BUST_INSET_PX - RIM_PX, marginBottom: -SUNK_PX }}
    >
      <EngravedFrame>
        <div
          style={{ padding: `${RIM_PX}px ${RIM_PX}px ${SUNK_PX}px` }}
          className={speaking
            ? "bg-radial-[at_50%_40%] from-[#4a4238] to-[#17171b] to-75%"
            : "bg-radial-[at_50%_40%] from-[#3d424e] to-[#15171c] to-75%"}
        >
          {face
            ? <Bust face={face} mirrored={side === "left"} fit={fit} framePx={framePx} className={speaking ? "" : "brightness-80"} />
            : <div style={{ width: framePx, height: framePx }}><AnonymousPicture npc className="block size-full" /></div>}
        </div>
      </EngravedFrame>
    </div>
  );
}
