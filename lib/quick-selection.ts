export type QuickSelectionSettings = {
  multipliers: [number, number, number];
  percentages: [number, number, number];
};

export const DEFAULT_QUICK_SELECTION: QuickSelectionSettings = {
  multipliers: [2, 4, 8],
  percentages: [35, 55, 75],
};

const normalizeValue = (
  value: unknown,
  fallback: number,
  minimum: number,
  maximum: number,
) => {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.round(Math.min(maximum, Math.max(minimum, numeric)) * 100) / 100;
};

export function createDefaultQuickSelection(): QuickSelectionSettings {
  return {
    multipliers: [...DEFAULT_QUICK_SELECTION.multipliers],
    percentages: [...DEFAULT_QUICK_SELECTION.percentages],
  };
}

export function normalizeQuickSelection(
  value: unknown,
): QuickSelectionSettings {
  const source =
    value && typeof value === "object"
      ? (value as Partial<QuickSelectionSettings>)
      : {};
  const multipliers = Array.isArray(source.multipliers)
    ? source.multipliers
    : [];
  const percentages = Array.isArray(source.percentages)
    ? source.percentages
    : [];

  return {
    multipliers: DEFAULT_QUICK_SELECTION.multipliers.map((fallback, index) =>
      normalizeValue(multipliers[index], fallback, 1.01, 1000),
    ) as [number, number, number],
    percentages: DEFAULT_QUICK_SELECTION.percentages.map((fallback, index) =>
      normalizeValue(percentages[index], fallback, 0.01, 99.99),
    ) as [number, number, number],
  };
}
