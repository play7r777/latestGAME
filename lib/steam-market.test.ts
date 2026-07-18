import { describe, expect, it } from "vitest";
import {
  FALLBACK_STEAM_USD_TO_UAH,
  POINTS_PER_UAH,
  uahToPoints,
  usdToPoints,
} from "./steam-market";

describe("UAH economy conversion", () => {
  it("always prices an item at its CS2 UAH value times 1.5", () => {
    expect(POINTS_PER_UAH).toBe(1.5);
    expect(uahToPoints(500)).toBe(750);
  });

  it("converts Steam USD prices through the Steam UAH rate before applying points", () => {
    expect(usdToPoints(10)).toBe(
      Number((10 * FALLBACK_STEAM_USD_TO_UAH * 1.5).toFixed(2)),
    );
  });
});
