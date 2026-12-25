/** One of the two in a conversation, in a stone niche standing on the box's end: lit while they speak, dim while not. */
import type { Canvas } from "../../gfx/portraits/canvas.js";
import { AnonymousPicture } from "../components/AnonymousPicture.js";
import { EngravedFrame } from "../components/EngravedFrame.js";
import { Bust } from "./Bust.js";
import { BUST_INSET_PX } from "./fit.js";

/** The frame's own lines, round the bust. */
const RIM_PX = 6;
/** How far the niche goes down behind the box, which hides its lower corners. */
const SUNK_PX = 14;

interface NicheProps {
  id: string;
  /** null: nobody has drawn them yet. */
  bust: Canvas | null;
  /** The end of the box they stand on; they face the other. */
  side: "left" | "right";
  speaking: boolean;
  bustPx: number;
}

export function Niche({ id, bust, side, speaking, bustPx }: NicheProps) {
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
            : "bg-radial-[at_50%_40%] from-[#24262d] to-[#0e0f12] to-75%"}
        >
          {bust
            ? <Bust bust={bust} mirrored={side === "left"} sizePx={bustPx} className={speaking ? "" : "brightness-60"} />
            : <div style={{ width: bustPx, height: bustPx }}><AnonymousPicture npc className="block size-full" /></div>}
        </div>
      </EngravedFrame>
    </div>
  );
}
