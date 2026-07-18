import { describe, expect, it } from "vitest";
import {
  claimCoinSlot,
  CLICK_REWARD,
  COIN_SLOT_DURATION,
  COIN_SLOT_VALUE,
  getCoinFarmStatus,
} from "./coin-farm";

describe("renewable coin farm", () => {
  const cycleStartedAt = 1_000_000;
  const emptyFarm = { readySlots: 0, cycleStartedAt };

  it("awards 0.1 points for each click", () => {
    expect(CLICK_REWARD).toBe(0.1);
  });

  it("fills one charge every 45 seconds", () => {
    expect(COIN_SLOT_DURATION).toBe(45_000);
    expect(COIN_SLOT_VALUE).toBe(150);
    expect(
      getCoinFarmStatus(emptyFarm, cycleStartedAt + COIN_SLOT_DURATION - 1)
        .readySlots,
    ).toBe(0);
    expect(
      getCoinFarmStatus(emptyFarm, cycleStartedAt + COIN_SLOT_DURATION)
        .readySlots,
    ).toBe(1);
    expect(
      getCoinFarmStatus(emptyFarm, cycleStartedAt + COIN_SLOT_DURATION * 2)
        .readySlots,
    ).toBe(2);
  });

  it("caps accumulation at three charges", () => {
    const status = getCoinFarmStatus(
      emptyFarm,
      cycleStartedAt + COIN_SLOT_DURATION * 20,
    );
    expect(status.readySlots).toBe(3);
    expect(status.isFull).toBe(true);
  });

  it("claims exactly one charge at a time", () => {
    const fullFarm = { readySlots: 3, cycleStartedAt };
    const result = claimCoinSlot(
      fullFarm,
      cycleStartedAt + COIN_SLOT_DURATION * 3,
    );
    expect(result.reward).toBe(COIN_SLOT_VALUE);
    expect(result.farm.readySlots).toBe(2);
  });

  it("restarts a full 45-second cycle after claiming from a full queue", () => {
    const claimTime = cycleStartedAt + COIN_SLOT_DURATION * 3;
    const result = claimCoinSlot({ readySlots: 3, cycleStartedAt }, claimTime);
    expect(
      getCoinFarmStatus(result.farm, claimTime + COIN_SLOT_DURATION - 1)
        .readySlots,
    ).toBe(2);
    expect(
      getCoinFarmStatus(result.farm, claimTime + COIN_SLOT_DURATION).readySlots,
    ).toBe(3);
  });

  it("keeps existing cycle progress when claiming before full", () => {
    const halfway = cycleStartedAt + COIN_SLOT_DURATION / 2;
    const result = claimCoinSlot({ readySlots: 1, cycleStartedAt }, halfway);
    expect(result.farm.cycleStartedAt).toBe(cycleStartedAt);
    expect(getCoinFarmStatus(result.farm, halfway).activeProgress).toBe(0.5);
  });
});
