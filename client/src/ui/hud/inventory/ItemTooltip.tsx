/** The tooltip over a hovered item: its name and rarity, size and weight, damage, what it does, and how it measures
 * up against what's worn where it would go. */
import { itemDef, type BagItem, type Cell, type Equipment } from "@infinite-tower/shared";
import { compareWithWorn } from "./compare.js";
import { itemInfo, RARITY_TEXT } from "./itemInfo.js";
import { tooltipSpot } from "./tooltipSpot.js";

interface TooltipProps {
  stack: BagItem;
  at: Cell;
  panel: { width: number; height: number };
  /** What's left of the window under the pointer, in the panel's own pixels. */
  roomBelowPx: number;
  /** What's worn, to compare with; null for an item that is itself worn. */
  equipment: Equipment | null;
}

export function ItemTooltip({ stack, at, panel, roomBelowPx, equipment }: TooltipProps) {
  const info = itemInfo(stack);
  const compared = equipment && compareWithWorn(stack.item, equipment);
  return (
    <div
      id="bag-tooltip" role="tooltip" data-item={stack.item}
      className={
        "pointer-events-none absolute z-30 w-max max-w-64 animate-fade-in cut-8 engraved px-3.5 py-2.5 text-[13px]/5 "
        + "font-normal motion-reduce:animate-none"
      }
      style={tooltipSpot(at, panel, roomBelowPx)}
    >
      <div className="mb-1.5 border-b border-bone/13 pb-1.5">
        <div className={`text-sm font-semibold tracking-[0.16em] uppercase ${RARITY_TEXT[info.rarity]}`}>
          {info.name}
        </div>
        <div id="bag-tooltip-rarity" className={`text-xs opacity-80 ${RARITY_TEXT[info.rarity]}`}>
          {info.rarityLine}
        </div>
      </div>
      {info.damage && <div id="bag-tooltip-damage" className="text-bone tabular-nums">{info.damage}</div>}
      <div className="text-bone/60 tabular-nums">Size {info.size} · Weight {info.weight}</div>
      {info.effect && <div className="mt-1 text-verdigris">{info.effect}</div>}
      {compared && compared.lines.length > 0 && (
        <div id="bag-tooltip-compare" className="mt-1.5 border-t border-bone/13 pt-1.5">
          <div className="text-xs text-bone/65">Against your {itemDef(compared.worn).name.toLowerCase()}</div>
          <div className="flex flex-wrap gap-x-3 tabular-nums">
            {compared.lines.map((line) => (
              <span key={line.label} data-better={line.better}>
                <span className="text-bone/60">{line.label} </span>
                <span className={line.better ? "text-ping-good" : "text-error"}>{line.change}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
