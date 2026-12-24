import { useGame } from "../context.js";
import { useStore } from "../useStore.js";
import { RealmSeal } from "./RealmSeal.js";

/** Your name with your realm's seal, over the bars at top left: the one place the HUD shows it (both modes).
 * Drawn over the bars' shade, which reaches up behind it (PlayerBars.tsx). */
export function PlayerName() {
  const { you } = useGame().ui;
  const name = useStore(you, (s) => s.character?.name);
  const core = useStore(you, (s) => s.core);
  if (!name) return null;
  return (
    <div className="relative z-10 mb-1.5 flex items-center gap-2 text-[13px] tracking-[0.24em] uppercase">
      <RealmSeal core={core} />
      <span id="player-name">{name}</span>
    </div>
  );
}
