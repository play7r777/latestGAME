import { classifyRarity, smartPrice, type CatalogSkin } from "@/lib/game-logic";
import {
  loadSteamMarketSnapshot,
  POINTS_PER_UAH,
  usdToPoints,
  type SteamMarketSnapshot,
} from "@/lib/steam-market";

type RemoteSkin = {
  id: string;
  name: string;
  image: string;
  wears?: Array<{ name: string }>;
};

const CATALOG_URL =
  "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins.json";

const CONDITION_ORDER = [
  "Field-Tested",
  "Minimal Wear",
  "Factory New",
  "Well-Worn",
  "Battle-Scarred",
];

function findMarketVariant(item: RemoteSkin, market: SteamMarketSnapshot) {
  const available = new Set((item.wears ?? []).map((wear) => wear.name));
  const ordered = [
    ...CONDITION_ORDER.filter((condition) => available.has(condition)),
    ...[...available].filter(
      (condition) => !CONDITION_ORDER.includes(condition),
    ),
  ];
  for (const condition of ordered) {
    const marketHashName = `${item.name} (${condition})`;
    const usd = market.pricesUsd[marketHashName];
    if (usd) return { condition, marketHashName, usd };
  }
  const usd = market.pricesUsd[item.name];
  return usd ? { condition: "", marketHashName: item.name, usd } : null;
}

export async function loadCatalog(
  snapshot?: SteamMarketSnapshot,
): Promise<CatalogSkin[]> {
  try {
    const [response, market] = await Promise.all([
      fetch(CATALOG_URL, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }),
      snapshot ? Promise.resolve(snapshot) : loadSteamMarketSnapshot(),
    ]);
    if (!response.ok) return [];
    const items = (await response.json()) as RemoteSkin[];
    return items
      .filter((item) => item.image && item.name.includes(" | "))
      .map((item, index) => {
        const [weapon, name] = item.name.split(" | ");
        const marketVariant = findMarketVariant(item, market);
        const price = marketVariant
          ? usdToPoints(marketVariant.usd, market.usdToUah)
          : smartPrice(weapon, name, index);
        return {
          id: `cs2-${item.id}-${index}`,
          weapon,
          name,
          price,
          image: item.image,
          rarity: classifyRarity(weapon, name, price),
          condition: marketVariant?.condition || undefined,
          marketHashName: marketVariant?.marketHashName,
          steamPriceUah: Number((price / POINTS_PER_UAH).toFixed(2)),
        };
      })
      .sort((a, b) => b.price - a.price);
  } catch {
    return [];
  }
}
