import {
  carriedCounts, COIN_LETTER, COINS, exchangeRate, formatPrice, inscriptionSlots, itemDef, moneyIn, type CoinId,
  type CoreState, type Gear, type InscriptionId, type ItemId, type ShopView,
} from "@infinite-tower/shared";
import { NO_FOCUS } from "../../components/noFocus.js";
import { BUTTON, LABEL, WELL } from "../../components/styles.js";
import { INSCRIPTION_TEXT, inscriptionName, inscriptionRarity } from "../inscriptions.js";
import { ItemPicture } from "./BagGrid.js";
import { useGame } from "../../context.js";
import { EQUIPMENT_WIDTH_PX } from "./grid.js";
import { RARITY_TEXT } from "./itemInfo.js";

// The row's picture well (size-12) less its inset.
const PICTURE_PX = 44;
const SMALL_BUTTON = `${BUTTON.primary} px-2.5! py-1! tracking-[0.1em]!`;
const ROW = "flex gap-2.5 bg-pit/40 py-1 pr-2 pl-1 inset-ring inset-ring-bone/10";
const EXCHANGES = COINS.flatMap((coin, i) => {
  const smaller = COINS[i + 1];
  return smaller ? [[coin, smaller], [smaller, coin]] as [CoinId, CoinId][] : [];
});

interface ShopColumnProps {
  shop: ShopView;
  gear: Gear;
  core: CoreState;
}

export function ShopColumn({ shop, gear, core }: ShopColumnProps) {
  const { request } = useGame().actions;
  const money = moneyIn(gear.bag, gear.pack, gear.cloth);
  const counts = carriedCounts(gear);
  const coins = (coin: CoinId) => counts[coin] ?? 0;
  const discounted = shop.stock.some((s) => s.price < s.fullPrice);
  const buys = Object.keys(shop.buys) as ItemId[];
  return (
    <div id="shop" className="flex flex-col gap-3 text-sm" style={{ width: EQUIPMENT_WIDTH_PX }}>
      {shop.stock.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {shop.stock.map(({ item, price, fullPrice }) => {
            const short = money < price;
            return (
              <li key={item} data-item={item} data-afford={!short} className={`items-center ${ROW}`}>
                <div className={`relative size-12 shrink-0 cut-6 clip-cut ${WELL} ${short ? "opacity-60" : ""}`}>
                  <ItemPicture item={item} turned={false} maxPx={PICTURE_PX} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`truncate ${RARITY_TEXT[itemDef(item).rarity]}`}>{itemDef(item).name}</div>
                  <div className="text-[13px] tabular-nums">
                    <span className={`font-semibold ${short ? "text-error" : "text-bone"}`}>{formatPrice(price)}</span>
                    {price < fullPrice && (
                      <span className="ml-1.5 text-bone/65 line-through">{formatPrice(fullPrice)}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button" {...NO_FOCUS} className={SMALL_BUTTON} disabled={short}
                  title={short ? `${formatPrice(price - money)} short` : undefined}
                  data-buy={item} onClick={() => request({ t: "buy", item })}
                >
                  Buy
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {shop.carving && (
        <Rings
          core={core} remove={shop.carving.remove} uncarve={(inscription) => request({ t: "uncarve", inscription })}
        />
      )}
      {/* Its room is kept once the discount is spent: the panel is scaled to fit its height, so a line coming and
          going would resize the whole panel, and the bag under the pointer with it. */}
      {shop.stock.length > 0 && (
        <p className={`text-xs text-bone/65 italic ${discounted ? "" : "invisible"}`} aria-hidden={!discounted}>
          Your first purchase here is cheaper.
        </p>
      )}
      {buys.length > 0 && (
        <p className="text-xs text-bone/65">
          Buys {buys.map((item) => itemDef(item).name.toLowerCase()).join(", ")}: pick one in your bag to sell it.
        </p>
      )}
      <div className="flex flex-col gap-1.5 border-t border-bone/13 pt-2.5">
        <div className="flex items-baseline justify-between">
          <span className={LABEL}>Your coins</span>
          <span id="shop-money" className="font-semibold tabular-nums">{formatPrice(money)}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {EXCHANGES.map(([from, to]) => {
            const { give, get } = exchangeRate(from, to)!;
            return (
              <button
                key={`${from}-${to}`} type="button" {...NO_FOCUS} className={SMALL_BUTTON} disabled={coins(from) < give}
                data-exchange={`${from}>${to}`} onClick={() => request({ t: "exchange", from, to })}
              >
                {give}{COIN_LETTER[from]} → {get}{COIN_LETTER[to]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface RingsProps {
  core: CoreState;
  remove: NonNullable<ShopView["carving"]>["remove"];
  uncarve: (inscription: InscriptionId) => void;
}

function Rings({ core, remove, uncarve }: RingsProps) {
  return (
    <div id="shop-rings" className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span className={LABEL}>Rings on your core</span>
        <span className="text-xs tabular-nums">{core.inscriptions.length} / {inscriptionSlots(core)}</span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {core.inscriptions.map((id) => {
          const price = remove[inscriptionRarity(id)];
          return (
            <li key={id} data-inscription={id} className={`items-start ${ROW}`}>
              <div className="min-w-0 flex-1">
                <div className={RARITY_TEXT[inscriptionRarity(id)]}>{inscriptionName(id)}</div>
                <p className="text-xs text-bone/65">{INSCRIPTION_TEXT[id]}</p>
              </div>
              <button
                type="button" {...NO_FOCUS} className={SMALL_BUTTON} data-uncarve={id} onClick={() => uncarve(id)}
                title={`Unmake it for ${formatPrice(price.copper)} and ${price.essence} essence: it's gone for good`}
              >
                Unmake
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-bone/65">Pick a sigil in your bag to carve it.</p>
    </div>
  );
}
