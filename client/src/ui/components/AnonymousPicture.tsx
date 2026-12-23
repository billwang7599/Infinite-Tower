/**
 * The one profile picture everyone has for now (the user: a default, anonymous picture, never the avatar): a plain
 * bust cut as a cameo into a stone medallion. Vector, so it stays crisp at any size; fills its box (size it with
 * `className`). A person the game speaks for (an NPC) is cut the same, with a gilt edge instead of bone. `paper`
 * draws it in ink for the white System screens (creation).
 */
import { useId } from "react";
import { BUST_PATH, BUST_VIEW, MEDALLION } from "./anonymousBust.js";

interface AnonymousPictureProps {
  npc?: boolean;
  paper?: boolean;
  className: string;
}

const TONES = {
  stone: { top: "#24262d", bottom: "#0e0f12", face: "#2b2d35", lip: "#050506" },
  paper: { top: "#ffffff00", bottom: "#ffffff00", face: "#e9e6de", lip: "#ffffff" },
};

export function AnonymousPicture({ npc = false, paper = false, className }: AnonymousPictureProps) {
  const id = useId();
  const tone = TONES[paper ? "paper" : "stone"];
  const edge = paper ? "var(--color-ink)" : npc ? "var(--color-gilt)" : "var(--color-bone)";
  const { cx, cy, r, ringR } = MEDALLION;
  return (
    <svg
      viewBox={`0 0 ${BUST_VIEW} ${BUST_VIEW}`} preserveAspectRatio="xMidYMid slice" aria-hidden
      data-picture={npc ? "npc" : "anonymous"} className={className}
    >
      <defs>
        <radialGradient id={`${id}-bg`} cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor={tone.top} />
          <stop offset="1" stopColor={tone.bottom} />
        </radialGradient>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={edge} stopOpacity={paper ? 0.16 : 0.3} />
          <stop offset="1" stopColor={edge} stopOpacity={paper ? 0.05 : 0.08} />
        </linearGradient>
        <clipPath id={`${id}-cut`}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      <rect width={BUST_VIEW} height={BUST_VIEW} fill={`url(#${id}-bg)`} />
      {/* The medallion's floor, sunk: a dark lip at the top, then the bust raised on it with a lit edge. */}
      <circle cx={cx} cy={cy} r={r} fill={tone.face} fillOpacity={paper ? 1 : 0.55} />
      <circle cx={cx} cy={cy + 0.8} r={r} fill="none" stroke={tone.lip} strokeOpacity="0.55" strokeWidth="1.2"
        clipPath={`url(#${id}-cut)`} />
      <g clipPath={`url(#${id}-cut)`}>
        <path d={BUST_PATH} transform="translate(0 0.9)" fill={tone.lip} fillOpacity={paper ? 0.9 : 0.55} />
        <path d={BUST_PATH} fill={`url(#${id}-fill)`} stroke={edge} strokeOpacity={paper ? 0.45 : 0.5}
          strokeWidth="0.6" />
      </g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={edge} strokeOpacity={paper ? 0.35 : 0.3} strokeWidth="0.6" />
      <circle cx={cx} cy={cy} r={ringR} fill="none" stroke={edge} strokeOpacity={paper ? 0.2 : 0.14}
        strokeWidth="0.5" />
    </svg>
  );
}
