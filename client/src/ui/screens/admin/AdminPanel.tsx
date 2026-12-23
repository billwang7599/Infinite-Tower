import { useState, type ReactNode } from "react";
import { ENEMY_IDS, GODS, ITEM_IDS, ITEMS, type Cheat } from "@infinite-tower/shared";
import { CloseButton } from "../../components/CloseButton.js";
import { NO_FOCUS } from "../../components/noFocus.js";
import { GOD_NAMES } from "../../hud/blessings.js";
import { useAction } from "../../components/useAction.js";
import { useGame } from "../../context.js";
import { useStore } from "../../useStore.js";
import {
  act, DAY_SPEEDS, DAY_TIMES, FOE_COUNTS, GIVE_COUNTS, loadCheats, outletOf, saveCheats, whyNot,
} from "./admin.js";
import { PaceChips } from "./PaceChips.js";

const CHIP =
  "cursor-pointer rounded-sm border border-bone/20 px-2 py-0.5 enabled:hover:border-bone/50 "
  + "enabled:hover:bg-bone/10 disabled:cursor-default disabled:opacity-35";
const CHIP_ON = "cursor-pointer rounded-sm border border-cinnabar/70 bg-cinnabar/15 px-2 py-0.5 text-cinnabar";

export function AdminPanel() {
  const game = useGame();
  const { ui: { admin, screen, battle }, input } = game;
  const mode = useStore(screen, (s) => s.mode);
  const againstEnemies = useStore(battle, (s) => s.result === "fighting" && !s.duel);
  const to = outletOf(game);
  const cheat = (cheat: Cheat) => act(to, { cheat });
  const off = (kind: Cheat["kind"]) => whyNot(kind, { mode, againstEnemies }) !== null;
  const open = useStore(admin, (s) => s.open);
  const invulnerable = useStore(admin, (s) => s.invulnerable);
  const keepInventory = useStore(admin, (s) => s.keepInventory);
  const speed = useStore(admin, (s) => s.daySpeed);
  const [count, setCount] = useState(() => loadCheats(localStorage).giveCount);
  const [foes, setFoes] = useState<number>(1);

  useAction(input, ["adminPanel", "closeAdmin"], (action, repeat) => {
    if (repeat) return false;
    admin.set({ open: action === "adminPanel" && !open });
  });
  useAction(input, ["killEnemy"], (_action, repeat) => {
    if (!repeat) cheat({ kind: "kill" });
  });

  if (!open) return null;
  return (
    <aside
      id="admin-panel"
      className={
        "absolute top-24 left-4 flex max-h-[calc(100%-17rem)] w-72 flex-col gap-3 overflow-y-auto rounded-sm border "
        + "border-bone/15 bg-stone/90 p-3 text-xs text-bone shadow-[0_10px_30px_#000a] select-none"
      }
    >
      <header className="flex items-center justify-between">
        <h2 className="text-sm tracking-[0.3em] text-cinnabar uppercase">Admin</h2>
        <CloseButton close={() => admin.set({ open: false })} />
      </header>
      <Section title="Time of day">
        {DAY_TIMES.map(({ label, fraction }) => (
          <button key={label} type="button" {...NO_FOCUS} className={CHIP}
            onClick={() => act(to, { dayTime: fraction })}>
            {label}
          </button>
        ))}
      </Section>
      <Section title="Day speed">
        {DAY_SPEEDS.map((s) => (
          <button key={s} type="button" {...NO_FOCUS} className={s === speed ? CHIP_ON : CHIP}
            onClick={() => act(to, { daySpeed: s })}>
            {s}×
          </button>
        ))}
      </Section>
      <Section title="Player">
        <button type="button" id="admin-invulnerable" {...NO_FOCUS} className={invulnerable ? CHIP_ON : CHIP}
          onClick={() => cheat({ kind: "invulnerable", on: !invulnerable })}>
          Invulnerable {invulnerable ? "on" : "off"}
        </button>
        <button type="button" id="admin-keep-inventory" {...NO_FOCUS} className={keepInventory ? CHIP_ON : CHIP}
          onClick={() => cheat({ kind: "keepInventory", on: !keepInventory })}>
          Keep inventory {keepInventory ? "on" : "off"}
        </button>
        <button type="button" id="admin-heal" {...NO_FOCUS} className={CHIP} onClick={() => cheat({ kind: "heal" })}>
          Heal
        </button>
        <button type="button" id="admin-reset-save" {...NO_FOCUS} className={CHIP} disabled={off("resetSave")}
          onClick={() => cheat({ kind: "resetSave" })}>
          Reset my save
        </button>
      </Section>
      <Section title="Fight">
        <button type="button" id="admin-kill" {...NO_FOCUS} className={CHIP} disabled={off("kill")}
          onClick={() => cheat({ kind: "kill" })}>
          Kill enemy
        </button>
        <span className="basis-full" />
        <span className="self-center text-bone/60">Foes</span>
        {FOE_COUNTS.map((n) => (
          <button key={n} type="button" {...NO_FOCUS} className={n === foes ? CHIP_ON : CHIP} onClick={() => setFoes(n)}>
            {n}
          </button>
        ))}
        <span className="basis-full" />
        {ENEMY_IDS.map((enemy) => (
          <button key={enemy} type="button" {...NO_FOCUS} className={CHIP} disabled={off("encounter")}
            onClick={() => { admin.set({ open: false }); cheat({ kind: "encounter", enemy, count: foes }); }}>
            {enemy}
          </button>
        ))}
      </Section>
      <Section title="Sword pace (next fight)"><PaceChips chip={CHIP} chipOn={CHIP_ON} /></Section>
      <Section title="Core">
        <button type="button" id="admin-step-down" {...NO_FOCUS} className={CHIP}
          onClick={() => cheat({ kind: "coreStep", add: false })}>
          − step
        </button>
        <button type="button" id="admin-step-up" {...NO_FOCUS} className={CHIP}
          onClick={() => cheat({ kind: "coreStep", add: true })}>
          + step
        </button>
      </Section>
      <Section title="Quests (overworld)">
        <button type="button" id="admin-complete-quest" {...NO_FOCUS} className={CHIP} disabled={off("completeQuest")}
          onClick={() => cheat({ kind: "completeQuest" })}>
          Complete current quest
        </button>
      </Section>
      <Section title="Faith (overworld)">
        {GODS.map((god) => (
          <button key={god} type="button" data-faith={god} {...NO_FOCUS} className={CHIP} disabled={off("faith")}
            onClick={() => cheat({ kind: "faith", god })}>
            {GOD_NAMES[god]}
          </button>
        ))}
      </Section>
      <Section title="Give">
        {GIVE_COUNTS.map((c) => (
          <button key={c} type="button" {...NO_FOCUS} className={c === count ? CHIP_ON : CHIP}
            onClick={() => { setCount(c); saveCheats(localStorage, { giveCount: c }); }}>
            ×{c}
          </button>
        ))}
        <span className="basis-full" />
        {ITEM_IDS.map((item) => (
          <button key={item} type="button" {...NO_FOCUS} className={CHIP}
            onClick={() => cheat({ kind: "give", item, count })}>
            {ITEMS[item].name}
          </button>
        ))}
      </Section>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-[11px] tracking-wider text-bone/50 uppercase">{title}</h3>
      <div className="flex flex-wrap gap-1">{children}</div>
    </section>
  );
}
