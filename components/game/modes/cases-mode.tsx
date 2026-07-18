"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  ChevronDown,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  CS2_CASE_ODDS,
  MAX_BALANCE,
  selectCs2CaseItem,
} from "@/lib/game-logic";
import {
  money,
  secureRandomValue,
  type GameState,
  type Skin,
} from "@/lib/game-model";
import type { Cs2Case, Cs2CaseItem, Cs2CaseRarity } from "@/lib/cs2-cases";
import { playArcadeStart, playUpgradeResult } from "@/lib/game-audio";

type Props = {
  cases: Cs2Case[];
  skins: Skin[];
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  operationLock: boolean;
  setOperationLock: React.Dispatch<React.SetStateAction<boolean>>;
  sound: boolean;
};

type DropRow = Cs2CaseItem & { skin: Skin };

const rarityLabel: Record<Cs2CaseRarity, string> = {
  "mil-spec": "Mil-Spec",
  restricted: "Restricted",
  classified: "Classified",
  covert: "Covert",
  "rare-special": "Rare Special",
};

function itemKey(name: string) {
  return name.replace(/^★\s*/, "").trim().toLowerCase();
}

function CaseSkinImage({ item }: { item: Cs2CaseItem }) {
  return <img src={item.image} alt={item.name} loading="lazy" />;
}

function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <i />
      <i />
    </span>
  );
}

