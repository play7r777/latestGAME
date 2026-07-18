import { describe, expect, it } from "vitest";
import {
  createDefaultQuickSelection,
  normalizeQuickSelection,
} from "./quick-selection";

describe("quick selection settings", () => {
  it("returns independent default groups", () => {
    const first = createDefaultQuickSelection();
    const second = createDefaultQuickSelection();
    first.multipliers[0] = 12;
    expect(second).toEqual({
      multipliers: [2, 4, 8],
      percentages: [35, 55, 75],
    });
  });

  it("keeps valid custom values and rounds them", () => {
    expect(
      normalizeQuickSelection({
        multipliers: [3, 6.666, 12],
        percentages: [20, 42.424, 80],
      }),
    ).toEqual({
      multipliers: [3, 6.67, 12],
      percentages: [20, 42.42, 80],
    });
  });

  it("restores invalid entries and clamps unsafe values", () => {
    expect(
      normalizeQuickSelection({
        multipliers: ["nope", 1, 5000],
        percentages: [Number.NaN, -5, 120],
      }),
    ).toEqual({
      multipliers: [2, 1.01, 1000],
      percentages: [35, 0.01, 99.99],
    });
  });
});
