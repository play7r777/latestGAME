import { UpgraderApp } from "@/components/upgrader-app";
import { loadCatalog } from "@/lib/catalog";
import { loadCs2Cases } from "@/lib/cs2-cases";
import { loadSteamMarketSnapshot } from "@/lib/steam-market";

export default async function Page() {
  const market = await loadSteamMarketSnapshot();
  const [catalog, cases] = await Promise.all([
    loadCatalog(market),
    loadCs2Cases(market),
  ]);
  return <UpgraderApp initialCatalog={catalog} initialCases={cases} />;
}
