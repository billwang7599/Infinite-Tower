import { useGame } from "../context.js";
import { useStore } from "../useStore.js";
import { HUD_GLOW, HUD_HAZE } from "../components/styles.js";
import { RealmSeal } from "./RealmSeal.js";

/** Your name with your realm's seal, over the bars at top left: the one place the HUD shows it (both modes).
 * With a dark glow of its own, so it reads over pale stone. Under the bars, so its haze never dims them. */
export function PlayerName() {
  const { you } = useGame().ui;
  const name = useStore(you, (s) => s.character?.name);
  const core = useStore(you, (s) => s.core);
  if (!name) return null;
  return (
    <div className="mb-1.5 flex items-center gap-2 text-[13px] tracking-[0.24em] uppercase">
      <RealmSeal core={core} />
      <span className={`relative isolate ${HUD_GLOW}`}>
        <span aria-hidden className={HUD_HAZE} />
        <span id="player-name">{name}</span>
      </span>
    </div>
  );
}
