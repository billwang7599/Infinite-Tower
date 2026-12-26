/**
 * The selected item, under what's worn: its picture, name and words, and what can be done with it (use, sell,
 * carve).
 */
import { formatPrice, itemDef, type BagItem, type CarvePrice, type Gear } from "@infinite-tower/shared";
import { NO_FOCUS } from "../../components/noFocus.js";
import { BUTTON, WELL } from "../../components/styles.js";
import { useGame } from "../../context.js";
import { useStore } from "../../useStore.js";
import { INSCRIPTION_TEXT } from "../inscriptions.js";
import { ItemPicture } from "./BagGrid.js";
import { emptyBagHint } from "./emptyBag.js";
import { effectsText, itemInfo, RARITY_TEXT } from "./itemInfo.js";

export interface Sale {
  each: number;
  sell: (count: number) => void;
}

export interface Carving {
  price: CarvePrice;
  carve: () => void;
}

interface DetailsProps {
  /** The selected stack. */
  stack: BagItem | null;
  usable: boolean;
  using: boolean;
  use: () => void;
  sale: ((stack: BagItem) => Sale | Carving | null) | null;
}

const PICTURE_PX = 56;
const ACTION = "pointer-events-auto";

/** Under the bag's own grid, no wider than it. */
export function EmptyBagHint({ gear }: { gear: Gear }) {
  const questsKnown = useStore(useGame().ui.questbook, (s) => s.quests.length);
  const hint = emptyBagHint({
    empty: gear.bag.items.length + gear.pack.items.length + gear.quiver.items.length === 0, questsKnown,
  });
  return hint && <p id="bag-hint" className="w-0 min-w-full text-[13px]/[18px] text-bone/60 italic">{hint}</p>;
}

export function BagDetails({ stack, usable, using, use, sale }: DetailsProps) {
  if (!stack) return null;
  const def = itemDef(stack.item), verb = def.consumable?.verb ?? def.wearable?.verb;
  const offer = sale?.(stack) ?? null;
  const selling = offer && "sell" in offer ? offer : null, carving = offer && "carve" in offer ? offer : null;
  return (
    <div id="bag-details" data-item={stack.item} className="flex flex-col gap-2.5">
      <div className="flex items-start gap-3">
        <div className={`relative shrink-0 cut-7 clip-cut ${WELL}`} style={{ width: PICTURE_PX, height: PICTURE_PX }}>
          <ItemPicture item={stack.item} turned={false} maxPx={PICTURE_PX - 8} />
        </div>
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-semibold tracking-[0.14em] uppercase ${RARITY_TEXT[def.rarity]}`}>
            {def.name} {stack.count > 1 && <span className="text-bone tabular-nums">×{stack.count}</span>}
          </div>
          <p className="mt-0.5 text-[13px]/[18px] text-bone/70">
            {def.description}{def.consumable ? ` ${effectsText(def.consumable.effects)}` : ""}
            {def.inscription ? ` ${INSCRIPTION_TEXT[def.inscription]}` : ""}
          </p>
          <p className="mt-1 text-xs text-bone/65 tabular-nums">Weight {itemInfo(stack).weight}</p>
        </div>
      </div>
      {(selling || carving || verb) && (
        <div className="flex flex-wrap gap-2">
          {verb && (
            <button type="button" id="bag-use" {...NO_FOCUS} disabled={!usable} onClick={use}
              className={`${ACTION} ${BUTTON.primary}`}>
              {using && def.consumable ? `${verb}ing…` : verb}
            </button>
          )}
          {selling && (
            <button type="button" id="bag-sell" {...NO_FOCUS} disabled={using} onClick={() => selling.sell(1)}
              className={`${ACTION} ${verb ? BUTTON.plain : BUTTON.primary}`}>
              Sell for {formatPrice(selling.each)}
            </button>
          )}
          {selling && stack.count > 1 && (
            <button type="button" id="bag-sell-all" {...NO_FOCUS} disabled={using}
              onClick={() => selling.sell(stack.count)} className={`${ACTION} ${BUTTON.plain}`}>
              All {stack.count} for {formatPrice(selling.each * stack.count)}
            </button>
          )}
          {carving && (
            <button type="button" id="bag-carve" {...NO_FOCUS} disabled={using} onClick={carving.carve}
              className={`${ACTION} ${BUTTON.primary}`}>
              Carve for {formatPrice(carving.price.copper)} + {carving.price.essence} essence
            </button>
          )}
        </div>
      )}
    </div>
  );
}
