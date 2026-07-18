import {
  loadSteamMarketSnapshot,
  usdToPoints,
  type SteamMarketSnapshot,
} from "@/lib/steam-market";

export type Cs2CaseRarity =
  | "mil-spec"
  | "restricted"
  | "classified"
  | "covert"
  | "rare-special";

export type Cs2CaseItem = {
  id: string;
  name: string;
  image: string;
  rarity: Cs2CaseRarity;
  color: string;
};

export type Cs2Case = {
  id: string;
  name: string;
  image: string;
  firstSaleDate: string;
  casePriceUah: number;
  keyPriceUah: number;
  totalPriceUah: number;
  price: number;
  contains: Cs2CaseItem[];
  containsRare: Cs2CaseItem[];
};

type RemoteItem = {
  id: string;
  name: string;
  image: string;
  rarity?: { name?: string; color?: string };
};

type RemoteCrate = {
  id: string;
  name: string;
  type: string;
  image: string;
  first_sale_date?: string;
  contains?: RemoteItem[];
  contains_rare?: RemoteItem[];
};

const CRATES_URL =
  "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/crates.json";
const KEY_PRICE_USD = 2.49;

// Steam Community Market median/lowest prices checked on 2026-07-18 (USD).
// The player pays this container price plus the standard CS2 key price.
const CASE_MARKET_PRICES: ReadonlyArray<readonly [string, number]> = [
  ["Fever Case", 0.9],
  ["Gallery Case", 1.29],
  ["Kilowatt Case", 0.25],
  ["Revolution Case", 0.41],
  ["Recoil Case", 0.49],
  ["Dreams & Nightmares Case", 1.88],
  ["Snakebite Case", 0.74],
  ["Fracture Case", 0.77],
  ["Prisma 2 Case", 2.11],
  ["Clutch Case", 1.01],
  ["Gamma 2 Case", 4.5],
  ["Chroma 3 Case", 4.99],
  ["Spectrum 2 Case", 4.42],
  ["Danger Zone Case", 1.98],
  ["CS20 Case", 1.64],
];

function mapRarity(name = ""): Cs2CaseRarity {
  if (name === "Restricted") return "restricted";
  if (name === "Classified") return "classified";
  if (name === "Covert") return "covert";
  if (name.includes("Rare") || name.includes("Contraband"))
    return "rare-special";
  return "mil-spec";
}

function mapItem(item: RemoteItem, forceRare = false): Cs2CaseItem {
  return {
    id: item.id,
    name: item.name,
    image: item.image,
    rarity: forceRare ? "rare-special" : mapRarity(item.rarity?.name),
    color: forceRare ? "#e4ae39" : (item.rarity?.color ?? "#4b69ff"),
  };
}

export async function loadCs2Cases(
  snapshot?: SteamMarketSnapshot,
): Promise<Cs2Case[]> {
  try {
    const [response, market] = await Promise.all([
      fetch(CRATES_URL, {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }),
      snapshot ? Promise.resolve(snapshot) : loadSteamMarketSnapshot(),
    ]);
    if (!response.ok) return [];
    const crates = (await response.json()) as RemoteCrate[];
    const byName = new Map(
      crates
        .filter((crate) => crate.type === "Case")
        .map((crate) => [crate.name, crate]),
    );
    return CASE_MARKET_PRICES.flatMap(([name, fallback]) => {
      const crate = byName.get(name);
      if (!crate?.contains?.length) return [];
      const casePriceUsd = market.pricesUsd[name] || fallback;
      const casePriceUah = Number((casePriceUsd * market.usdToUah).toFixed(2));
      const keyPriceUah = Number((KEY_PRICE_USD * market.usdToUah).toFixed(2));
      const totalPriceUah = Number((casePriceUah + keyPriceUah).toFixed(2));
      return [
        {
          id: crate.id,
          name: crate.name,
          image: crate.image,
          firstSaleDate: crate.first_sale_date ?? "",
          casePriceUah,
          keyPriceUah,
          totalPriceUah,
          price: usdToPoints(casePriceUsd + KEY_PRICE_USD, market.usdToUah),
          contains: crate.contains.map((item) => mapItem(item)),
          containsRare: (crate.contains_rare ?? []).map((item) =>
            mapItem(item, true),
          ),
        },
      ];
    });
  } catch {
    return [];
  }
}
