/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, Wallet } from "lucide-react";
import { BudgetCurrency, Place, TripBudget } from "../../types";
import {
  DEFAULT_TRIP_BUDGET,
  STORAGE_KEYS,
  normalizeTripBudget,
  safeGetStorageItem,
  safeJsonParse,
  safeSetStorageItem,
} from "../../utils/storage";

interface BudgetCalculatorProps {
  places: Place[];
}

const CURRENCY_META: Record<
  BudgetCurrency,
  { symbol: string; label: string; rateFromUsd: number }
> = {
  USD: { symbol: "$", label: "USD ($)", rateFromUsd: 1 },
  EUR: { symbol: "€", label: "EUR (€)", rateFromUsd: 0.92 },
  GBP: { symbol: "£", label: "GBP (£)", rateFromUsd: 0.79 },
  JPY: { symbol: "¥", label: "JPY (¥)", rateFromUsd: 155 },
};

const ACTIVITY_USD_BY_CATEGORY: Record<string, number> = {
  museum: 22,
  temple: 8,
  historic: 18,
  "scenic-overlook": 5,
  park: 0,
  cafe: 0,
  restaurant: 0,
  custom: 15,
};

function formatMoney(amount: number, currency: BudgetCurrency): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(Math.round(amount));
  } catch {
    return `${CURRENCY_META[currency].symbol}${Math.round(amount).toLocaleString()}`;
  }
}

