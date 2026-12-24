import { NO_PILE, type Gear } from "@infinite-tower/shared";
import { useMemo } from "react";
import { useGame } from "../context.js";
import { Confirm } from "../components/Confirm.js";
import { HUD_PLATE, HUD_QUIET, HUD_SHADE } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import { keyName } from "../keyNames.js";
import { ChantPopup } from "../skills/ChantPopup.js";
import { Hotbar } from "../skills/Hotbar.js";
import { useStore } from "../useStore.js";
import { Hud, type HudMode } from "./Hud.js";
import { fitFoeBar, useStageSize } from "./layout.js";
import { StatusRow } from "./StatusRow.js";
import { VitalBar } from "./VitalBar.js";

const NO_CLOTH: Gear["cloth"] = { cols: 0, rows: 0, items: [] };

const BATTLE: HudMode = {
  hud: (ui) => ui.battle,
  panels: ["inventory"],
  useBag: () => {
    const { battle: hud, you } = useGame().ui;
    const carried = useStore(hud, (s) => s.carried);
    const afterFight = useStore(hud, (s) => s.afterFight);
    const served = useStore(you, (s) => s.gear);
    const writingPage = useStore(hud, (s) => s.writingPage);
    const canHeal = useStore(hud, (s) => s.hpFraction < 1);
    const usingInFight = useStore(hud, (s) => s.using);
    const usingServed = useStore(you, (s) => s.using);
    // After a win the bag is the server's, as on the overworld, with the drops opened beside it.
    const gear = useMemo(
      () => (afterFight ? { ...served, cloth: NO_CLOTH } : { ...carried, cloth: NO_CLOTH, pile: NO_PILE }),
      [afterFight, served, carried],
    );
    return { gear, using: afterFight ? usingServed : usingInFight, canHeal, writingPage };
  },
  bagOpens: (ui) => ui.battle.get().result === "fighting" || ui.battle.get().afterFight,
};

export function BattleHud() {
  return (
    <Hud id="battle-hud" mode={BATTLE}>
      <BossBar />
      <Hotbar />
      <LeaveHint />
      <ArenaTimer />
      <ChantPopup />
      <LeaveArena />
      <Reticle />
    </Hud>
  );
}

function Reticle() {
  const locked = useStore(useGame().input.pointer, (s) => s.locked);
  if (!locked) return null;
  return (
    <div id="reticle" className="absolute top-1/2 left-1/2 size-[3px] -translate-1/2 bg-bone/90 ring-1 ring-pit/50" />
  );
}

function ArenaTimer() {
  const { ui: { battle: hud }, settings: { bindings } } = useGame();
  const afterFight = useStore(hud, (s) => s.afterFight);
  const secondsLeft = useStore(hud, (s) => s.arenaSecondsLeft);
  const leaveKey = useStore(bindings, (s) => s.battle.leave[0]);
  if (!afterFight) return null;
  const clock = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
  return (
    <div id="arena-timer" className={`absolute top-2 left-1/2 -translate-x-1/2 px-5 py-1.5 text-center ${HUD_PLATE}`}>
      <div className="text-[15px] font-semibold tracking-[0.14em]">
        The arena closes in <span className="tabular-nums">{clock}</span>
      </div>
      {leaveKey && (
        <div className={`mt-0.5 text-[13px] tracking-[0.12em] ${HUD_QUIET}`}>Press {keyName(leaveKey)} to leave</div>
      )}
    </div>
  );
}

function LeaveArena() {
  const { ui: { leaveArena: asking }, input, actions } = useGame();
  const leave = () => actions.leaveBattle(true);
  const open = useStore(asking, (s) => s.asking);
  const stay = () => asking.set({ asking: false });
  useAction(input, ["leave", "stayInArena"], (action, repeat) => {
    if (repeat || !open) return false;
    if (action === "leave") leave();
    else stay();
  });
  if (!open) return null;
  return (
    <Confirm
      id="leave-arena" title="Leave the drops behind?" yes="Leave" no="Stay"
      answer={(yes) => (yes ? leave() : stay())} className="top-1/3 px-7 py-5"
    >
      <div className="mb-3 text-sm opacity-80">
        Once everyone has left, what's left will lie where the fight began, for anyone to take.
      </div>
    </Confirm>
  );
}

/** Full behind the foe's name and no further, fading out just past it: your boots may stand behind the bar, which has
 * a dark groove of its own. */
const NAME_SHADE = "pointer-events-none absolute -inset-x-5 -inset-y-2 -z-10 "
  + "mask-x-from-[calc(100%-1.25rem)] mask-y-from-[calc(100%-0.5rem)]";

function BossBar() {
  const { battle: hud, panel } = useGame().ui;
  const name = useStore(hud, (s) => s.enemyName);
  const hpFraction = useStore(hud, (s) => s.enemyHpFraction);
  const worn = useStore(hud, (s) => s.enemyWorn);
  const alive = useStore(hud, (s) => s.enemyAlive);
  const statuses = useStore(hud, (s) => s.enemyStatuses);
  // Clear of the bag, which opens over its own place.
  const panelWidthPx = useStore(panel, (s) => (s.open === null ? null : s.widthPx));
  const beside = fitFoeBar(useStageSize(), panelWidthPx);
  const place = beside ? "" : "left-1/2 w-[min(640px,70%,100%-20rem)] -translate-x-1/2";
  return (
    <div
      aria-hidden={!alive}
      style={beside ? { left: beside.left, width: beside.widthPx } : undefined}
      className={`absolute bottom-12 isolate ${place} transition-opacity duration-600 ${
        alive ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="mb-1.5 flex items-end justify-between gap-3">
        <div id="boss-name" className="relative text-base tracking-[0.22em] uppercase">
          <span aria-hidden className={`${NAME_SHADE} ${HUD_SHADE}`} />
          {name}
        </div>
        <StatusRow id="enemy-statuses" icons={statuses} className="justify-end" />
      </div>
      <VitalBar
        id="boss-bar" fraction={hpFraction} fill="from-boss to-boss-dark" chip="bg-chip" className="h-2" strain={worn}
      />
    </div>
  );
}

/** Once the result shows (who won is a corner notice), the leave key, unless the arena's clock names it. */
function LeaveHint() {
  const { ui: { battle: hud }, settings: { bindings } } = useGame();
  const show = useStore(hud, (s) => s.showResult);
  const afterFight = useStore(hud, (s) => s.afterFight);
  const leaveKey = useStore(bindings, (s) => s.battle.leave[0]);
  const shown = show && leaveKey && !afterFight;
  return (
    <div
      id="leave-hint" aria-hidden={!shown}
      className={`absolute top-2 left-1/2 -translate-x-1/2 px-5 py-1.5 text-[13px] tracking-[0.12em] transition-opacity ${
        shown ? "opacity-100" : "opacity-0"
      } duration-1200 ${HUD_PLATE}`}
    >
      {leaveKey && <span className={HUD_QUIET}>Press {keyName(leaveKey)} to leave</span>}
    </div>
  );
}
