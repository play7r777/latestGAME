"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bodies, Body, Composite, Engine } from "matter-js";
import { CircleDollarSign, Gauge, History } from "lucide-react";
import {
  MAX_BALANCE,
  PLINKO_MULTIPLIERS,
  PLINKO_ROWS,
  createPlinkoPath,
  plinkoMultiplier,
  plinkoSlotFromPath,
  type PlinkoRisk,
  type PlinkoStep,
} from "@/lib/game-logic";
import { money, secureRandomValue, type GameState } from "@/lib/game-model";
import { playArcadeStart, playUpgradeResult } from "@/lib/game-audio";

type Props = {
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
  operationLock: boolean;
  setOperationLock: React.Dispatch<React.SetStateAction<boolean>>;
  sound: boolean;
};

type DropResult = {
  id: string;
  slot: number;
  multiplier: number;
  risk: PlinkoRisk;
  payout: number;
};
type ActiveBall = {
  id: string;
  risk: PlinkoRisk;
  wager: number;
  launchedAt: number;
  seed: number;
  path: PlinkoStep[];
  targetSlot: number;
};
const risks: PlinkoRisk[] = ["low", "medium", "high"];
const DROP_DURATION = 7000;

function Ball({
  ball,
  boardRef,
  onLanded,
}: {
  ball: ActiveBall;
  boardRef: React.RefObject<HTMLDivElement | null>;
  onLanded: (ball: ActiveBall, slot: number) => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current;
    const board = boardRef.current;
    if (!element || !board) return;

    const width = board.clientWidth;
    const height = board.clientHeight;
    const engine = Engine.create({ gravity: { x: 0, y: 1, scale: 0.00148 } });
    engine.positionIterations = 12;
    engine.velocityIterations = 10;
    engine.constraintIterations = 4;

    const pegRadius = Math.max(3, width * 0.0046);
    const ballRadius = Math.max(6.5, width * 0.0105);
    const pegSpacing = width * 0.053;
    const top = height * 0.055;
    const bottom = height * 0.885;
    const rowGap = (bottom - top) / (PLINKO_ROWS - 1);
    const pegs = [];

    for (let row = 0; row < PLINKO_ROWS; row += 1) {
      const count = row + 3;
      const rowWidth = pegSpacing * (count - 1);
      const startX = width / 2 - rowWidth / 2;
      for (let index = 0; index < count; index += 1) {
        const x =
          count === 1 ? width / 2 : startX + (rowWidth * index) / (count - 1);
        pegs.push(
          Bodies.circle(x, top + row * rowGap, pegRadius, {
            isStatic: true,
            restitution: 0.64,
            friction: 0,
            frictionStatic: 0,
            label: "peg",
          }),
        );
      }
    }

    const body = Bodies.circle(
      width / 2 + (ball.seed - 0.5) * pegSpacing * 0.36,
      height * 0.018,
      ballRadius,
      {
        restitution: 0.58,
        friction: 0.001,
        frictionStatic: 0,
        frictionAir: 0.0018,
        density: 0.0032,
        slop: 0.006,
        label: "ball",
      },
    );
    Body.setVelocity(body, { x: (ball.seed - 0.5) * 0.5, y: 0.18 });

    const wallBetween = (x1: number, y1: number, x2: number, y2: number) =>
      Bodies.rectangle(
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        Math.hypot(x2 - x1, y2 - y1),
        Math.max(8, width * 0.012),
        {
          isStatic: true,
          restitution: 0.42,
          friction: 0,
          angle: Math.atan2(y2 - y1, x2 - x1),
          label: "rail",
        },
      );
    const topHalfWidth = pegSpacing * 1.45;
    const walls = [
      wallBetween(
        width / 2 - topHalfWidth,
        top - rowGap * 0.55,
        width * 0.012,
        bottom + rowGap * 0.45,
      ),
      wallBetween(
        width / 2 + topHalfWidth,
        top - rowGap * 0.55,
        width * 0.988,
        bottom + rowGap * 0.45,
      ),
    ];
    Composite.add(engine.world, [...pegs, ...walls, body]);

    let frame = 0;
    let last = performance.now();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      onLanded(ball, ball.targetSlot);
    };
    const tick = (now: number) => {
      const delta = Math.min(50, now - last);
      last = now;
      accumulator += delta;
      let steps = 0;
      while (accumulator >= FIXED_STEP && steps < 8) {
        Engine.update(engine, FIXED_STEP);
        accumulator -= FIXED_STEP;
        steps += 1;
      }

      const progress = Math.max(
        0,
        Math.min(1, (body.position.y - top) / (bottom - top)),
      );
      const resolvedRows = Math.min(
        PLINKO_ROWS,
        Math.floor(progress * PLINKO_ROWS),
      );
      const rightSteps = ball.path
        .slice(0, resolvedRows)
        .filter((step) => step === 1).length;
      const branchOffset = rightSteps - resolvedRows / 2;
      const pathX = width / 2 + branchOffset * pegSpacing;
      const correction = Math.max(
        -0.4,
        Math.min(0.4, (pathX - body.position.x) * 0.006),
      );
      Body.setVelocity(body, {
        x: Math.max(-4, Math.min(4, body.velocity.x * 0.985 + correction)),
        y: body.velocity.y,
      });

      element.style.transform = `translate3d(${body.position.x - ballRadius}px,${body.position.y - ballRadius}px,0) rotate(${body.angle}rad)`;
      if (
        body.position.y >= height * 0.925 ||
        now - ball.launchedAt > DROP_DURATION
      )
        finish();
      else frame = requestAnimationFrame(tick);
    };
    const FIXED_STEP = 1000 / 120;
    let accumulator = 0;
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      Composite.clear(engine.world, false);
      Engine.clear(engine);
    };
  }, [ball, boardRef, onLanded]);

  return <span ref={ref} className="plinko-ball" aria-hidden="true" />;
}

