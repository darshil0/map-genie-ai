/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Place } from "../../types";
import { BarChart3, ChevronDown, ChevronUp, Map, Route } from "lucide-react";
import { formatDistance, hasValidCoordinates } from "../../utils/route";

interface ItineraryAnalyticsProps {
  places: Place[];
  totalDistanceKm?: number | null;
}

const CATEGORY_COLORS: Record<string, { bar: string }> = {
  cafe: { bar: "bg-indigo-600" },
  restaurant: { bar: "bg-rose-600" },
  museum: { bar: "bg-purple-600" },
  temple: { bar: "bg-amber-600" },
  park: { bar: "bg-emerald-600" },
  "scenic-overlook": { bar: "bg-sky-600" },
  historic: { bar: "bg-yellow-600" },
  custom: { bar: "bg-slate-600" },
};

const CATEGORY_LABEL: Record<string, string> = {
  cafe: "Cafe",
  restaurant: "Dining",
  museum: "Museum",
  temple: "Temple",
  park: "Park",
  "scenic-overlook": "Overlook",
  historic: "Historic",
  custom: "Custom",
};

export default function ItineraryAnalytics({
  places,
  totalDistanceKm = null,
}: ItineraryAnalyticsProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (places.length === 0) return null;

  const totalSpots = places.length;

  const geocodedCount = places.filter(
    (p) =>
      p.geocodingStatus === "success" &&
      hasValidCoordinates(p.latitude, p.longitude),
  ).length;
  const geocodeRate = Math.round((geocodedCount / totalSpots) * 100);

  const catDistribution: Record<string, number> = {};
  places.forEach((place) => {
    const cat = place.category || "custom";
    catDistribution[cat] = (catDistribution[cat] || 0) + 1;
  });

  const sortedCategories = Object.entries(catDistribution).sort(
    (a, b) => b[1] - a[1],
  );
  const primaryVibe =
    sortedCategories.length > 0
      ? CATEGORY_LABEL[sortedCategories[0][0]] || sortedCategories[0][0]
      : "Mixed";

  return (
    <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] select-none overflow-hidden">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-[var(--bg)] transition-colors cursor-pointer text-left"
      >
        <span className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 min-w-0">
          <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="truncate">Itinerary summary</span>
        </span>
        <span className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--text-muted)] shrink-0">
          <span>
            {totalSpots} {totalSpots === 1 ? "stop" : "stops"}
            {totalDistanceKm !== null
              ? ` · ${formatDistance(totalDistanceKm)}`
              : ""}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-[var(--border)] text-left">
          {/* Primary KPIs separated by hairlines */}
          <div className="grid grid-cols-2 divide-x divide-[var(--border)]">
            <div className="px-3 py-2.5">
              <span className="text-[11px] text-[var(--text-muted)] block">
                Total stops
              </span>
              <span className="font-display font-bold text-lg text-[var(--text)] tabular-nums leading-tight">
                {totalSpots}
              </span>
            </div>

            <div className="px-3 py-2.5 min-w-0">
              <span className="text-[11px] text-[var(--text-muted)] block">
                Top category
              </span>
              <span className="text-sm font-semibold text-[var(--text)] truncate block leading-6">
                {primaryVibe}
              </span>
            </div>
          </div>

          {totalDistanceKm !== null && (
            <div className="px-3 py-2 border-t border-[var(--border)] flex items-center justify-between gap-2 text-xs text-[var(--text)]">
              <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                <Route className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                <span>Est. straight-line distance</span>
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--accent)]">
                {formatDistance(totalDistanceKm)}
              </span>
            </div>
          )}

          {/* Category Breakdown */}
          <div className="px-3 py-2.5 border-t border-[var(--border)] space-y-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)] block">
              Category breakdown
            </span>
            <div className="space-y-1.5 max-h-[116px] overflow-y-auto panel-scroll pr-1">
              {sortedCategories.map(([catKey, count]) => {
                const percentage =
                  totalSpots > 0 ? (count / totalSpots) * 100 : 0;
                const style = CATEGORY_COLORS[catKey] || CATEGORY_COLORS.custom;

                return (
                  <div key={catKey} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="font-sans font-medium text-[var(--text)]">
                        {CATEGORY_LABEL[catKey] || catKey}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {count} ({Math.round(percentage)}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[var(--surface2)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Geocode Resolution Rate */}
          <div className="px-3 py-2 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5">
              <Map className="w-3.5 h-3.5 text-[var(--accent2)] shrink-0" />
              <span>Mapped stops</span>
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                geocodeRate === 100
                  ? "text-[var(--accent)]"
                  : "text-[var(--accent2)]"
              }`}
            >
              {geocodeRate}% ({geocodedCount}/{totalSpots})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
