"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Coins,
  Headphones,
  Menu,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import {
  calculateChance,
  crashMultiplier,
  crashPoint,
  ECONOMY_SCALE,
  filterCatalog,
  isWinningRoll,
  MAX_BALANCE,
  minesMultiplier,
  normalizeGameState,
  roulettePayout,
  smartPrice,
  towerMultiplier,
  uniqueRandomCells,
  validateUpgradeStake,
} from "@/lib/game-logic";
import {
  playArcadeStart,
  playArcadeStep,
  playUpgradeClick,
  playUpgradeResult,
  startSpinSound,
  stopSpinSound,
} from "@/lib/game-audio";
import {
  CLICK_REWARD,
  claimCoinSlot,
  COIN_SLOT_VALUE,
  getCoinFarmStatus,
  MAX_COIN_SLOTS,
} from "@/lib/coin-farm";
import {
  initialGameState as initial,
  money,
  secureRandomValue,
  type CatalogState,
  type GameMode,
  type GameState,
  type History,
  type Skin,
} from "@/lib/game-model";
import { PlinkoMode } from "@/components/game/modes/plinko-mode";
import { CasesMode } from "@/components/game/modes/cases-mode";
import type { Cs2Case } from "@/lib/cs2-cases";
import { POINTS_PER_UAH } from "@/lib/steam-market";
import {
  createDefaultQuickSelection,
  DEFAULT_QUICK_SELECTION,
  normalizeQuickSelection,
  type QuickSelectionSettings,
} from "@/lib/quick-selection";

const cdn =
  "https://steamcdn-a.akamaihd.net/apps/730/icons/econ/default_generated/";
