import { playerBust } from "../../gfx/portraits/busts.js";
import { NO_FOCUS } from "../components/noFocus.js";
import { BUTTON } from "../components/styles.js";
import { useAction } from "../components/useAction.js";
import { describeItems } from "../notifications/battleResult.js";
import { useGame } from "../context.js";
import { useStore } from "../useStore.js";
import { DIALOGUE_BOTTOM_PX } from "./fit.js";
import { withKeys } from "./keys.js";
import { Niche } from "./Niche.js";
import { OFFER_BUTTONS } from "./offerButtons.js";
import { useDialogueFit } from "./useDialogueFit.js";

export function Dialogue() {
  const { ui, input, settings: { bindings }, actions } = useGame();
  const { dialogue, closeDialogue: close } = ui, { interact: next, takeOffer: take } = actions;
  const open = useStore(dialogue, (s) => s.open);
  const name = useStore(dialogue, (s) => s.name);
  const npc = useStore(dialogue, (s) => s.npc);
  const face = useStore(dialogue, (s) => s.face);
  const you = useStore(ui.you, (s) => s.character);
  const fit = useDialogueFit();
  const keys = useStore(bindings, (s) => s);
  const text = withKeys(useStore(dialogue, (s) => s.lines[s.line] ?? ""), keys);
  const offer = useStore(dialogue, (s) => (s.line === s.lines.length - 1 ? s.offer : null));
  const line = useStore(dialogue, (s) => s.line);
  const more = useStore(dialogue, (s) => s.line < s.lines.length - 1);
  useAction(input, ["nextLine", "closeDialogue"], (action, repeat) => {
    if (repeat) return;
    if (action === "nextLine") next();
    else close();
  });
  if (!open || !fit) return null;
  return (
    <div
      id="dialogue" style={{ left: fit.left, width: fit.widthPx, bottom: DIALOGUE_BOTTOM_PX }}
      className={
        "pointer-events-auto absolute flex flex-col gap-3 "
        + "cut-14 engraved p-5 text-bone animate-carve-in motion-reduce:animate-none"
      }
    >
      <button
        type="button" aria-label={`${name} says`} {...NO_FOCUS} onClick={next}
        className="flex min-h-24 cursor-pointer items-start text-left focus-visible:outline-none"
      >
        {npc && fit.busts && (
          <>
            {/* Only the townsperson speaks, so far. */}
            <Niche id="dialogue-them" face={face} side="left" speaking fit={fit.busts.them} framePx={fit.busts.framePx} />
            <Niche
              id="dialogue-you" face={playerBust(you)} side="right" speaking={false} fit={fit.busts.you}
              framePx={fit.busts.framePx}
            />
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <div id="dialogue-name" className="text-[15px] font-semibold tracking-[0.16em] text-cinnabar uppercase">
            {name}
          </div>
          <p
            id="dialogue-line" key={line}
            className="animate-fade-in text-[17px]/[1.55] text-bone/95 motion-reduce:animate-none"
          >
            {text}
            {more && <span aria-hidden className="ml-2 inline-block animate-blink text-[11px] text-cinnabar">▼</span>}
          </p>
        </div>
      </button>
      {offer && (
        <div id="dialogue-offer" className="flex items-center justify-end gap-3 border-t border-bone/13 pt-3">
          <span className="mr-auto text-sm text-bone/75">
            {offer.kind === "quest"
              ? <><span className="font-semibold text-cinnabar">{offer.title}</span>: {offer.step}</>
              : offer.kind === "shop" || offer.kind === "haircut"
                ? <span className="font-semibold text-cinnabar">{offer.name}</span>
              : offer.kind === "train" ? <>Spar with <span className="font-semibold text-cinnabar">{offer.foe}</span></>
              : `Hand over ${describeItems({ [offer.item]: offer.count })}?`}
          </span>
          <button
            type="button" id="dialogue-take" {...NO_FOCUS} onClick={() => take(offer)}
            className={`shrink-0 whitespace-nowrap ${BUTTON.primary}`}
          >
            {OFFER_BUTTONS[offer.kind]}
          </button>
          <button
            type="button" id="dialogue-decline" {...NO_FOCUS} onClick={close}
            className={`shrink-0 whitespace-nowrap ${BUTTON.plain}`}
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}