export function CasesMode({
  cases,
  skins,
  state,
  setState,
  operationLock,
  setOperationLock,
  sound,
}: Props) {
  const [selectedId, setSelectedId] = useState(cases[0]?.id ?? "");
  const [opening, setOpening] = useState(false);
  const [reelMoving, setReelMoving] = useState(false);
  const [reel, setReel] = useState<DropRow[]>([]);
  const [reward, setReward] = useState<DropRow | null>(null);
  const [status, setStatus] = useState(
    "Choose a case and inspect its real CS2 contents",
  );
  const timerRef = useRef<number | null>(null);
  const frameRef = useRef<number | null>(null);
  const selectedCase = cases.find((item) => item.id === selectedId) ?? cases[0];

  const skinByName = useMemo(() => {
    const result = new Map<string, Skin>();
    skins.forEach((skin) => {
      result.set(itemKey(`${skin.weapon} | ${skin.name}`), skin);
      if (skin.name === "Vanilla") result.set(itemKey(skin.weapon), skin);
    });
    return result;
  }, [skins]);

  const regularRows = useMemo(
    () =>
      (selectedCase?.contains ?? []).flatMap((item) => {
        const skin = skinByName.get(itemKey(item.name));
        return skin ? [{ ...item, skin }] : [];
      }),
    [selectedCase, skinByName],
  );

  const rareRows = useMemo(
    () =>
      (selectedCase?.containsRare ?? []).flatMap((item) => {
        const skin = skinByName.get(itemKey(item.name));
        return skin ? [{ ...item, skin }] : [];
      }),
    [selectedCase, skinByName],
  );

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current);
      setOperationLock(false);
    },
    [setOperationLock],
  );

  const chanceFor = (item: Cs2CaseItem) => {
    const count =
      item.rarity === "rare-special"
        ? Math.max(1, rareRows.length)
        : Math.max(
            1,
            regularRows.filter((row) => row.rarity === item.rarity).length,
          );
    return CS2_CASE_ODDS[item.rarity] / count;
  };

  const openCase = () => {
    if (
      !selectedCase ||
      opening ||
      operationLock ||
      selectedCase.price > state.balance
    )
      return;
    const result = selectCs2CaseItem(
      regularRows,
      rareRows,
      secureRandomValue(),
      secureRandomValue(),
    );
    if (!result) {
      setStatus("Case contents are temporarily unavailable");
      return;
    }

    const allRows = [...regularRows, ...rareRows];
    const nextReel = Array.from(
      { length: 25 },
      () => allRows[Math.floor(secureRandomValue() * allRows.length)],
    );
    nextReel[22] = result;
    setOperationLock(true);
    setOpening(true);
    setReelMoving(false);
    setReward(null);
    setReel(nextReel);
    setStatus("Unlocking container…");
    setState((current) => ({
      ...current,
      balance: current.balance - selectedCase.price,
    }));
    playArcadeStart(sound, "cases", 4600);

    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = window.requestAnimationFrame(() =>
        setReelMoving(true),
      );
    });
    timerRef.current = window.setTimeout(() => {
      const itemChance = chanceFor(result);
      setState((current) => ({
        ...current,
        balance: Math.min(MAX_BALANCE, current.balance),
        inventory: [
          ...current.inventory,
          `${result.skin.id}::${crypto.randomUUID()}`,
        ],
        history: [
          {
            id: crypto.randomUUID(),
            target: `${result.skin.weapon} ${result.skin.name}`,
            chance: itemChance,
            won: true,
            player: current.nickname ?? "Player",
            createdAt: new Date().toISOString(),
          },
          ...current.history,
        ].slice(0, 50),
      }));
      setReel([]);
      setReelMoving(false);
      setReward(result);
      setOpening(false);
      setOperationLock(false);
      setStatus(`${rarityLabel[result.rarity]} drop · ${result.name}`);
      playUpgradeResult(
        sound,
        result.rarity === "covert" || result.rarity === "rare-special",
      );
      timerRef.current = null;
    }, 4600);
  };

  if (!cases.length) {
    return (
      <div className="cases-mode">
        <div className="wordmark">
          <Mark />
          <b>CASES</b>
        </div>
        <div className="cases-offline">
          <Box />
          <h2>CS2 cases are unavailable</h2>
          <p>Reconnect to load the live CS2 container catalog.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cases-mode">
      <div className="wordmark">
        <Mark />
        <b>CS2 CASES</b>
      </div>
      <section className="cases-layout">
        <div className="cases-main">
          <header className="cases-heading">
            <div>
              <span>AUTHENTIC CONTAINERS</span>
              <h1>Choose your case</h1>
            </div>
            <p>
              <ShieldCheck /> CS2 rarity odds
            </p>
          </header>

          <div className="case-stage">
            <div className="case-stage-title">
              <div>
                <span>
                  {selectedCase.firstSaleDate
                    ? new Date(selectedCase.firstSaleDate).getFullYear()
                    : "CS2"}
                </span>
                <h2>{selectedCase.name}</h2>
              </div>
              <div className="case-cost">
                <b>
                  {money(selectedCase.price)} <Mark />
                </b>
                <small>
                  {selectedCase.casePriceUah.toFixed(2)}₴ case +{" "}
                  {selectedCase.keyPriceUah.toFixed(2)}₴ key · ×1.5
                </small>
              </div>
            </div>
            <div className={`case-reel ${opening ? "is-opening" : ""}`}>
              <i className="case-reel-pointer" />
              {reel.length ? (
                <div className={`case-reel-track ${reelMoving ? "move" : ""}`}>
                  {reel.map((item, index) => (
                    <div
                      className={`case-reel-item ${item.rarity}`}
                      key={`${item.id}-${index}`}
                    >
                      <CaseSkinImage item={item} />
                      <span>{item.name}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="case-preview">
                  <img src={selectedCase.image} alt={selectedCase.name} />
                  {reward && (
                    <div className={`case-result ${reward.rarity}`}>
                      <Sparkles />
                      <CaseSkinImage item={reward} />
                      <b>{reward.name}</b>
                      <span>{chanceFor(reward).toFixed(4)}% item chance</span>
                    </div>
                  )}
                </div>
              )}
            </div>
            <p className="case-status" aria-live="polite">
              {status}
            </p>
            <button
              className="case-open-button"
              disabled={
                opening ||
                operationLock ||
                selectedCase.price > state.balance ||
                !regularRows.length
              }
              onClick={openCase}
            >
              <KeyRound />{" "}
              {opening ? "OPENING…" : `OPEN FOR ${money(selectedCase.price)}`}
            </button>
            {selectedCase.price > state.balance && (
              <small className="case-balance-warning">
                Not enough points. Your balance: {money(state.balance)}
              </small>
            )}
          </div>

          <section className="case-contents">
            <div className="case-section-title">
              <div>
                <span>WHAT CAN DROP</span>
                <h2>{selectedCase.name} contents</h2>
              </div>
              <b>{regularRows.length} finishes</b>
            </div>
            <div className="case-items-grid">
              {regularRows.map((item) => (
                <article className={`case-item ${item.rarity}`} key={item.id}>
                  <CaseSkinImage item={item} />
                  <span>{rarityLabel[item.rarity]}</span>
                  <b>{item.name}</b>
                  <small>{chanceFor(item).toFixed(4)}%</small>
                </article>
              ))}
            </div>
            {!!rareRows.length && (
              <details className="case-rares">
                <summary>
                  <span>
                    <Sparkles /> Rare special items
                  </span>
                  <b>{rareRows.length} possible drops · 0.26% total</b>
                  <ChevronDown />
                </summary>
                <div className="case-items-grid">
                  {rareRows.map((item) => (
                    <article className="case-item rare-special" key={item.id}>
                      <CaseSkinImage item={item} />
                      <span>Rare Special</span>
                      <b>{item.name}</b>
                      <small>{chanceFor(item).toFixed(5)}%</small>
                    </article>
                  ))}
                </div>
              </details>
            )}
          </section>
        </div>

        <aside className="cases-sidebar">
          <div className="case-odds-card">
            <span>OFFICIAL RARITY ODDS</span>
            {(Object.entries(CS2_CASE_ODDS) as [Cs2CaseRarity, number][]).map(
              ([rarity, odds]) => (
                <div key={rarity} className={rarity}>
                  <i />
                  <b>{rarityLabel[rarity]}</b>
                  <strong>{odds.toFixed(2)}%</strong>
                </div>
              ),
            )}
          </div>
          <div className="case-library-heading">
            <span>CASE LIBRARY</span>
            <b>{cases.length} cases</b>
          </div>
          <div className="case-library">
            {cases.map((item) => (
              <button
                key={item.id}
                className={item.id === selectedCase.id ? "active" : ""}
                disabled={opening}
                onClick={() => {
                  setSelectedId(item.id);
                  setReward(null);
                  setReel([]);
                  setReelMoving(false);
                  setStatus("Real CS2 contents and rarity odds loaded");
                }}
              >
                <img src={item.image} alt="" />
                <div>
                  <b>{item.name}</b>
                  <span>{money(item.price)} points</span>
                  <small>
                    {item.totalPriceUah.toFixed(2)}₴ CS2 · key included
                  </small>
                </div>
              </button>
            ))}
          </div>
        </aside>
      </section>
    </div>
  );
}
