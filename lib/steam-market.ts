export const POINTS_PER_UAH = 1.5;
export const FALLBACK_STEAM_USD_TO_UAH = 44.72;

const STEAM_PRICES_URL = "https://prices.csgotrader.app/latest/steam.json";
const EXCHANGE_REFERENCE = "AK-47 | Redline (Field-Tested)";

type RemotePrice = {
  last_24h?: number | null;
  last_7d?: number | null;
  last_30d?: number | null;
  last_90d?: number | null;
};

export type SteamMarketSnapshot = {
  usdToUah: number;
  pricesUsd: Readonly<Record<string, number>>;
};

function firstPrice(row?: RemotePrice) {
  if (!row) return 0;
  return (
    [row.last_24h, row.last_7d, row.last_30d, row.last_90d].find(
      (value): value is number =>
        typeof value === "number" && Number.isFinite(value) && value > 0,
    ) ?? 0
  );
}

function parseLocalizedPrice(value: string) {
  const compact = value.replace(/\s/g, "").replace(/[^\d.,]/g, "");
  if (!compact) return 0;
  const lastComma = compact.lastIndexOf(",");
  const lastDot = compact.lastIndexOf(".");
  const decimalAt = Math.max(lastComma, lastDot);
  const decimals = decimalAt >= 0 ? compact.length - decimalAt - 1 : 0;
  const normalized =
    decimals > 0 && decimals <= 2
      ? `${compact.slice(0, decimalAt).replace(/[.,]/g, "")}.${compact.slice(decimalAt + 1)}`
      : compact.replace(/[.,]/g, "");
  return Number.parseFloat(normalized) || 0;
}

async function priceOverview(currency: 1 | 18) {
  try {
    const url = new URL("https://steamcommunity.com/market/priceoverview/");
    url.searchParams.set("appid", "730");
    url.searchParams.set("currency", String(currency));
    url.searchParams.set("market_hash_name", EXCHANGE_REFERENCE);
    const response = await fetch(url, {
      cache: "no-store",
      headers: { "user-agent": "Mozilla/5.0 CS2 local simulator" },
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) return 0;
    const data = (await response.json()) as {
      success?: boolean;
      lowest_price?: string;
      median_price?: string;
    };
    return data.success
      ? parseLocalizedPrice(data.lowest_price || data.median_price || "")
      : 0;
  } catch {
    return 0;
  }
}

async function loadSteamExchangeRate() {
  const [usd, uah] = await Promise.all([priceOverview(1), priceOverview(18)]);
  const rate = uah > 0 && usd > 0 ? uah / usd : 0;
  return rate >= 30 && rate <= 70 ? rate : FALLBACK_STEAM_USD_TO_UAH;
}

export async function loadSteamMarketSnapshot(): Promise<SteamMarketSnapshot> {
  const [usdToUah, prices] = await Promise.all([
    loadSteamExchangeRate(),
    fetch(STEAM_PRICES_URL, {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    })
      .then(async (response) =>
        response.ok
          ? ((await response.json()) as Record<string, RemotePrice>)
          : {},
      )
      .catch(() => ({}) as Record<string, RemotePrice>),
  ]);
  return {
    usdToUah,
    pricesUsd: Object.fromEntries(
      Object.entries(prices).flatMap(([name, row]) => {
        const price = firstPrice(row);
        return price ? [[name, price]] : [];
      }),
    ),
  };
}

export function usdToPoints(usd: number, usdToUah = FALLBACK_STEAM_USD_TO_UAH) {
  return Number((Math.max(0, usd) * usdToUah * POINTS_PER_UAH).toFixed(2));
}

export function uahToPoints(uah: number) {
  return Number((Math.max(0, uah) * POINTS_PER_UAH).toFixed(2));
}
