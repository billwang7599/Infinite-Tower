/**
 * The one profile picture everyone has for now (the user: a default, anonymous picture, never the avatar): a plain
 * bust carved into stone. Vector, so it stays crisp at any size; fills its box (size it with `className`). A person
 * the game speaks for (an NPC) is cut the same, with a gilt edge instead of bone.
 */
import { useId } from "react";
import { BUST_PATH, BUST_VIEW } from "./anonymousBust.js";

export function AnonymousPicture({ npc = false, className }: { npc?: boolean; className: string }) {
  const id = useId();
  const edge = npc ? "var(--color-gilt)" : "var(--color-bone)";
  return (
    <svg
      viewBox={`0 0 ${BUST_VIEW} ${BUST_VIEW}`} preserveAspectRatio="xMidYMid slice" aria-hidden
      data-picture={npc ? "npc" : "anonymous"} className={className}
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="38%" r="70%">
          <stop offset="0" stopColor="#24262d" />
          <stop offset="1" stopColor="#0e0f12" />
        </radialGradient>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={edge} stopOpacity="0.2" />
          <stop offset="1" stopColor={edge} stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <rect width={BUST_VIEW} height={BUST_VIEW} fill={`url(#${id}-bg)`} />
      {/* The cut: a dark lip above and left, the bust's face, then a thin lit edge. */}
      <path d={BUST_PATH} transform="translate(-0.6 -0.8)" fill="#050506" fillOpacity="0.7" />
      <path d={BUST_PATH} fill={`url(#${id}-fill)`} stroke={edge} strokeOpacity="0.42" strokeWidth="0.7" />
      <circle cx={BUST_VIEW / 2} cy={BUST_VIEW / 2} r={BUST_VIEW / 2 - 3} fill="none" stroke={edge}
        strokeOpacity="0.1" strokeWidth="0.5" />
    </svg>
  );
}