const QUICK_SETTINGS_STORAGE_KEY = "upgrader-quick-selection-v1";
const CLICKER_FRAME_SOURCE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <style>
      * { box-sizing: border-box; }
      html, body { width: 100%; height: 100%; margin: 0; overflow: hidden; background: transparent; }
      button {
        width: 100%; height: 100%; display: grid; place-items: center; margin: 0; border: 0;
        background-color: transparent;
        background-image: radial-gradient(circle, #343641 0 3px, transparent 3.5px);
        background-position: center; background-size: 28px 31px; color: #ffcc00;
        cursor: pointer; touch-action: manipulation; user-select: none; -webkit-tap-highlight-color: transparent;
      }
      button:hover { background-color: rgb(255 255 255 / 1.5%); }
      span {
        width: 112px; height: 112px; display: grid; place-items: center; border: 2px solid #4a4d59;
        border-radius: 50%; background: #17181d; font: 950 18px Arial, sans-serif;
        letter-spacing: .08em; box-shadow: 0 12px 36px rgb(0 0 0 / 42%); pointer-events: none;
      }
    </style>
  </head>
  <body>
    <button id="clicker" type="button" aria-label="Click to earn points"><span>CLICK</span></button>
    <script>
      (() => {
        let clicks = 0;
        const send = () => {
          if (!clicks) return;
          parent.postMessage({ type: "upgrader-clicker-batch", clicks }, "*");
          clicks = 0;
        };
        document.getElementById("clicker").addEventListener("click", () => { clicks += 1; });
        setInterval(send, 250);
        addEventListener("pagehide", send);
      })();
    </script>
  </body>
</html>`;
const skins: Skin[] = [
  {
    id: "p250",
    weapon: "P250",
    name: "Sand Dune",
    price: 125.75 * ECONOMY_SCALE,
    image:
      "https://community.akamai.steamstatic.com/economy/image/i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLhzMOwwjFU0OGvZqBSLPmUBnPelesn5-RrSXDlwRhx5TjSwtmocCifPwQpDpshReBfsxPrk4DhNu3jshue1dy8VcXxuA/360fx360f",
    rarity: "common",
  },
  {
    id: "p90",
    weapon: "P90",
    name: "Sand Spray",
    price: 289.51 * ECONOMY_SCALE,
    image: `${cdn}weapon_p90_sp_spray_sand_light_large.18ac7e644639b8756fa3984055a493c5d7fc8249.png`,
    rarity: "rare",
  },
  {
    id: "sg",
    weapon: "SG 553",
    name: "Army Sheen",
    price: 475.39 * ECONOMY_SCALE,
    image:
      "https://community.fastly.steamstatic.com/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpopb3wflFf0v73cC9P9eOlnImFksj4OrzZgiVVsZR0jLjFo96giQ3t_UJrazr2INSWIQJvZ17Z_Ve8kuq-hpbo6Jmf1zI97f6CtMPI/360fx360f",
    rarity: "common",
  },
  {
    id: "famas",
    weapon: "FAMAS",
    name: "Colony",
    price: 720.68 * ECONOMY_SCALE,
    image: "https://cdn.cs2.ad/cs2-skins/9b3b005674618aaf947fadc3873edcb4.png",
    rarity: "rare",
  },
  {
    id: "cz",
    weapon: "CZ75-Auto",
    name: "Imprint",
    price: 980.5 * ECONOMY_SCALE,
    image: `${cdn}weapon_cz75a_gs_cz75_tread_light_large.8c276db730bb33477aaa52f7a23825f295e14364.png`,
    rarity: "rare",
  },
  {
    id: "usp",
    weapon: "USP-S",
    name: "Forest Leaves",
    price: 1450.23 * ECONOMY_SCALE,
    image: `${cdn}weapon_usp_silencer_sp_leaves_light_large.a71c8dc482fea4aaa1c6b5c115e370a7e134ddfd.png`,
    rarity: "epic",
  },
  {
    id: "five",
    weapon: "Five-SeveN",
    name: "Coolant",
    price: 2280.26 * ECONOMY_SCALE,
    image:
      "https://steamcommunity-a.akamaihd.net/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KU0Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgposLOzLhRlxfbGTjVb09ijl5SYqPDmNr7fqWNU6dNoxOyTrY6s2layqkJoa2D1cYCUJAQ3YA3Sr1Ptwum8g5Dtvs-bnSQys3I8pSGKQLG11w0/360fx360f",
    rarity: "rare",
  },
  {
    id: "nova",
    weapon: "Nova",
    name: "Forest Leaves",
    price: 3975.83 * ECONOMY_SCALE,
    image:
      "https://cache.steamanalyst.com/4b4fb67b6d552c1b2639793654374c048f2830ed.webp",
    rarity: "epic",
  },
  {
    id: "lead",
    weapon: "USP-S",
    name: "Lead Conduit",
    price: 5890.51 * ECONOMY_SCALE,
    image: `${cdn}weapon_usp_silencer_sp_leaves_light_large.a71c8dc482fea4aaa1c6b5c115e370a7e134ddfd.png`,
    rarity: "epic",
  },
  {
    id: "biz",
    weapon: "PP-Bizon",
    name: "Candy Apple",
    price: 8250.35 * ECONOMY_SCALE,
    image: `${cdn}weapon_bizon_so_red_light_large.0ee9cada135b87096b447521a05c0a2d437bf9ff.png`,
    rarity: "rare",
  },
  {
    id: "glock",
    weapon: "Glock-18",
    name: "Off World",
    price: 12950.93 * ECONOMY_SCALE,
    image:
      "https://imageproxy.csmarketcap.com/insecure/rs:fit:500:500:0/g:nowe/f:webp/plain/https://images.csmarketcap.com/i/730-glock-18-off-world-factory-new.webp",
    rarity: "epic",
  },
  {
    id: "dual",
    weapon: "Dual Berettas",
    name: "Colony",
    price: 18750.5 * ECONOMY_SCALE,
    image: `${cdn}weapon_elite_so_space_marine_light_large.101c6b29315d37db050a4c7817a4c11517baa167.png`,
    rarity: "common",
  },
  {
    id: "vulcan",
    weapon: "AK-47",
    name: "Vulcan",
    price: 48500.25 * ECONOMY_SCALE,
    image: `${cdn}weapon_ak47_cu_ak47_rubber_light_large.5836c38d3037a5a1f90ffdc8c9d0b94367ca8efd.png`,
    rarity: "legendary",
  },
  {
    id: "st-vulcan",
    weapon: "StatTrak™ AK-47",
    name: "Vulcan",
    price: 112500.75 * ECONOMY_SCALE,
    image: `${cdn}weapon_ak47_cu_ak47_rubber_light_large.5836c38d3037a5a1f90ffdc8c9d0b94367ca8efd.png`,
    rarity: "legendary",
  },
  {
    id: "st-printstream",
    weapon: "StatTrak™ USP-S",
    name: "Printstream",
    price: 198750.25 * ECONOMY_SCALE,
    image: `${cdn}weapon_usp_silencer_cu_usp_printstream_light_large.9e40ae25d853d6a24bcf0d1b0fd2292b29a33266.png`,
    rarity: "legendary",
  },
  {
    id: "st-asiimov",
    weapon: "StatTrak™ AWP",
    name: "Asiimov",
    price: 325000.5 * ECONOMY_SCALE,
    image: `${cdn}weapon_awp_cu_awp_asimov_light_large.32d9045f8a2bcd13ca18390cc9fd82026e7195ab.png`,
    rarity: "legendary",
  },
  {
    id: "fade",
    weapon: "AWP",
    name: "Fade",
    price: 575000.5 * ECONOMY_SCALE,
    image: "/weapons/awp-fade.png",
    rarity: "legendary",
  },
  {
    id: "st-fire-serpent",
    weapon: "StatTrak™ AK-47",
    name: "Fire Serpent",
    price: 890000.25 * ECONOMY_SCALE,
    image: `${cdn}weapon_ak47_cu_fireserpent_light_large.761384b7451f4f37f9e74bca09527e2c5a152d0c.png`,
    rarity: "legendary",
  },
  {
    id: "st-howl",
    weapon: "StatTrak™ M4A4",
    name: "Howl",
    price: 1250000.75 * ECONOMY_SCALE,
    image: `${cdn}weapon_m4a1_cu_m4a1_howling_light_large.c64a23b2d79626b31746819de93f3ef4eeb295d5.png`,
    rarity: "legendary",
  },
  {
    id: "st-dlore",
    weapon: "StatTrak™ AWP",
    name: "Dragon Lore",
    price: 1875000.5 * ECONOMY_SCALE,
    image: `${cdn}weapon_awp_cu_medieval_dragon_awp_light_large.58d8a7e8238b60f7f6d3c4c8ca3a0e8ed26e8f35.png`,
    rarity: "legendary",
  },
  {
    id: "knife",
    weapon: "Butterfly Knife",
    name: "Ruby",
    price: 2450000.15 * ECONOMY_SCALE,
    image:
      "https://steamcommunity-a.akamaihd.net/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KW1Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpotLu8JAllx8zPYgJS7ciknYO0m_7zO6-fxT0E7cN_273FrI2l3wXk_EA9YWn6I4bEIQI3Yw7SqAK3xLrr0JO-6pjNwSZ9-n51BYWnYWE/360fx360f",
    rarity: "legendary",
  },
  {
    id: "st-knife",
    weapon: "StatTrak™ Butterfly Knife",
    name: "Ruby",
    price: 3850000.5 * ECONOMY_SCALE,
    image:
      "https://steamcommunity-a.akamaihd.net/economy/image/-9a81dlWLwJ2UUGcVs_nsVtzdOEdtWwKGZZLQHTxDZ7I56KW1Zwwo4NUX4oFJZEHLbXH5ApeO4YmlhxYQknCRvCo04DEVlxkKgpotLu8JAllx8zPYgJS7ciknYO0m_7zO6-fxT0E7cN_273FrI2l3wXk_EA9YWn6I4bEIQI3Yw7SqAK3xLrr0JO-6pjNwSZ9-n51BYWnYWE/360fx360f",
    rarity: "legendary",
  },
  {
    id: "souvenir-dlore",
    weapon: "Souvenir AWP",
    name: "Dragon Lore",
    price: 5250000.25 * ECONOMY_SCALE,
    image: `${cdn}weapon_awp_cu_medieval_dragon_awp_light_large.58d8a7e8238b60f7f6d3c4c8ca3a0e8ed26e8f35.png`,
    rarity: "legendary",
  },
  {
    id: "st-gungnir",
    weapon: "StatTrak™ AWP",
    name: "Gungnir",
    price: 6750000.75 * ECONOMY_SCALE,
    image: `${cdn}weapon_awp_gs_awp_gungnir_light_large.f5f6e4c4c4bfae0fa375c26955d7c23e5d65da09.png`,
    rarity: "legendary",
  },
  {
    id: "gem-knife",
    weapon: "StatTrak™ Karambit",
    name: "Blue Gem 387",
    price: 8250000.5 * ECONOMY_SCALE,
    image: `${cdn}weapon_knife_karambit_am_case_hardened_light_large.472a5e0f82385f815e28574cf2986cbea84a63c4.png`,
    rarity: "legendary",
  },
  {
    id: "ultimate",
    weapon: "Souvenir AWP",
    name: "Dragon Lore Titan",
    price: 9999999.99 * ECONOMY_SCALE,
    image: `${cdn}weapon_awp_cu_medieval_dragon_awp_light_large.58d8a7e8238b60f7f6d3c4c8ca3a0e8ed26e8f35.png`,
    rarity: "legendary",
  },
];

const instanceId = (skinId: string) => `${skinId}::${crypto.randomUUID()}`;
const skinIdFromInstance = (id: string) => id.split("::")[0];
const copy = {
  en: {
    online: "Online · local",
    total: "Total upgrades",
    topup: "Top up",
    likes: "Community bonus",
    gifts: "Daily gift",
    likeText:
      "Thanks for supporting UPGRADER. Your virtual community bonus is ready.",
    claim: "CLAIM 250 POINTS",
    claimed: "CLAIMED",
    giftText: "Open your daily virtual reward.",
    open: "OPEN GIFT",
    skins: "MY SKINS",
    market: "MARKET",
    shop: "SHOP",
    empty: "Your inventory is empty",
    emptySub: "Buy a skin in Market or win an upgrade.",
    selectSource: "Select skins or balance to use.",
    selectTarget: "Select a skin for upgrade",
    upgrade: "Upgrade",
    balance: "Balance amount:",
    settings: "LANGUAGE",
  },
  ua: {
    online: "Онла��н · локально",
    total: "Усього апгрейдів",
    topup: "Поповнити",
    likes: "Бонус спільноти",
    gifts: "Щоденний подарунок",
    likeText: "Дякуємо за підтримку UPGRADER. Ваш віртуальний бонус готовий.",
    claim: "ОТРИМАТИ 250 МОНЕТ",
    claimed: "ОТРИМАНО",
    giftText: "Відкрийте щоденну віртуальну нагороду.",
    open: "ВІДКРИТИ ПОДАРУНОК",
    skins: "МОЇ СКІНИ",
    market: "М��РКЕТ",
    shop: "МАГАЗИН",
    empty: "Ваш інвентар порожній",
    emptySub: "Купіть скін у Маркеті або виграйте апгрейд.",
    selectSource: "Оберіть скіни або баланс.",
    selectTarget: "Оберіть скін для апгрейду",
    upgrade: "Апгрейд",
    balance: "Сума балансу:",
    settings: "МОВА",
  },
} as const;
function Mark({
  small = false,
  down = false,
}: {
  small?: boolean;
  down?: boolean;
}) {
  const arrowStyle = down
    ? {
        clipPath:
          "polygon(50% 100%, 100% 30%, 100% 0, 50% 65%, 0 0, 0 30%)",
      }
    : undefined;
  return (
    <span className={small ? "mark mark-small" : "mark"} aria-hidden="true">
      <i style={arrowStyle} />
      <i style={arrowStyle} />
    </span>
  );
}

function SkinImage({
  src,
  alt,
  className = "",
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={`skin-image-shell ${loaded ? "is-loaded" : ""} ${failed ? "is-failed" : ""} ${className}`}
    >
      <span className="skin-image-placeholder">
        <Mark small />
      </span>
      {!failed && (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      )}{" "}
      {failed && <span className="skin-image-error">IMAGE UNAVAILABLE</span>}
    </span>
  );
}

function CrashGraph({
  multiplier,
  playing,
}: {
  multiplier: number;
  playing: boolean;
}) {
  const progress = Math.min(
    1,
    Math.max(0.025, Math.log(Math.max(1, multiplier)) / Math.log(12)),
  );
  const curveY = (value: number) =>
    260 - ((Math.exp(value * 2.7) - 1) / (Math.exp(2.7) - 1)) * 220;
  const steps = Math.max(2, Math.ceil(progress * 60));
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const xProgress = progress * (index / steps);
    return `${xProgress * 760},${curveY(xProgress)}`;
  }).join(" ");
  const markerX = progress * 760;
  const markerY = curveY(progress);
  return (
    <div className={`crash-graph ${playing ? "is-flying" : ""}`}>
      <svg viewBox="0 0 780 290" preserveAspectRatio="none" aria-hidden="true">
        <g className="crash-grid">
          {[40, 100, 160, 220, 280].map((y) => (
            <line key={y} x1="0" y1={y} x2="780" y2={y} />
          ))}
          {[0, 195, 390, 585, 780].map((x) => (
            <line key={x} x1={x} y1="0" x2={x} y2="290" />
          ))}
        </g>
        <polyline className="crash-curve" points={points} />
        <circle className="crash-marker" cx={markerX} cy={markerY} r="7" />
      </svg>
      <div className="crash-value">
        <b>{multiplier.toFixed(2)}X</b>
        <span>{playing ? "FLYING" : "READY"}</span>
      </div>
    </div>
  );
}

function Header({
  state,
  sound,
  mode,
  onMode,
  onSound,
  onTopup,
  onProfile,
  onLanguage,
}: {
  state: GameState;
  sound: boolean;
  mode: GameMode;
  onMode: (mode: GameMode) => void;
  onSound: () => void;
  onTopup: () => void;
  onProfile: () => void;
  onLanguage: (language: "en" | "ua") => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wonChances = state.history
    .filter((item) => item.won)
    .map((item) => item.chance);
  const best = wonChances.length ? Math.min(...wonChances) : 0;
  const t = copy[state.language];
  return (
    <header className="topbar">
      <div className="language-flags" aria-label={t.settings}>
        <button
          className={state.language === "en" ? "active" : ""}
          onClick={() => onLanguage("en")}
          aria-label="English"
        >
          EN
        </button>
        <button
          className={state.language === "ua" ? "active" : ""}
          onClick={() => onLanguage("ua")}
          aria-label="Українська"
        >
          UA
        </button>
      </div>
      <div className="brand">
        <div className="mode-menu">
          <button
            className="mode-menu-trigger"
            aria-label="Open game modes"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Menu aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="mode-menu-list" role="menu">
              {(
                [
                  "upgrader",
                  "crash",
                  "mines",
                  "cases",
                  "roulette",
                  "tower",
                  "plinko",
                ] as GameMode[]
              ).map((item, index) => (
                <button
                  key={item}
                  className={mode === item ? "active" : ""}
                  role="menuitem"
                  onClick={() => {
                    onMode(item);
                    setMenuOpen(false);
                  }}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <b>
                    {item === "roulette"
                      ? "Roulette"
                      : item[0].toUpperCase() + item.slice(1)}
                  </b>
                </button>
              ))}
            </div>
          )}
        </div>
        <img
          className="brand-logo"
          src="/upgrader-brand.svg"
          alt=""
          aria-hidden="true"
        />
        <b>{mode.toUpperCase()}</b>
        <Headphones aria-hidden="true" />
      </div>
      <div className="top-stat">
        <span>{t.online}</span>
        <b>1</b>
      </div>
      <div className="top-stat">
        <span>{t.total}</span>
        <b>{state.upgrades.toLocaleString("ru-RU")}</b>
      </div>
      <div className="player-stat">
        <strong>{state.nickname ?? "Player"}</strong>
        <span>Best drop chance: {best.toFixed(2)}%</span>
      </div>
      <div className="header-spacer" />
      <button className="circle-action" aria-label="Sound" onClick={onSound}>
        {sound ? <Volume2 /> : <VolumeX />}
      </button>
      <button className="balance">
        <b>{money(state.balance)}</b>
        <Mark small />
      </button>
      <button className="topup" onClick={onTopup}>
        <Wallet />
        {t.topup}
      </button>
      <button
        className="avatar"
        onClick={onProfile}
        aria-label="Open player profile"
      >
        {state.avatar ? (
          <img src={state.avatar} alt="Your avatar" />
        ) : (
          <CircleUserRound />
        )}
      </button>
    </header>
  );
}

function LiveFeed({
  history,
  allSkins,
  nickname,
}: {
  history: History[];
  allSkins: Skin[];
  nickname: string;
}) {
  const [sevenDaysAgo] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recent = history
    .filter(
      (item) =>
        item.won &&
        (!item.createdAt || Date.parse(item.createdAt) >= sevenDaysAgo),
    )
    .map((item) => ({
      item,
      skin: allSkins.find((s) => `${s.weapon} ${s.name}` === item.target),
    }))
    .filter((row) => row.skin);
  const topDrop = recent.reduce<(typeof recent)[number] | null>(
    (best, row) => (!best || row.skin!.price > best.skin!.price ? row : best),
    null,
  );
  const wins = topDrop
    ? [
        topDrop,
        ...recent
          .filter((row) => row.item.id !== topDrop.item.id)
          .sort(
            (a, b) =>
              Date.parse(b.item.createdAt ?? "") -
              Date.parse(a.item.createdAt ?? ""),
          ),
      ]
    : [];
  return (
    <aside className="feed" aria-label="Latest drops">
      <div className="feed-heading">
        <b>DROPS</b>
        <span>{wins.length} won</span>
      </div>
      {wins.length === 0 ? (
        <div className="feed-empty">
          <Mark />
          <strong>No drops yet</strong>
          <p>Won skins will appear here.</p>
        </div>
      ) : (
        wins.map(({ item, skin }, i) => (
          <article
            key={item.id}
            className={i === 0 ? "feed-card jackpot" : "feed-card"}
          >
            <div className="drop-info">
              <small className="drop-player">{item.player ?? nickname}</small>
              <span className="chance-mini">
                <Mark small />
                <b>{item.chance.toFixed(2)} %</b>
              </span>
              <span className="drop-price">
                <b>{money(skin!.price)}</b>
              </span>
              <strong>{skin!.weapon}</strong>
              <p>{skin!.name}</p>
              {i === 0 && <em>★ BEST DROP (7d)</em>}
            </div>
            <SkinImage
              className="drop-skin-image"
              src={skin!.image}
              alt={`${skin!.weapon} ${skin!.name}`}
              priority={i < 3}
            />
          </article>
        ))
      )}
    </aside>
  );
}

function SkinCard({
  skin,
  selected,
  onClick,
}: {
  skin: Skin;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`skin-card ${skin.rarity} ${selected ? "selected" : ""}`}
      onClick={onClick}
    >
      <span className="skin-price">
        {money(skin.price)}
        <Mark small />
      </span>
      <SkinImage src={skin.image} alt={`${skin.weapon} ${skin.name}`} />
      <span>{skin.weapon}</span>
      <strong>{skin.name}</strong>
      <b>
        {money(skin.price)} <Mark small />
      </b>
    </button>
  );
}

function CatalogTools({
  from,
  to,
  onFrom,
  onTo,
  ascending,
  onSort,
  budgetTier,
  onBudgetTier,
}: {
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  ascending: boolean;
  onSort: () => void;
  budgetTier?: 1 | 2 | 4 | 8 | null;
  onBudgetTier?: (tier: 1 | 2 | 4 | 8) => void;
}) {
  return (
    <div className="catalog-tools">
      <label>
        <Mark small />
        <input
          inputMode="decimal"
          placeholder="from"
          value={from}
          onChange={(event) => onFrom(event.target.value)}
        />
      </label>
      <label>
        <Mark small />
        <input
          inputMode="decimal"
          placeholder="to"
          value={to}
          onChange={(event) => onTo(event.target.value)}
        />
      </label>
      <button
        onClick={onSort}
        aria-label={ascending ? "Sort expensive first" : "Sort cheap first"}
        title={ascending ? "Cheap → expensive" : "Expensive → cheap"}
      >
        <ArrowUpDown />
        <span>{ascending ? "Cheap → expensive" : "Expensive → cheap"}</span>
      </button>
      {onBudgetTier && (
        <div className="market-budget-sort" aria-label="Sort market by balance">
          {(
            [
              [1, "MAX"],
              [2, "1/2"],
              [4, "1/4"],
              [8, "1/8"],
            ] as const
          ).map(([tier, label]) => (
            <button
              key={tier}
              className={budgetTier === tier ? "active" : ""}
              onClick={() => onBudgetTier(tier)}
              title={`Show skins you can buy exactly ${tier} time${tier === 1 ? "" : "s"} with your full balance`}
              aria-pressed={budgetTier === tier}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MarketCard({
  skin,
  quantity,
  onChange,
}: {
  skin: Skin;
  quantity: number;
  onChange: (value: number) => void;
}) {
  const add = () => onChange(quantity + 1);
  return (
    <article
      className={`skin-card market-card ${skin.rarity}`}
      role="button"
      tabIndex={0}
      aria-label={`Add ${skin.weapon} ${skin.name} to cart`}
      onClick={add}
      onKeyDown={(event) => {
        if (
          (event.key === "Enter" || event.key === " ") &&
          !event.nativeEvent.isComposing &&
          event.keyCode !== 229
        ) {
          event.preventDefault();
          add();
        }
      }}
    >
      <span className="skin-price">
        {money(skin.price)}
        <Mark small />
      </span>
      <SkinImage src={skin.image} alt={`${skin.weapon} ${skin.name}`} />
      <span>{skin.weapon}</span>
      <strong>{skin.name}</strong>
      <div className="quantity-control">
        <button
          onClick={(event) => {
            event.stopPropagation();
            onChange(Math.max(0, quantity - 1));
          }}
          aria-label="Remove one"
        >
          <Minus />
        </button>
        <b>{quantity}</b>
        <button
          onClick={(event) => {
            event.stopPropagation();
            add();
          }}
          aria-label="Add one"
        >
          <Plus />
        </button>
      </div>
    </article>
  );
}

function EmptySlot({
  title,
  sub,
  markDown = false,
}: {
  title: string;
  sub: string;
  markDown?: boolean;
}) {
  return (
    <section className="weapon-slot">
      <h3>{title}</h3>
      <p>{sub}</p>
      <div className="ghost-gun">
        <Mark down={markDown} />
      </div>
    </section>
  );
}

function Modal({
  children,
  title,
  onClose,
  wide = false,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
  wide?: boolean;
}) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, [onClose]);
  return (
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className={`modal ${wide ? "modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-title">
          <h2>{title}</h2>
          <button onClick={onClose} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function QuickSettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: QuickSelectionSettings;
  onChange: (settings: QuickSelectionSettings) => void;
  onClose: () => void;
}) {
  const asDrafts = (values: readonly number[]) =>
    values.map(String) as [string, string, string];
  const [multiplierDrafts, setMultiplierDrafts] = useState(() =>
    asDrafts(settings.multipliers),
  );
  const [percentageDrafts, setPercentageDrafts] = useState(() =>
    asDrafts(settings.percentages),
  );

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const editValue = (
    group: keyof QuickSelectionSettings,
    index: number,
    raw: string,
  ) => {
    const setDrafts =
      group === "multipliers" ? setMultiplierDrafts : setPercentageDrafts;
    setDrafts((current) =>
      current.map((value, itemIndex) =>
        itemIndex === index ? raw : value,
      ) as [string, string, string],
    );

    const numeric = Number(raw.replace(",", "."));
    if (!raw.trim() || !Number.isFinite(numeric)) return;
    const values = [...settings[group]] as [number, number, number];
    values[index] = numeric;
    onChange(normalizeQuickSelection({ ...settings, [group]: values }));
  };

  const finishEditing = (
    group: keyof QuickSelectionSettings,
    index: number,
  ) => {
    const value = String(settings[group][index]);
    const setDrafts =
      group === "multipliers" ? setMultiplierDrafts : setPercentageDrafts;
    setDrafts((current) =>
      current.map((draft, itemIndex) =>
        itemIndex === index ? value : draft,
      ) as [string, string, string],
    );
  };

  const restoreGroup = (group: keyof QuickSelectionSettings) => {
    const values = [...DEFAULT_QUICK_SELECTION[group]] as [
      number,
      number,
      number,
    ];
    onChange({ ...settings, [group]: values });
    if (group === "multipliers") setMultiplierDrafts(asDrafts(values));
    else setPercentageDrafts(asDrafts(values));
  };

  const restoreAll = () => {
    const defaults = createDefaultQuickSelection();
    onChange(defaults);
    setMultiplierDrafts(asDrafts(defaults.multipliers));
    setPercentageDrafts(asDrafts(defaults.percentages));
  };

  const group = (
    kind: keyof QuickSelectionSettings,
    description: string,
    drafts: [string, string, string],
  ) => (
    <section className="quick-settings-group">
      <p>{description}</p>
      <div className="quick-settings-fields">
        {drafts.map((draft, index) => (
          <label key={`${kind}-${index}`} className="quick-settings-field">
            {kind === "multipliers" && <span>x</span>}
            <input
              type="number"
              inputMode="decimal"
              min={kind === "multipliers" ? 1.01 : 0.01}
              max={kind === "multipliers" ? 1000 : 99.99}
              step="0.01"
              value={draft}
              aria-label={`${kind === "multipliers" ? "Multiplier" : "Percentage"} button ${index + 1}`}
              onChange={(event) => editValue(kind, index, event.target.value)}
              onBlur={() => finishEditing(kind, index)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
            {kind === "percentages" && <span>%</span>}
          </label>
        ))}
        <button
          type="button"
          className="quick-settings-reset"
          onClick={() => restoreGroup(kind)}
          aria-label={`Restore default ${kind}`}
          title={`Restore default ${kind}`}
        >
          <RotateCcw aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  return (
    <div
      className="quick-settings-overlay"
      role="presentation"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <section
        className="quick-settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Quick selection settings"
      >
        <header>
          <h2>
            <Settings aria-hidden="true" /> Settings
          </h2>
          <button type="button" onClick={onClose} aria-label="Close settings">
            <X aria-hidden="true" />
          </button>
        </header>
        <div className="quick-settings-heading">
          <h3>Quick Selection</h3>
          <button type="button" onClick={restoreAll}>
            Default
          </button>
        </div>
        <div className="quick-settings-groups">
          {group(
            "multipliers",
            "Configure the buttons for quick selection by multiplier",
            multiplierDrafts,
          )}
          {group(
            "percentages",
            "Configure the buttons for quick selection by percentage",
            percentageDrafts,
          )}
        </div>
      </section>
    </div>
  );
}

function NicknameModal({ onSave }: { onSave: (nickname: string) => void }) {
  const [nickname, setNickname] = useState("");
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = nickname.trim().replace(/\s+/g, " ").slice(0, 20);
    if (clean.length >= 2) onSave(clean);
  };
  return (
    <div className="overlay">
      <section
        className="modal nickname-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nickname-title"
      >
        <div className="modal-title">
          <h2 id="nickname-title">CHOOSE YOUR NICKNAME</h2>
        </div>
        <form onSubmit={submit}>
          <p>
            This name is shown above your drops. You can change it later in your
            profile.
          </p>
          <input
            autoFocus
            minLength={2}
            maxLength={20}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="Your nickname"
          />
          <button
            className="yellow-button"
            disabled={nickname.trim().length < 2}
          >
            CONTINUE
          </button>
        </form>
      </section>
    </div>
  );
}

function TopupModal({
  state,
  setState,
  operationLock,
  setOperationLock,
  onClose,
}: {
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  operationLock: boolean;
  setOperationLock: React.Dispatch<React.SetStateAction<boolean>>;
  onClose: () => void;
}) {
  const clickFieldRef = useRef<HTMLIFrameElement>(null);
  const pendingCoins = useRef(0);
  const clickReward = useRef(CLICK_REWARD * state.multiplier);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    clickReward.current = CLICK_REWARD * state.multiplier;
  }, [state.multiplier]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const flushClicks = () => {
      const gain = pendingCoins.current;
      pendingCoins.current = 0;
      if (gain)
        setState((s) => ({
          ...s,
          balance: Math.min(MAX_BALANCE, s.balance + gain),
        }));
    };
    const receiveBatch = (event: MessageEvent) => {
      if (event.source !== clickFieldRef.current?.contentWindow) return;
      if (event.data?.type !== "upgrader-clicker-batch") return;
      const clicks = Number(event.data.clicks);
      if (!Number.isSafeInteger(clicks) || clicks < 1) return;
      pendingCoins.current += clicks * clickReward.current;
      flushClicks();
    };

    window.addEventListener("message", receiveBatch);
    return () => {
      window.removeEventListener("message", receiveBatch);
      flushClicks();
    };
  }, [setState]);
  const [purchaseX3Lock, setPurchaseX3Lock] = useState(false);
  const buyX3 = () => {
    if (purchaseX3Lock || state.multiplier === 3 || state.credits < 39) return;
    setPurchaseX3Lock(true);
    setState((s) => ({ ...s, credits: s.credits - 39, multiplier: 3 }));
    window.setTimeout(() => setPurchaseX3Lock(false), 500);
  };
  const status = getCoinFarmStatus(state.coinFarm, now);
  const claim = () => {
    if (operationLock) return;
    const result = claimCoinSlot(state.coinFarm, now);
    if (!result.reward) return;
    setOperationLock(true);
    setState((s) => ({
      ...s,
      balance: Math.min(MAX_BALANCE, s.balance + result.reward),
      coinFarm: result.farm,
    }));
    window.setTimeout(() => setOperationLock(false), 300);
  };
  const seconds = Math.ceil(status.remainingMs / 1000);
  return (
    <Modal title="POINT FARM AND MINI-GAME" onClose={onClose} wide>
      <div className="shop-grid">
        <div className="clicker-pane">
          <div className="clicker-heading">
            <h3>Click and get points!</h3>
            <p>
              Balanced for a 1 ms autoclicker · +
              {CLICK_REWARD * state.multiplier} points per click
            </p>
          </div>
          <iframe
            ref={clickFieldRef}
            className="click-field-frame"
            title={`Click to earn ${CLICK_REWARD * state.multiplier} points`}
            srcDoc={CLICKER_FRAME_SOURCE}
          />
          <div className="pass">
            <span>3X</span>
            <div>
              <b>Want to earn X3 profit?</b>
              <p>Triple profit in the Clicker game</p>
            </div>
            <button
              className="yellow-button"
              disabled={
                purchaseX3Lock || state.multiplier === 3 || state.credits < 39
              }
              onClick={buyX3}
            >
              {state.multiplier === 3 ? "X3 ACTIVE" : "BUY — 39 R$"}
            </button>
          </div>
        </div>
        <div className="coin-farm">
          <div className="farm-heading">
            <div>
              <span>AUTOMATIC FARM</span>
              <h3>Up to {money(COIN_SLOT_VALUE * MAX_COIN_SLOTS)} points</h3>
            </div>
            <Coins aria-hidden="true" />
          </div>
          <p className="farm-copy">
            One {money(COIN_SLOT_VALUE)} point charge fills every 45 seconds. Up
            to three charges wait for you; claim one and the empty slot starts
            charging again from zero.
          </p>
          <div className="farm-slots">
            {Array.from({ length: MAX_COIN_SLOTS }, (_, index) => {
              const ready = index < status.readySlots;
              const active = index === status.activeSlot && !status.isFull;
              const progress = ready
                ? 100
                : active
                  ? status.activeProgress * 100
                  : 0;
              return (
                <article
                  key={index}
                  className={`${ready ? "ready " : ""}${active ? "active" : ""}`}
                >
                  <div className="slot-top">
                    <span>CHARGE {index + 1}</span>
                    <b>{ready ? "READY" : active ? `${seconds}s` : "QUEUED"}</b>
                  </div>
                  <Coins aria-hidden="true" />
                  <strong>{money(COIN_SLOT_VALUE)} Points</strong>
                  <div className="slot-progress" aria-hidden="true">
                    <i style={{ width: `${progress}%` }} />
                  </div>
                </article>
              );
            })}
          </div>
          <div className="farm-summary">
            <span>
              {status.readySlots} of {MAX_COIN_SLOTS} ready
            </span>
            <strong>
              {money(status.readySlots * COIN_SLOT_VALUE)} Points stored
            </strong>
          </div>
          <button
            className="yellow-button"
            disabled={!status.readySlots}
            onClick={claim}
          >
            {status.readySlots
              ? `CLAIM ${money(COIN_SLOT_VALUE)} POINTS`
              : "FARMING IN PROGRESS"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ProfileModal({
  state,
  setState,
  allSkins,
  onClose,
}: {
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  allSkins: Skin[];
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [nickname, setNickname] = useState(state.nickname ?? "Player");
  const [editingName, setEditingName] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const inventory = state.inventory
    .map((instance) => ({
      instance,
      skin: allSkins.find((s) => s.id === skinIdFromInstance(instance))!,
    }))
    .filter((row) => row.skin);
  const total = inventory.reduce((a, row) => a + row.skin.price, 0);
  const sell = (ids: string[]) => {
    const uniqueOwned = [...new Set(ids)].filter((id) =>
      state.inventory.includes(id),
    );
    if (!uniqueOwned.length) return;
    const sum = uniqueOwned.reduce(
      (a, id) =>
        a + (allSkins.find((s) => s.id === skinIdFromInstance(id))?.price || 0),
      0,
    );
    setState((s) => ({
      ...s,
      balance: s.balance + sum,
      inventory: s.inventory.filter((id) => !uniqueOwned.includes(id)),
    }));
    setSelected([]);
  };
  const saveNickname = () => {
    const clean = nickname.trim().replace(/\s+/g, " ").slice(0, 20);
    if (clean.length < 2) return;
    setState((s) => ({ ...s, nickname: clean }));
    setNickname(clean);
    setEditingName(false);
  };
  const changeAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10_000_000) {
      setAvatarError("Choose a PNG, JPG or WEBP image up to 10 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const next = new Image();
        next.onload = () => resolve(next);
        next.onerror = reject;
        next.src = url;
      });
      const size = Math.min(image.naturalWidth, image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      context.drawImage(
        image,
        (image.naturalWidth - size) / 2,
        (image.naturalHeight - size) / 2,
        size,
        size,
        0,
        0,
        256,
        256,
      );
      const avatar = canvas.toDataURL("image/webp", 0.82);
      setState((s) => ({ ...s, avatar }));
      setAvatarError("");
    } catch {
      setAvatarError("Could not read this image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  return (
    <Modal title="PLAYER PROFILE" onClose={onClose}>
      <div className="profile-head">
        <div className="profile-avatar">
          {state.avatar ? (
            <img src={state.avatar} alt="Your avatar" />
          ) : (
            <CircleUserRound />
          )}
          <label title="Change avatar">
            <Camera />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={changeAvatar}
            />
          </label>
        </div>
        <div className="profile-identity">
          {editingName ? (
            <div className="profile-name-edit">
              <input
                autoFocus
                minLength={2}
                maxLength={20}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveNickname();
                  if (e.key === "Escape") {
                    setNickname(state.nickname ?? "Player");
                    setEditingName(false);
                  }
                }}
              />
              <button
                onClick={saveNickname}
                disabled={nickname.trim().length < 2}
              >
                SAVE
              </button>
            </div>
          ) : (
            <div className="profile-name">
              <h3>{state.nickname}</h3>
              <button
                onClick={() => setEditingName(true)}
                aria-label="Change nickname"
              >
                <Pencil />
              </button>
            </div>
          )}
          <p>
            Total improvements: <b>{state.upgrades}</b>
          </p>
          <div className="avatar-actions">
            <label>
              <Camera /> CHANGE AVATAR
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={changeAvatar}
              />
            </label>
            {state.avatar && (
              <button onClick={() => setState((s) => ({ ...s, avatar: null }))}>
                <Trash2 /> REMOVE
              </button>
            )}
          </div>
          {avatarError && (
            <small className="profile-error">{avatarError}</small>
          )}
        </div>
      </div>
      <div className="inventory-label">
        <div>
          <b>MY INVENTORY FOR SALE</b>
          <span>
            Inventory for: {money(total)} <Mark small />
          </span>
        </div>
        <strong>
          Selected for:{" "}
          {money(
            selected.reduce(
              (a, id) =>
                a +
                (allSkins.find((s) => s.id === skinIdFromInstance(id))?.price ||
                  0),
              0,
            ),
          )}{" "}
          <Mark small />
        </strong>
      </div>
      <div className="profile-inventory">
        {inventory.length ? (
          inventory.map(({ instance, skin }) => (
            <SkinCard
              key={instance}
              skin={skin}
              selected={selected.includes(instance)}
              onClick={() =>
                setSelected((x) =>
                  x.includes(instance)
                    ? x.filter((id) => id !== instance)
                    : [...x, instance],
                )
              }
            />
          ))
        ) : (
          <p>Your inventory is empty.</p>
        )}
      </div>
      <div className="profile-actions">
        <button disabled={!selected.length} onClick={() => sell(selected)}>
          SELL THE SELECTED
        </button>
        <button
          disabled={!inventory.length}
          onClick={() => sell(state.inventory)}
        >
          SELL ALL
        </button>
      </div>
      {state.history.length > 0 && (
        <div className="history">
          <b>RECENT UPGRADES</b>
          {state.history.slice(0, 4).map((h) => (
            <span key={h.id} className={h.won ? "won" : "lost"}>
              {h.won ? "SUCCESS" : "FAILED"} · {h.target} ·{" "}
              {h.chance.toFixed(2)}%
            </span>
          ))}
        </div>
      )}
      <details className="advanced-settings">
        <summary>ADVANCED SETTINGS</summary>
        <div className="danger-zone">
          <div>
            <b>RESET ALL PROGRESS</b>
            <p>
              Deletes your balance, inventory, upgrades, X3, profile and
              history. Your balance returns to 5,000 points.
            </p>
          </div>
          <button
            className="reset-button"
            onClick={() => setConfirmReset(true)}
          >
            RESET GAME
          </button>
        </div>
      </details>
      {confirmReset && (
        <div
          className="reset-confirm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-title"
        >
          <div>
            <h3 id="reset-title">RESET EVERYTHING?</h3>
            <p>
              This cannot be undone. All local progress will be deleted and your
              new balance will be 5,000 points.
            </p>
            <div>
              <button onClick={() => setConfirmReset(false)}>CANCEL</button>
              <button
                className="reset-button"
                onClick={() => {
                  localStorage.removeItem("upgrader-game-v2");
                  setState({
                    ...initial,
                    coinFarm: { readySlots: 0, cycleStartedAt: Date.now() },
                  });
                  setSelected([]);
                  setConfirmReset(false);
                  onClose();
                }}
              >
                YES, RESET ALL
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CartModal({
  cart,
  skins,
  state,
  setState,
  operationLock,
  setOperationLock,
  onChange,
  onClose,
}: {
  cart: Record<string, number>;
  skins: Skin[];
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  operationLock: boolean;
  setOperationLock: React.Dispatch<React.SetStateAction<boolean>>;
  onChange: (id: string, value: number) => void;
  onClose: () => void;
}) {
  const rows = Object.entries(cart)
    .filter(([, quantity]) => quantity > 0)
    .map(([id, quantity]) => ({
      skin: skins.find((item) => item.id === id)!,
      quantity,
    }))
    .filter((row) => row.skin);
  const total = rows.reduce(
    (sum, row) => sum + row.skin.price * row.quantity,
    0,
  );
  const buy = () => {
    if (!rows.length || state.balance < total || operationLock) return;
    setOperationLock(true);
    setState((current) => ({
      ...current,
      balance: current.balance - total,
      inventory: [
        ...current.inventory,
        ...rows.flatMap((row) =>
          Array.from({ length: row.quantity }, () => instanceId(row.skin.id)),
        ),
      ],
    }));
    rows.forEach((row) => onChange(row.skin.id, 0));
    onClose();
    window.setTimeout(() => setOperationLock(false), 300);
  };
  return (
    <Modal title="SHOPPING CART" onClose={onClose}>
      <div className="cart-list">
        {rows.map(({ skin, quantity }) => (
          <article key={skin.id}>
            <SkinImage
              src={skin.image}
              alt={`${skin.weapon} ${skin.name}`}
              priority
            />
            <div>
              <b>{skin.name}</b>
              <span>{skin.weapon}</span>
            </div>
            <div className="cart-quantity">
              <button
                disabled={quantity <= 1}
                onClick={() => onChange(skin.id, Math.max(1, quantity - 1))}
                aria-label={`Decrease ${skin.name} quantity`}
              >
                <Minus />
              </button>
              <b>{quantity}</b>
              <button
                onClick={() => onChange(skin.id, quantity + 1)}
                aria-label={`Increase ${skin.name} quantity`}
              >
                <Plus />
              </button>
            </div>
            <strong>
              {money(skin.price * quantity)} <Mark small />
            </strong>
            <button
              className="cart-delete"
              onClick={() => onChange(skin.id, 0)}
            >
              DEL
            </button>
          </article>
        ))}
        {!rows.length && <p>Your cart is empty.</p>}
      </div>
      <div className="cart-total">
        <b>
          Result: {money(total)} <Mark small />
        </b>
        <button
          className="cart-buy"
          disabled={!rows.length || state.balance < total}
          onClick={buy}
        >
          BUY ALL SKINS FROM THE CART
        </button>
      </div>
    </Modal>
  );
}

function ArcadeMode({
  mode,
  state,
  setState,
  operationLock,
  setOperationLock,
  sound,
}: {
  mode: Exclude<GameMode, "upgrader" | "plinko" | "cases">;
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  operationLock: boolean;
  setOperationLock: React.Dispatch<React.SetStateAction<boolean>>;
  sound: boolean;
}) {
  const roundTimer = useRef<number | null>(null);
  const crashFrame = useRef<number | null>(null);
  const roundToken = useRef(0);
  const [bet, setBet] = useState(100);
  const [status, setStatus] = useState("PLACE YOUR BET");
  const [playing, setPlaying] = useState(false);
  const [multiplier, setMultiplier] = useState(1);
  const [cells, setCells] = useState<number[]>([]);
  const [danger, setDanger] = useState<number[]>([]);
  const [towerSafeRooms, setTowerSafeRooms] = useState<number[]>([]);
  const [towerFailedRoom, setTowerFailedRoom] = useState<number | null>(null);
  const [rouletteRotation, setRouletteRotation] = useState(0);
  const [rouletteWinningSlot, setRouletteWinningSlot] = useState<number | null>(
    null,
  );
  const [choice, setChoice] = useState<"red" | "black" | "gold">("red");
  useEffect(
    () => () => {
      roundToken.current += 1;
      if (roundTimer.current) window.clearTimeout(roundTimer.current);
      if (crashFrame.current) window.cancelAnimationFrame(crashFrame.current);
      stopSpinSound();
      setOperationLock(false);
    },
    [mode, setOperationLock],
  );
  useEffect(() => {
    if (!playing && operationLock) setOperationLock(false);
  }, [playing, operationLock, setOperationLock]);
  const random = () => secureRandomValue();
  const canPlay = bet > 0 && bet <= state.balance && !playing && !operationLock;
  const debit = () => {
    setOperationLock(true);
    setState((s) => ({ ...s, balance: s.balance - bet }));
    setPlaying(true);
    setStatus("IN PROGRESS");
  };
  const finish = (payout = 0, label = "ROUND LOST") => {
    roundToken.current += 1;
    if (roundTimer.current) window.clearTimeout(roundTimer.current);
    if (crashFrame.current) window.cancelAnimationFrame(crashFrame.current);
    roundTimer.current = null;
    crashFrame.current = null;
    stopSpinSound();
    setState((s) => ({
      ...s,
      balance: Math.min(MAX_BALANCE, s.balance + payout),
    }));
    setPlaying(false);
    setOperationLock(false);
    setStatus(label);
    playUpgradeResult(sound, payout > 0);
  };
  const startCrash = () => {
    if (!canPlay) return;
    debit();
    playArcadeStart(sound, "crash");
    setMultiplier(1);
    const token = ++roundToken.current;
    const bust = crashPoint(random());
    let started: number | null = null;
    const tick = (now: number) => {
      if (token !== roundToken.current) return;
      started ??= now;
      const value = crashMultiplier(now - started);
      setMultiplier(Math.min(value, bust));
      if (value >= bust) {
        crashFrame.current = null;
        finish(0, `CRASHED AT ${bust.toFixed(2)}X`);
        return;
      }
      crashFrame.current = window.requestAnimationFrame(tick);
    };
    crashFrame.current = window.requestAnimationFrame(tick);
  };
  const cashout = () => {
    if (mode === "crash" && playing)
      finish(
        Number((bet * multiplier).toFixed(2)),
        `CASHED OUT · ${multiplier.toFixed(2)}X`,
      );
  };
  const startMines = () => {
    if (!canPlay) return;
    debit();
    playArcadeStart(sound, "mines");
    setCells([]);
    setDanger(uniqueRandomCells(5, 25, random));
    setMultiplier(1);
    setStatus("PICK A SAFE TILE");
  };
  const pickMine = (index: number) => {
    if (!playing || cells.includes(index)) return;
    if (danger.includes(index)) {
      playArcadeStep(sound, false);
      setCells((x) => [...x, index]);
      finish(0, "MINE HIT");
    } else {
      playArcadeStep(sound, true);
      const next = [...cells, index];
      setCells(next);
      setMultiplier(minesMultiplier(next.length, 5));
    }
  };
  const mineCashout = () => {
    if (playing && cells.length)
      finish(
        Number((bet * multiplier).toFixed(2)),
        `CASHED OUT · ${multiplier.toFixed(2)}X`,
      );
  };
  const spinRoulette = () => {
    if (!canPlay) return;
    debit();
    const duration = state.rouletteTurbo ? 1500 : 4200;
    playArcadeStart(sound, "roulette", duration);
    const slot = Math.floor(random() * 37);
    const result = slot === 0 ? "gold" : slot % 2 ? "red" : "black";
    const token = ++roundToken.current;
    setRouletteWinningSlot(null);
    setStatus(state.rouletteTurbo ? "TURBO SPIN" : "WHEEL SPINNING");
    setRouletteRotation((current) => {
      const normalized = ((current % 360) + 360) % 360;
      const target = (((360 - slot * (360 / 37)) % 360) + 360) % 360;
      const delta = (target - normalized + 360) % 360;
      return current + 1440 + delta;
    });
    roundTimer.current = window.setTimeout(() => {
      if (token !== roundToken.current) return;
      setRouletteWinningSlot(slot);
      const won = result === choice;
      const payout = won ? bet * roulettePayout(choice) : 0;
      finish(
        payout,
        `${result.toUpperCase()} ${slot} · ${won ? "YOU WON" : "YOU LOST"}`,
      );
    }, duration);
  };
  const startTower = () => {
    if (!canPlay) return;
    debit();
    playArcadeStart(sound, "tower");
    setCells([]);
    setTowerSafeRooms(
      Array.from({ length: 8 }, () => Math.floor(random() * 3)),
    );
    setTowerFailedRoom(null);
    setMultiplier(1);
    setStatus("FLOOR 1 · FIND THE SAFE ROOM FOR 3X");
  };
  const pickTower = (room: number) => {
    if (!playing || room < 0 || room > 2) return;
    const floor = cells.length;
    const safe = towerSafeRooms[floor];
    if (room !== safe) {
      playArcadeStep(sound, false);
      setTowerFailedRoom(floor * 3 + room);
      setStatus(`FLOOR ${floor + 1} · TRAP ROOM`);
      finish(0, "TOWER COLLAPSED");
      return;
    }
    playArcadeStep(sound, true);
    const next = [...cells, room];
    const nextMultiplier = towerMultiplier(next.length, 1);
    setCells(next);
    setMultiplier(nextMultiplier);
    if (next.length === 8) {
      finish(
        Number((bet * nextMultiplier).toFixed(2)),
        `TOWER CLEARED · ${nextMultiplier.toFixed(2)}X`,
      );
    } else
      setStatus(
        `FLOOR ${next.length + 1} · NEXT WIN ${towerMultiplier(next.length + 1, 1)}X`,
      );
  };
  const towerCashout = () => {
    if (playing && cells.length)
      finish(
        Number((bet * multiplier).toFixed(2)),
        `CASHED OUT · ${multiplier.toFixed(2)}X`,
      );
  };
  const titles = {
    crash: "CRASH",
    mines: "MINES",
    roulette: "ROULETTE",
    tower: "TOWER",
  };
  return (
    <>
      <div className="wordmark">
        <Mark />
        <b>{titles[mode]}</b>
      </div>
      {mode === "roulette" && (
        <div className="roulette-toolbar">
          <button
            className={`roulette-turbo ${state.rouletteTurbo ? "active" : ""}`}
            disabled={playing}
            onClick={() =>
              setState((s) => ({ ...s, rouletteTurbo: !s.rouletteTurbo }))
            }
            aria-label={
              state.rouletteTurbo ? "Disable turbo spin" : "Enable turbo spin"
            }
            aria-pressed={Boolean(state.rouletteTurbo)}
          >
            <Zap aria-hidden="true" />
          </button>
        </div>
      )}
      <section className={`arcade-mode arcade-${mode}`}>
        <div className="arcade-hero">
          <span>SOLO GAME</span>
          <h1>{titles[mode]}</h1>
          <p>{status}</p>
          {mode === "crash" && (
            <CrashGraph multiplier={multiplier} playing={playing} />
          )}
          {mode === "mines" && (
            <div className="mines-board">
              {Array.from({ length: 25 }, (_, i) => (
                <button
                  key={i}
                  disabled={!playing || cells.includes(i)}
                  className={
                    cells.includes(i)
                      ? danger.includes(i)
                        ? "danger"
                        : "safe"
                      : ""
                  }
                  onClick={() => pickMine(i)}
                >
                  {cells.includes(i) ? (danger.includes(i) ? "×" : "◆") : "+"}
                </button>
              ))}
            </div>
          )}
          {mode === "roulette" && (
            <>
              <div className="roulette-table">
                <div className="roulette-pointer" aria-hidden="true" />
                <div
                  className="roulette-wheel"
                  style={{
                    transform: `rotate(${rouletteRotation}deg)`,
                    transitionDuration: `${state.rouletteTurbo ? 1.5 : 4.2}s`,
                  }}
                >
                  {Array.from({ length: 37 }, (_, i) => (
                    <div
                      key={i}
                      className={`roulette-sector ${i === 0 ? "gold" : i % 2 ? "red" : "black"} ${rouletteWinningSlot === i ? "winner" : ""}`}
                      style={{ transform: `rotate(${i * (360 / 37)}deg)` }}
                    >
                      <span
                        style={{ transform: `rotate(${-i * (360 / 37)}deg)` }}
                      >
                        {i}
                      </span>
                    </div>
                  ))}
                  <div className="roulette-hub" aria-hidden="true" />
                </div>
              </div>
            </>
          )}
          {mode === "tower" && (
            <div className="tower-scene">
              <div className="tower-night" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
              <div className="tower-spire">
                <i />
                <i />
                <i />
                <b>{towerMultiplier(8, 1).toFixed(2)}X</b>
              </div>
              <div className="tower-game">
                <div className="tower-cap">
                  <span>LEVEL 08</span>
                  <b>ROOFTOP</b>
                </div>
                <div className="tower-board">
                  {Array.from({ length: 8 }, (_, offset) => 7 - offset).map(
                    (floor) => {
                      const completed = floor < cells.length;
                      const active = playing && floor === cells.length;
                      const revealed =
                        towerFailedRoom !== null && floor === cells.length;
                      return (
                        <div
                          key={floor}
                          className={`tower-floor ${completed ? "completed" : ""} ${active ? "active" : ""} ${revealed ? "failed" : ""}`}
                        >
                          <div className="tower-floor-meta">
                            <span>F{String(floor + 1).padStart(2, "0")}</span>
                            <b>{towerMultiplier(floor + 1, 1).toFixed(2)}X</b>
                          </div>
                          <div className="tower-rooms">
                            {Array.from({ length: 3 }, (_, room) => {
                              const selected =
                                completed && cells[floor] === room;
                              const failed =
                                towerFailedRoom === floor * 3 + room;
                              const safeReveal =
                                revealed && towerSafeRooms[floor] === room;
                              return (
                                <button
                                  key={room}
                                  disabled={!active}
                                  className={`${selected ? "safe" : ""} ${failed ? "trap" : ""} ${safeReveal ? "safe-reveal" : ""}`}
                                  onClick={() => pickTower(room)}
                                  aria-label={`Floor ${floor + 1}, room ${room + 1}`}
                                >
                                  <span>ROOM {room + 1}</span>
                                  <i>
                                    {selected || safeReveal
                                      ? "◆"
                                      : failed
                                        ? "×"
                                        : active
                                          ? "ENTER"
                                          : "LOCKED"}
                                  </i>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
                <div className="tower-foundation">
                  <span>
                    {playing
                      ? `CURRENT FLOOR ${cells.length + 1} / 8`
                      : cells.length === 8
                        ? "TOWER CLEARED"
                        : "START AT FLOOR 1"}
                  </span>
                  <b>
                    {cells.length
                      ? `${cells.length} SAFE ${cells.length === 1 ? "ROOM" : "ROOMS"}`
                      : "3 ROOMS · 1 SAFE"}
                  </b>
                </div>
              </div>
              <div className="tower-base">
                <i />
                <i />
                <i />
                <b className="tower-torch left" aria-hidden="true" />
                <b className="tower-torch right" aria-hidden="true" />
                <span>ENTER THE TOWER</span>
              </div>
            </div>
          )}
        </div>
        <aside className="arcade-panel">
          <span>
            {mode === "tower" ? "CURRENT TOWER PAYOUT" : "CURRENT MULTIPLIER"}
          </span>
          <strong>{multiplier.toFixed(2)}X</strong>
          {mode === "tower" && (
            <>
              <div className="tower-payouts">
                <div>
                  <span>FLOOR</span>
                  <b>{playing ? `${cells.length + 1} / 8` : "— / 8"}</b>
                </div>
                <div>
                  <span>NEXT WIN</span>
                  <b>
                    {money(
                      bet * towerMultiplier(Math.min(8, cells.length + 1), 1),
                    )}
                  </b>
                </div>
                <div>
                  <span>CASH OUT</span>
                  <b>{cells.length ? money(bet * multiplier) : "—"}</b>
                </div>
              </div>
              <div className="tower-rule">
                <ShieldCheck />
                <div>
                  <b>1 SAFE ROOM OUT OF 3</b>
                  <span>Fair payout: 3X per cleared floor</span>
                </div>
              </div>
            </>
          )}
          <label>
            BET AMOUNT
            <input
              type="number"
              min="1"
              max={state.balance}
              value={bet}
              disabled={playing}
              onChange={(e) =>
                setBet(
                  Math.min(
                    state.balance,
                    Math.max(1, Number(e.target.value) || 1),
                  ),
                )
              }
            />
            <input
              className="arcade-bet-range"
              aria-label="Bet amount slider"
              type="range"
              min="1"
              max={Math.max(1, state.balance)}
              step="1"
              value={Math.min(bet, Math.max(1, state.balance))}
              disabled={playing || state.balance < 1}
              onChange={(e) => setBet(Number(e.target.value))}
            />
          </label>
          {mode === "crash" && playing ? (
            <button className="arcade-play" onClick={cashout}>
              CASH OUT · {money(bet * multiplier)}
            </button>
          ) : mode === "mines" && playing ? (
            <button
              className="arcade-play"
              disabled={!cells.length}
              onClick={mineCashout}
            >
              CASH OUT
            </button>
          ) : mode === "tower" && playing ? (
            <button
              className="arcade-play"
              disabled={!cells.length}
              onClick={towerCashout}
            >
              CASH OUT
            </button>
          ) : (
            <button
              className="arcade-play"
              disabled={!canPlay}
              onClick={
                mode === "crash"
                  ? startCrash
                  : mode === "mines"
                    ? startMines
                    : mode === "roulette"
                      ? spinRoulette
                      : startTower
              }
            >
              START GAME
            </button>
          )}
          {mode === "roulette" && (
            <div className="roulette-choice" aria-label="Choose roulette color">
              {(["red", "black", "gold"] as const).map((color) => (
                <button
                  key={color}
                  disabled={playing}
                  className={`${color} ${choice === color ? "active" : ""}`}
                  onClick={() => setChoice(color)}
                >
                  {color.toUpperCase()} · {color === "gold" ? "37X" : "2.06X"}
                </button>
              ))}
            </div>
          )}
          <small>Balance: {money(state.balance)} points</small>
        </aside>
      </section>
    </>
  );
}

export function UpgraderApp({
  initialCatalog,
  initialCases,
}: {
  initialCatalog: Skin[];
  initialCases: Cs2Case[];
}) {
  const [operationLock, setOperationLock] = useState(false);
  const [mode, setMode] = useState<GameMode>("upgrader");
  const [state, setState] = useState<GameState>(() => ({
    ...initial,
    coinFarm: { readySlots: 0, cycleStartedAt: Date.now() },
  }));
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(true);
  const [modal, setModal] = useState<"topup" | "profile" | "cart" | null>(null);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [quickSettings, setQuickSettings] = useState<QuickSelectionSettings>(
    createDefaultQuickSelection,
  );
  const [inventoryTab, setInventoryTab] = useState<"skins" | "market">("skins");
  const [page, setPage] = useState(0);
  const [catalogPage, setCatalogPage] = useState(0);
  const [source, setSource] = useState<string[]>([]);
  const [target, setTarget] = useState<Skin | null>(null);
  const [cash, setCash] = useState(0);
  const [query, setQuery] = useState("");
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<"win" | "lose" | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [skinFilters, setSkinFilters] = useState<CatalogState>({
    ascending: false,
    from: "",
    to: "",
  });
  const [marketFilters, setMarketFilters] = useState<CatalogState>({
    ascending: false,
    from: "",
    to: "",
  });
  const [marketBudgetTier, setMarketBudgetTier] = useState<
    1 | 2 | 4 | 8 | null
  >(null);
  const [shopFilters, setShopFilters] = useState<CatalogState>({
    ascending: false,
    from: "",
    to: "",
  });
  const [errorMessage, setErrorMessage] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(QUICK_SETTINGS_STORAGE_KEY);
      if (raw) {
        // Hydrate optional local quick-button preferences after mounting.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setQuickSettings(normalizeQuickSelection(JSON.parse(raw)));
      }
    } catch {
      localStorage.removeItem(QUICK_SETTINGS_STORAGE_KEY);
    }
  }, []);

  const saveQuickSettings = (next: QuickSelectionSettings) => {
    const normalized = normalizeQuickSelection(next);
    setQuickSettings(normalized);
    try {
      localStorage.setItem(
        QUICK_SETTINGS_STORAGE_KEY,
        JSON.stringify(normalized),
      );
    } catch {
      setErrorMessage("Quick selection settings could not be saved.");
    }
  };
  const allSkins = useMemo(() => {
    const base = initialCatalog.length
      ? initialCatalog
      : skins.map((skin, index) => {
          const price = smartPrice(skin.weapon, skin.name, index);
          return {
            ...skin,
            price,
            steamPriceUah: Number((price / POINTS_PER_UAH).toFixed(2)),
          };
        });
    const result = [...base];
    const seen = new Set(
      base.map((skin) => `${skin.weapon} | ${skin.name}`.toLowerCase()),
    );
    initialCases.forEach((container) => {
      [...container.contains, ...container.containsRare].forEach(
        (item, index) => {
          const [rawWeapon, ...finishParts] = item.name.split(" | ");
          const weapon = rawWeapon.trim();
          const name = finishParts.join(" | ").trim() || "Vanilla";
          const key = `${weapon} | ${name}`.toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          result.push({
            id: `case-drop-${item.id}`,
            weapon,
            name,
            image: item.image,
            price: smartPrice(weapon, name, index),
            rarity:
              item.rarity === "mil-spec"
                ? "common"
                : item.rarity === "restricted"
                  ? "rare"
                  : item.rarity === "classified"
                    ? "epic"
                    : "legendary",
          });
        },
      );
    });
    return result;
  }, [initialCatalog, initialCases]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("upgrader-game-v2");
      if (raw) {
        const validIds = new Set(allSkins.map((s) => s.id));
        const saved = normalizeGameState(
          JSON.parse(raw),
          initial,
          validIds,
          Date.now(),
        ) as GameState;
        // Hydrate local-only progress after the client mounts.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setState(saved);
      }
    } catch {
      localStorage.removeItem("upgrader-game-v2");
    }
    setReady(true);
  }, [allSkins]);
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("upgrader-game-v2", JSON.stringify(state));
      } catch {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setErrorMessage("Progress could not be saved on this device.");
      }
    }
  }, [state, ready]);
  useEffect(() => {
    if (rolling) return;
    // Keep transient selections consistent when inventory changes externally.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSource((current) =>
      current.filter(
        (id, index) =>
          state.inventory.includes(id) && current.indexOf(id) === index,
      ),
    );
    setCash((current) => Math.min(Math.max(0, current), state.balance));
  }, [state.inventory, state.balance, rolling]);
  const catalogStatus = initialCatalog.length ? "ready" : ("fallback" as const);
  const findSkin = (id: string) =>
    allSkins.find((s) => s.id === skinIdFromInstance(id));
  const applyFilters = (items: Skin[], filters: CatalogState) =>
    filterCatalog(items, "", filters.from, filters.to, filters.ascending);
  const ownedRows = state.inventory
    .map((instance) => ({ instance, skin: findSkin(instance)! }))
    .filter((row) => row.skin);
  const owned = ownedRows
    .filter(
      (row) =>
        (!skinFilters.from || row.skin.price >= Number(skinFilters.from)) &&
        (!skinFilters.to || row.skin.price <= Number(skinFilters.to)),
    )
    .sort((a, b) =>
      skinFilters.ascending
        ? a.skin.price - b.skin.price
        : b.skin.price - a.skin.price,
    );
  const marketSkins = applyFilters(allSkins, marketFilters)
    .filter(
      (skin) =>
        marketBudgetTier === null ||
        (skin.price > 0 &&
          Math.floor(state.balance / skin.price) === marketBudgetTier),
    )
    .sort((a, b) =>
      marketBudgetTier === null
        ? 0
        : Math.abs(state.balance / marketBudgetTier - a.price) -
          Math.abs(state.balance / marketBudgetTier - b.price),
    );
  const stake =
    source.reduce((a, id) => a + (findSkin(id)?.price || 0), 0) + cash;
  const chance = target ? calculateChance(stake, target.price) : 0;
  const catalog = useMemo(
    () =>
      filterCatalog(
        allSkins.filter((s) => s.price > stake),
        query,
        shopFilters.from,
        shopFilters.to,
        shopFilters.ascending,
      ),
    [allSkins, stake, query, shopFilters],
  );
  const t = copy[state.language];
  const selectClosest = (desiredChance: number) => {
    if (stake <= 0) return;
    const desiredPrice = stake / (desiredChance / 100);
    const candidates = allSkins.filter((item) => item.price > stake);
    const next = candidates.reduce<Skin | null>(
      (best, item) =>
        !best ||
        Math.abs(item.price - desiredPrice) <
          Math.abs(best.price - desiredPrice)
          ? item
          : best,
      null,
    );
    if (next) {
      setTarget(next);
      const index = catalog.findIndex((item) => item.id === next.id);
      setCatalogPage(index < 0 ? 0 : Math.floor(index / 12));
    }
  };
  const showError = (message: string) => {
    setErrorMessage(message);
    window.setTimeout(() => setErrorMessage(""), 3000);
  };
  const secureRandom = () => {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] / 4294967296;
  };
  const upgrade = () => {
    if (!target || rolling || operationLock) return;
    setOperationLock(true);
    const spinTarget = target;
    const spinSource = [...source];
    const spinCash = cash;
    if (
      !validateUpgradeStake(
        state.inventory,
        spinSource,
        spinCash,
        state.balance,
      )
    ) {
      setSource((current) =>
        current.filter((id) => state.inventory.includes(id)),
      );
      setCash(Math.min(spinCash, state.balance));
      showError("Your stake changed. Select owned skins again.");
      setOperationLock(false);
      return;
    }
    const spinStake =
      spinSource.reduce((sum, id) => sum + (findSkin(id)?.price || 0), 0) +
      spinCash;
    if (
      spinStake <= 0 ||
      !Number.isFinite(spinTarget.price) ||
      spinTarget.price <= spinStake
    ) {
      showError("Choose a target worth more than your stake.");
      setOperationLock(false);
      return;
    }
    if (
      spinSource.some(
        (instance) => skinIdFromInstance(instance) === spinTarget.id,
      )
    ) {
      showError("You cannot upgrade a skin into the same skin.");
      setOperationLock(false);
      return;
    }
    const spinChance = calculateChance(spinStake, spinTarget.price);
    if (spinChance <= 0 || spinChance >= 100) {
      showError("Invalid upgrade chance.");
      setOperationLock(false);
      return;
    }
    const won = isWinningRoll(secureRandom(), spinChance);
    const halfArc = spinChance * 1.8;
    const landing = won
      ? (secureRandom() * halfArc * 2 - halfArc + 360) % 360
      : halfArc + secureRandom() * (360 - halfArc * 2);
    const extraTurns = 4 + Math.floor(secureRandom() * 6);
    setState((current) => ({
      ...current,
      balance: current.balance - spinCash,
      inventory: current.inventory.filter((id) => !spinSource.includes(id)),
    }));
    setRolling(true);
    setResult(null);
    setModal(null);
    playUpgradeClick(sound);
    window.setTimeout(() => startSpinSound(sound, 2500), 70);
    setWheelRotation(
      (current) =>
        current + extraTurns * 360 + ((landing - (current % 360) + 360) % 360),
    );
    window.setTimeout(() => {
      setState((current) => ({
        ...current,
        inventory: [
          ...current.inventory,
          ...(won ? [instanceId(spinTarget.id)] : []),
        ],
        upgrades: current.upgrades + 1,
        history: [
          {
            id: crypto.randomUUID(),
            target: `${spinTarget.weapon} ${spinTarget.name}`,
            chance: spinChance,
            won,
            player: current.nickname ?? "Player",
            createdAt: new Date().toISOString(),
          },
          ...current.history,
        ].slice(0, 50),
      }));
      setSource([]);
      setCash(0);
      setResult(won ? "win" : "lose");
      setRolling(false);
      setOperationLock(false);
      playUpgradeResult(sound, won);
    }, 2600);
  };
  return (
    <main className="game-shell">
      <Header
        state={state}
        sound={sound}
        mode={mode}
        onMode={(nextMode) => {
          if (!rolling && !operationLock) {
            setMode(nextMode);
            setResult(null);
          }
        }}
        onSound={() =>
          setSound((x) => {
            if (x) stopSpinSound();
            return !x;
          })
        }
        onTopup={() => {
          if (!rolling && !operationLock) setModal("topup");
        }}
        onProfile={() => {
          if (!rolling && !operationLock) setModal("profile");
        }}
        onLanguage={(language) => {
          if (!rolling && !operationLock) setState((s) => ({ ...s, language }));
        }}
      />
      <LiveFeed
        history={state.history}
        allSkins={allSkins}
        nickname={state.nickname ?? "Player"}
      />
      <div className="workspace">
        {mode === "cases" ? (
          <CasesMode
            cases={initialCases}
            skins={allSkins}
            state={state}
            setState={setState}
            operationLock={operationLock}
            setOperationLock={setOperationLock}
            sound={sound}
          />
        ) : mode === "plinko" ? (
          <PlinkoMode
            state={state}
            setState={setState}
            operationLock={operationLock}
            setOperationLock={setOperationLock}
            sound={sound}
          />
        ) : mode !== "upgrader" ? (
          <ArcadeMode
            mode={mode}
            state={state}
            setState={setState}
            operationLock={operationLock}
            setOperationLock={setOperationLock}
            sound={sound}
          />
        ) : (
          <>
            <div className="wordmark">
              <Mark />
              <b>UPGRADER</b>
            </div>
            <button
              className="sound-toggle"
              onClick={() =>
                setSound((x) => {
                  if (x) stopSpinSound();
                  return !x;
                })
              }
            >
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <div className="upgrade-stage">
              <div className="source-side">
                {source.length > 0 ? (
                  <section
                    className={`weapon-slot selected-source selected-count-${Math.min(source.length, 4)}`}
                  >
                    {source.map((instance) => {
                      const skin = findSkin(instance);
                      if (!skin) return null;
                      return (
                        <div key={instance} className="selected-skin-preview">
                          <SkinImage
                            src={skin.image}
                            alt={`${skin.weapon} ${skin.name}`}
                            priority
                          />
                          <strong>
                            {skin.weapon} · {skin.name}
                          </strong>
                        </div>
                      );
                    })}
                  </section>
                ) : (
                  <EmptySlot
                    title={t.selectSource}
                    markDown
                    sub={
                      owned.length
                        ? "Choose a skin from MY SKINS below."
                        : t.emptySub
                    }
                  />
                )}
              </div>
              <div
                className={`wheel-wrap ${result || ""}`}
                style={
                  {
                    "--chance-start-soft": `${179.65 - chance * 1.8}deg`,
                    "--chance-start": `${180 - chance * 1.8}deg`,
                    "--chance-mid": `${180}deg`,
                    "--chance-end": `${180 + chance * 1.8}deg`,
                    "--chance-end-soft": `${180.35 + chance * 1.8}deg`,
                  } as React.CSSProperties
                }
              >
                <div className="wheel-ticks" />
                <div className="chance-wheel">
                  <div className="wheel-rotor" />
                  <div className="wheel-center">
                    <img src="/wheel-logo.svg" alt="" />
                    <b>{chance.toFixed(2)} %</b>
                    {result && (
                      <span>{result === "win" ? "SUCCESS" : "FAILED"}</span>
                    )}
                  </div>
                  <i
                    className="wheel-pointer-orbit"
                    style={
                      {
                        "--rotation": `${wheelRotation}deg`,
                      } as React.CSSProperties
                    }
                  >
                    <span />
                  </i>
                </div>
              </div>
              <div className="target-side">
                {target ? (
                  <section className="weapon-slot selected-target">
                    <img
                      src={target.image}
                      alt={`${target.weapon} ${target.name}`}
                    />
                    <strong>
                      {target.weapon} · {target.name}
                    </strong>
                  </section>
                ) : (
                  <EmptySlot
                    title="Select a skin for upgrade"
                    sub="Choose an item from SHOP below."
                  />
                )}
              </div>
            </div>
            {errorMessage && (
              <div className="upgrade-error" role="alert">
                {errorMessage}
              </div>
            )}
            <div className="controls">
              {source.length > 0 ? (
                <label>
                  {t.balance}{" "}
                  <b>
                    {money(cash)} <Mark small />
                  </b>
                  <input
                    type="range"
                    min="0"
                    max={state.balance}
                    step="1"
                    value={cash}
                    disabled={rolling}
                    onChange={(e) => setCash(+e.target.value)}
                  />
                </label>
              ) : (
                <div />
              )}
              <button
                className="upgrade-button"
                disabled={!target || !stake || rolling}
                onClick={upgrade}
              >
                <img src="/upgrader-logo-v2.svg" alt="" aria-hidden="true" />
                {rolling ? "UPGRADING..." : t.upgrade}
              </button>
              <div className="quick">
                {quickSettings.multipliers.map((x, index) => (
                  <button
                    key={`multiplier-${index}`}
                    disabled={!stake || rolling}
                    onClick={() => selectClosest(100 / x)}
                  >
                    x{x}
                  </button>
                ))}
                {quickSettings.percentages.map((x, index) => (
                  <button
                    key={`percentage-${index}`}
                    disabled={!stake || rolling}
                    onClick={() => selectClosest(x)}
                  >
                    {x}%
                  </button>
                ))}
                <button
                  type="button"
                  className="quick-settings-trigger"
                  onClick={() => setQuickSettingsOpen(true)}
                  aria-label="Open quick selection settings"
                  title="Quick selection settings"
                >
                  <Settings aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="inventory-grid">
              <section className="inventory-panel">
                <div className="inventory-tabs">
                  <button
                    className={inventoryTab === "skins" ? "active" : ""}
                    onClick={() => setInventoryTab("skins")}
                  >
                    <ShoppingBag aria-hidden="true" /> {t.skins}
                  </button>
                  <button
                    className={inventoryTab === "market" ? "active" : ""}
                    onClick={() => setInventoryTab("market")}
                  >
                    <Coins aria-hidden="true" /> {t.market}
                  </button>
                </div>
                <CatalogTools
                  from={
                    inventoryTab === "skins"
                      ? skinFilters.from
                      : marketFilters.from
                  }
                  to={
                    inventoryTab === "skins" ? skinFilters.to : marketFilters.to
                  }
                  onFrom={(value) => {
                    if (inventoryTab === "skins")
                      setSkinFilters((s) => ({ ...s, from: value }));
                    else setMarketFilters((s) => ({ ...s, from: value }));
                    setPage(0);
                  }}
                  onTo={(value) => {
                    if (inventoryTab === "skins")
                      setSkinFilters((s) => ({ ...s, to: value }));
                    else setMarketFilters((s) => ({ ...s, to: value }));
                    setPage(0);
                  }}
                  ascending={
                    inventoryTab === "skins"
                      ? skinFilters.ascending
                      : marketFilters.ascending
                  }
                  onSort={() => {
                    if (inventoryTab === "skins")
                      setSkinFilters((s) => ({
                        ...s,
                        ascending: !s.ascending,
                      }));
                    else
                      setMarketFilters((s) => ({
                        ...s,
                        ascending: !s.ascending,
                      }));
                    setPage(0);
                  }}
                  budgetTier={
                    inventoryTab === "market" ? marketBudgetTier : undefined
                  }
                  onBudgetTier={
                    inventoryTab === "market"
                      ? (tier) => {
                          setMarketBudgetTier((current) =>
                            current === tier ? null : tier,
                          );
                          setPage(0);
                        }
                      : undefined
                  }
                />
                {inventoryTab === "market" && (
                  <div className="market-tools">
                    <span>
                      {Object.values(cart).reduce(
                        (sum, value) => sum + value,
                        0,
                      )}{" "}
                      items selected
                    </span>
                    <button
                      onClick={() => setModal("cart")}
                      aria-label="Open shopping cart"
                    >
                      <ShoppingCart />
                      <b>
                        {Object.values(cart).reduce(
                          (sum, value) => sum + value,
                          0,
                        )}
                      </b>
                    </button>
                  </div>
                )}
                <div className="skin-grid">
                  {inventoryTab === "skins" ? (
                    owned.length === 0 ? (
                      <div className="inventory-empty">
                        <Mark />
                        <b>{t.empty}</b>
                        <span>{t.emptySub}</span>
                      </div>
                    ) : (
                      owned.map(({ instance, skin }) => (
                        <SkinCard
                          key={instance}
                          skin={skin}
                          selected={source.includes(instance)}
                          onClick={() => {
                            if (!rolling)
                              setSource((x) =>
                                x.includes(instance)
                                  ? x.filter((id) => id !== instance)
                                  : [...x, instance],
                              );
                          }}
                        />
                      ))
                    )
                  ) : (
                    marketSkins.slice(page * 12, page * 12 + 12).map((s) => (
                      <MarketCard
                        key={`market-${s.id}`}
                        skin={s}
                        quantity={cart[s.id] ?? 0}
                        onChange={(value) =>
                          setCart((current) => ({
                            ...current,
                            [s.id]: value,
                          }))
                        }
                      />
                    ))
                  )}
                </div>
                <div className="pager">
                  <button
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {page + 1} /{" "}
                    {Math.max(1, Math.ceil(marketSkins.length / 12))}
                  </span>
                  <button
                    disabled={(page + 1) * 12 >= marketSkins.length}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </section>
              <section className="catalog-panel">
                <div className="catalog-head">
                  <h2 className="section-tab-title">
                    <ShoppingBag aria-hidden="true" /> {t.shop}
                  </h2>
                  <label>
                    <Search />
                    <input
                      placeholder="Search"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setCatalogPage(0);
                      }}
                    />
                  </label>
                  <CatalogTools
                    from={shopFilters.from}
                    to={shopFilters.to}
                    onFrom={(value) => {
                      setShopFilters((s) => ({ ...s, from: value }));
                      setCatalogPage(0);
                    }}
                    onTo={(value) => {
                      setShopFilters((s) => ({ ...s, to: value }));
                      setCatalogPage(0);
                    }}
                    ascending={shopFilters.ascending}
                    onSort={() => {
                      setShopFilters((s) => ({
                        ...s,
                        ascending: !s.ascending,
                      }));
                      setCatalogPage(0);
                    }}
                  />
                </div>
                {catalogStatus === "fallback" && (
                  <div className="catalog-notice" role="status">
                    Offline catalog active — core skins remain available.
                  </div>
                )}
                <div className="skin-grid">
                  {catalog
                    .slice(catalogPage * 12, catalogPage * 12 + 12)
                    .map((s) => (
                      <SkinCard
                        key={s.id}
                        skin={s}
                        selected={target?.id === s.id}
                        onClick={() => {
                          if (!rolling) setTarget(s);
                        }}
                      />
                    ))}
                </div>
                <div className="pager">
                  <button
                    disabled={catalogPage === 0}
                    onClick={() => setCatalogPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft />
                  </button>
                  <span>
                    {catalogPage + 1} /{" "}
                    {Math.max(1, Math.ceil(catalog.length / 12))}
                  </span>
                  <button
                    disabled={(catalogPage + 1) * 12 >= catalog.length}
                    onClick={() => setCatalogPage((p) => p + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </section>
            </div>
          </>
        )}
        <footer>
          <div>
            <Mark />
            <b>SKINS UPGRADER</b>
          </div>
          <a
            className="telegram-contact"
            href="https://t.me/tbabirov"
            target="_blank"
            rel="noreferrer"
            aria-label="Open Telegram chat with tbabirov"
          >
            <Send />
            <span>@tbabirov</span>
          </a>
        </footer>
      </div>
      {modal === "topup" && (
        <TopupModal
          state={state}
          setState={setState}
          operationLock={operationLock}
          setOperationLock={setOperationLock}
          onClose={() => setModal(null)}
        />
      )}{" "}
      {modal === "profile" && (
        <ProfileModal
          state={state}
          setState={setState}
          allSkins={allSkins}
          onClose={() => setModal(null)}
        />
      )}{" "}
      {modal === "cart" && (
        <CartModal
          cart={cart}
          skins={allSkins}
          state={state}
          setState={setState}
          operationLock={operationLock}
          setOperationLock={setOperationLock}
          onChange={(id, value) =>
            setCart((current) => ({ ...current, [id]: value }))
          }
          onClose={() => setModal(null)}
        />
      )}{" "}
      {quickSettingsOpen && (
        <QuickSettingsModal
          settings={quickSettings}
          onChange={saveQuickSettings}
          onClose={() => setQuickSettingsOpen(false)}
        />
      )}
      {ready && !state.nickname && (
        <NicknameModal
          onSave={(nickname) => setState((s) => ({ ...s, nickname }))}
        />
      )}
    </main>
  );
}