export function PlinkoMode({
  state,
  setState,
  operationLock,
  setOperationLock,
  sound,
}: Props) {
  const [bet, setBet] = useState(100);
  const [risk, setRisk] = useState<PlinkoRisk>("medium");
  const [balls, setBalls] = useState<ActiveBall[]>([]);
  const [history, setHistory] = useState<DropResult[]>([]);
  const [hotSlots, setHotSlots] = useState<number[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const balanceRef = useRef(state.balance);
  const pendingRef = useRef(new Map<string, number>());
  const multipliers = PLINKO_MULTIPLIERS[risk];
  const canPlay = bet > 0 && bet <= state.balance && !operationLock;

  useEffect(() => {
    balanceRef.current = state.balance;
  }, [state.balance]);

  useEffect(() => {
    const pending = pendingRef.current;
    return () => {
      const unsettled = [...pending.values()].reduce(
        (sum, payout) => sum + payout,
        0,
      );
      if (unsettled) {
        setState((current) => ({
          ...current,
          balance: Math.min(MAX_BALANCE, current.balance + unsettled),
        }));
      }
      pending.clear();
      setOperationLock(false);
    };
  }, [setOperationLock, setState]);

  const updateBet = (value: number) =>
    setBet(Math.min(balanceRef.current, Math.max(1, Math.floor(value) || 1)));

  const landed = useCallback(
    (ball: ActiveBall, slot: number) => {
      if (!pendingRef.current.has(ball.id)) return;
      const multiplier = plinkoMultiplier(ball.risk, slot);
      const payout = Number((ball.wager * multiplier).toFixed(2));
      const result: DropResult = {
        id: ball.id,
        slot,
        multiplier,
        risk: ball.risk,
        payout,
      };

      pendingRef.current.delete(ball.id);
      setState((current) => ({
        ...current,
        balance: Math.min(MAX_BALANCE, current.balance + payout),
      }));
      setBalls((current) => current.filter((item) => item.id !== ball.id));
      setHistory((current) => [result, ...current].slice(0, 8));
      setHotSlots((current) => [...current, slot]);

      window.setTimeout(() => {
        setHotSlots((current) => {
          const index = current.indexOf(slot);
          return index < 0
            ? current
            : current.filter((_, itemIndex) => itemIndex !== index);
        });
      }, 420);

      playUpgradeResult(sound, payout > ball.wager);
    },
    [setState, sound],
  );

  const drop = () => {
    const wager = Math.floor(bet);
    if (wager < 1 || wager > balanceRef.current) return;

    const path = createPlinkoPath(secureRandomValue);
    const ball: ActiveBall = {
      id: crypto.randomUUID(),
      risk,
      wager,
      launchedAt: performance.now(),
      seed: secureRandomValue(),
      path,
      targetSlot: plinkoSlotFromPath(path),
    };

    balanceRef.current -= wager;
    pendingRef.current.set(ball.id, wager);
    setState((current) => ({ ...current, balance: current.balance - wager }));
    setBalls((current) => [...current, ball]);
    playArcadeStart(sound, "plinko", DROP_DURATION);
  };

  return (
    <div className="plinko-mode">
      <div className="wordmark">
        <span className="mark" aria-hidden="true">
          <i />
          <i />
        </span>
        <b>PLINKO</b>
      </div>
      <section className="plinko-layout">
        <div className="plinko-game-card">
          <div className="plinko-intro">
            <div>
              <span>16 ROWS · UNLIMITED DROPS</span>
              <h1>DROP. BOUNCE. WIN.</h1>
            </div>
            <p aria-live="polite">
              {balls.length
                ? `${balls.length} BALL${balls.length === 1 ? "" : "S"} IN PLAY`
                : "READY TO DROP"}
            </p>
          </div>
          <div
            ref={boardRef}
            className="plinko-board"
            aria-label={`Plinko board, ${risk} risk`}
          >
            <div className="plinko-drop-zone" aria-hidden="true">
              <i />
            </div>
            <div className="plinko-pegs" aria-hidden="true">
              {Array.from({ length: PLINKO_ROWS }, (_, row) => (
                <div
                  className="plinko-row"
                  key={row}
                  style={{ "--row": row } as React.CSSProperties}
                >
                  {Array.from({ length: row + 3 }, (_, peg) => (
                    <i key={peg} />
                  ))}
                </div>
              ))}
            </div>
            {balls.map((ball) => (
              <Ball
                key={ball.id}
                ball={ball}
                boardRef={boardRef}
                onLanded={landed}
              />
            ))}
            <div className="plinko-slots">
              {multipliers.map((value, index) => (
                <div
                  key={index}
                  className={`${hotSlots.includes(index) ? "active" : ""} edge-${Math.abs(index - 8)}`}
                >
                  <b>{value}x</b>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="plinko-panel">
          <div className="plinko-panel-heading">
            <Gauge />
            <div>
              <span>RISK PROFILE</span>
              <strong>{risk.toUpperCase()}</strong>
            </div>
          </div>
          <div className="plinko-risk" aria-label="Choose risk level">
            {risks.map((item) => (
              <button
                key={item}
                className={risk === item ? "active" : ""}
                onClick={() => setRisk(item)}
                aria-pressed={risk === item}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="plinko-bet">
            <span>BET AMOUNT</span>
            <div>
              <CircleDollarSign />
              <input
                type="number"
                min="1"
                max={state.balance}
                value={bet}
                onChange={(event) => updateBet(Number(event.target.value))}
              />
            </div>
            <input
              aria-label="Bet amount slider"
              type="range"
              min="1"
              max={Math.max(1, state.balance)}
              value={Math.min(bet, Math.max(1, state.balance))}
              disabled={state.balance < 1}
              onChange={(event) => updateBet(Number(event.target.value))}
            />
          </label>
          <div className="plinko-quick">
            <button onClick={() => updateBet(bet / 2)}>½</button>
            <button onClick={() => updateBet(bet * 2)}>2×</button>
            <button onClick={() => updateBet(state.balance)}>MAX</button>
          </div>
          <div className="plinko-potential">
            <span>EDGE PAYOUT</span>
            <strong>{money(bet * Math.max(...multipliers))}</strong>
          </div>
          <button className="plinko-drop" disabled={!canPlay} onClick={drop}>
            DROP BALL{" "}
            <small>
              {balls.length ? `${balls.length} ACTIVE` : "NO COOLDOWN"}
            </small>
          </button>
          <div className="plinko-history">
            <div>
              <History />
              <span>RECENT DROPS</span>
            </div>
            {history.length ? (
              <ul>
                {history.map((item) => (
                  <li key={item.id}>
                    <span>{item.risk}</span>
                    <b>{item.multiplier}x</b>
                    <strong>{money(item.payout)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Your drops will appear here.</p>
            )}
          </div>
        </aside>
      </section>
    </div>
  );
}