function parseInputNumber(raw: string, min: number, max: number): number {
  if (raw.trim() === "") return min;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export default function BudgetCalculator({ places }: BudgetCalculatorProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [budget, setBudget] = useState<TripBudget>(() => {
    const parsed = safeJsonParse(safeGetStorageItem(STORAGE_KEYS.budget));
    return normalizeTripBudget(parsed);
  });

  useEffect(() => {
    safeSetStorageItem(STORAGE_KEYS.budget, JSON.stringify(budget));
  }, [budget]);

  const nights = Math.max(0, budget.days - 1);
  const accommodationTotal = budget.accommodationPerNight * nights;
  const diningTotal = budget.diningPerPersonDay * budget.days * budget.travelers;
  const activitiesTotal = budget.activitiesPerPerson * budget.travelers;
  const totalEstimated = accommodationTotal + diningTotal + activitiesTotal;
  const perPerson = totalEstimated / budget.travelers;
  const perDay = totalEstimated / budget.days;

  const pct = (part: number) =>
    totalEstimated > 0 ? Math.round((part / totalEstimated) * 100) : 0;
  const accPct = pct(accommodationTotal);
  const dinPct = pct(diningTotal);
  const actPct = totalEstimated > 0 ? Math.max(0, 100 - accPct - dinPct) : 0;

  const currencySymbol = CURRENCY_META[budget.currency].symbol;

  const updateField = <K extends keyof TripBudget>(
    key: K,
    value: TripBudget[K],
  ) => {
    setBudget((prev) => ({ ...prev, [key]: value }));
  };

  const handleEstimateFromStops = () => {
    const rate = CURRENCY_META[budget.currency].rateFromUsd;
    const rawUsd = places.reduce((sum, place) => {
      const fee =
        ACTIVITY_USD_BY_CATEGORY[place.category] ??
        ACTIVITY_USD_BY_CATEGORY.custom;
      return sum + fee;
    }, 0);
    const estimated = Math.round(rawUsd * rate);
    updateField("activitiesPerPerson", estimated);
  };

  const handleReset = () => {
    setBudget({ ...DEFAULT_TRIP_BUDGET });
  };

  return (
    <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] select-none overflow-hidden">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 hover:bg-[var(--bg)] transition-colors cursor-pointer text-left"
      >
        <span className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 min-w-0">
          <Wallet className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="truncate">Trip budget</span>
        </span>
        <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
          <span>{formatMoney(totalEstimated, budget.currency)} est.</span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-[var(--border)] text-left">
          {/* Trip Length, Travelers & Currency */}
          <div className="px-3 py-2.5 grid grid-cols-3 gap-2 border-b border-[var(--border)]">
            <label className="space-y-1">
              <span className="block text-[11px] text-[var(--text-muted)]">
                Days
              </span>
              <input
                type="number"
                min={1}
                max={30}
                value={budget.days}
                onChange={(e) =>
                  updateField("days", parseInputNumber(e.target.value, 1, 30))
                }
                aria-label="Number of trip days"
                className="w-full bg-[var(--bg)] text-xs font-mono tabular-nums px-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] text-[var(--text-muted)]">
                Travelers
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={budget.travelers}
                onChange={(e) =>
                  updateField(
                    "travelers",
                    parseInputNumber(e.target.value, 1, 20),
                  )
                }
                aria-label="Number of travelers"
                className="w-full bg-[var(--bg)] text-xs font-mono tabular-nums px-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)]"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] text-[var(--text-muted)]">
                Currency
              </span>
              <select
                value={budget.currency}
                onChange={(e) =>
                  updateField("currency", e.target.value as BudgetCurrency)
                }
                aria-label="Budget currency"
                className="w-full bg-[var(--bg)] text-xs font-mono px-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] cursor-pointer"
              >
                {(Object.keys(CURRENCY_META) as BudgetCurrency[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Cost Category Inputs separated by subtle hairlines */}
          <div className="divide-y divide-[var(--border)]">
            <div className="px-3 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="budget-accommodation-input"
                  className="text-xs font-medium text-[var(--text)] flex items-center gap-1.5"
                >
                  <span
                    className="inline-block w-2 h-2 rounded-full bg-[var(--accent2)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Accommodation</span>
                </label>
                <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                  per night · {nights} {nights === 1 ? "night" : "nights"}
                </span>
              </div>
              <div className="relative w-28 shrink-0">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[var(--text-muted)]">
                  {currencySymbol}
                </span>
                <input
                  id="budget-accommodation-input"
                  type="number"
                  min={0}
                  max={1000000}
                  value={budget.accommodationPerNight}
                  onChange={(e) =>
                    updateField(
                      "accommodationPerNight",
                      parseInputNumber(e.target.value, 0, 1000000),
                    )
                  }
                  className="w-full bg-[var(--bg)] text-xs font-mono tabular-nums pl-6 pr-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] text-right"
                />
              </div>
            </div>

            <div className="px-3 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="budget-dining-input"
                  className="text-xs font-medium text-[var(--text)] flex items-center gap-1.5"
                >
                  <span
                    className="inline-block w-2 h-2 rounded-full bg-[var(--accent)] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Dining</span>
                </label>
                <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                  per person / day
                </span>
              </div>
              <div className="relative w-28 shrink-0">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[var(--text-muted)]">
                  {currencySymbol}
                </span>
                <input
                  id="budget-dining-input"
                  type="number"
                  min={0}
                  max={1000000}
                  value={budget.diningPerPersonDay}
                  onChange={(e) =>
                    updateField(
                      "diningPerPersonDay",
                      parseInputNumber(e.target.value, 0, 1000000),
                    )
                  }
                  className="w-full bg-[var(--bg)] text-xs font-mono tabular-nums pl-6 pr-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] text-right"
                />
              </div>
            </div>

            <div className="px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor="budget-activities-input"
                    className="text-xs font-medium text-[var(--text)] flex items-center gap-1.5"
                  >
                    <span
                      className="inline-block w-2 h-2 rounded-full bg-slate-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Activities</span>
                  </label>
                  <span className="block text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                    per person total
                  </span>
                </div>
                <div className="relative w-28 shrink-0">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[var(--text-muted)]">
                    {currencySymbol}
                  </span>
                  <input
                    id="budget-activities-input"
                    type="number"
                    min={0}
                    max={1000000}
                    value={budget.activitiesPerPerson}
                    onChange={(e) =>
                      updateField(
                        "activitiesPerPerson",
                        parseInputNumber(e.target.value, 0, 1000000),
                      )
                    }
                    className="w-full bg-[var(--bg)] text-xs font-mono tabular-nums pl-6 pr-2 py-1.5 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] text-right"
                  />
                </div>
              </div>
              {places.length > 0 && (
                <button
                  type="button"
                  onClick={handleEstimateFromStops}
                  className="text-[11px] font-medium text-[var(--accent2)] hover:text-[var(--accent2-hover)] hover:underline transition-colors cursor-pointer"
                >
                  Estimate from {places.length}{" "}
                  {places.length === 1 ? "stop" : "stops"}
                </button>
              )}
            </div>
          </div>

          {/* Breakdown & Total */}
          <div className="px-3 py-2.5 border-t border-[var(--border)] bg-[var(--bg)]/60 space-y-2">
            {totalEstimated > 0 && (
              <div
                className="h-1.5 w-full rounded-full overflow-hidden flex bg-[var(--surface2)]"
                role="img"
                aria-label={`Budget split: ${accPct}% accommodation, ${dinPct}% dining, ${actPct}% activities`}
              >
                {accommodationTotal > 0 && (
                  <div
                    className="h-full bg-[var(--accent2)]"
                    style={{ width: `${accPct}%` }}
                  />
                )}
                {diningTotal > 0 && (
                  <div
                    className="h-full bg-[var(--accent)]"
                    style={{ width: `${dinPct}%` }}
                  />
                )}
                {activitiesTotal > 0 && (
                  <div
                    className="h-full bg-slate-500"
                    style={{ width: `${actPct}%` }}
                  />
                )}
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Estimated total
              </span>
              <span className="font-display font-bold text-lg text-[var(--text)] tabular-nums leading-tight">
                {formatMoney(totalEstimated, budget.currency)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              <span>
                {formatMoney(perDay, budget.currency)}/day
                {budget.travelers > 1
                  ? ` · ${formatMoney(perPerson, budget.currency)}/person`
                  : ""}
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 font-sans font-medium text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                title="Reset budget estimates"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
