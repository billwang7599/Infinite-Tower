import { useGame } from "../context.js";
import { HUD_PLATE } from "../components/styles.js";
import { useStore } from "../useStore.js";

export function pingReadout(ms: number | null): { text: string; color: string } {
  if (ms === null) return { text: "—", color: "text-bone/60" };
  return { text: `${ms} ms`, color: ms < 100 ? "text-ping-good" : ms < 200 ? "text-ping-fair" : "text-ping-poor" };
}

/** Wide enough for four digits, so what's beside it doesn't shift. The plate is outside its box, so the row it's in never moves. */
export function Ping() {
  const { ui: { ping }, settings: { hud } } = useGame();
  const ms = useStore(ping, (s) => s.ms);
  const shown = useStore(hud, (s) => s.showPing);
  if (!shown) return null;
  const { text, color } = pingReadout(ms);
  return (
    <div id="ping" className="relative isolate ml-2 flex min-w-16 items-center gap-1.5 text-[13px] tabular-nums">
      <span aria-hidden className={`absolute -inset-x-1.5 -inset-y-1 -z-10 ${HUD_PLATE}`} />
      <span className={`size-[7px] rounded-full bg-current ${color}`} />
      {text}
    </div>
  );
}
