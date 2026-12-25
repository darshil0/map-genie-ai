/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Place } from "../types";
import { BarChart3, Sparkles, Map, ChevronDown, ChevronUp, Route } from "lucide-react";
import { formatDistance, hasValidCoordinates } from "../utils/route";

interface ItineraryAnalyticsProps {
  places: Place[];
  totalDistanceKm?: number | null;
}

const CATEGORY_COLORS: Record<string, { text: string; bar: string }> = {
  cafe: { text: "text-indigo-700", bar: "bg-indigo-600" },
  restaurant: { text: "text-rose-700", bar: "bg-rose-600" },
  museum: { text: "text-purple-700", bar: "bg-purple-600" },
  temple: { text: "text-amber-800", bar: "bg-amber-600" },
  park: { text: "text-emerald-800", bar: "bg-emerald-600" },
  "scenic-overlook": { text: "text-sky-800", bar: "bg-sky-600" },
  historic: { text: "text-yellow-800", bar: "bg-yellow-600" },
  custom: { text: "text-slate-700", bar: "bg-slate-600" },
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
    <div className="rounded-2xl bg-white border border-[var(--border)] shadow-sm select-none overflow-hidden">
      {/* Collapsible Header */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
        className="w-full flex items-center justify-between px-3 py-2.5 hover:bg-[var(--surface2)]/70 transition-colors cursor-pointer text-left"
      >
        <span className="text-[10px] uppercase font-bold font-mono tracking-wider text-indigo-700 flex items-center gap-1.5 min-w-0">
          <BarChart3 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>Itinerary Summary</span>
        </span>
        <span className="flex items-center gap-2 text-[10px] font-mono font-semibold text-[var(--text-muted)] shrink-0">
          <span>
            {totalSpots} {totalSpots === 1 ? "stop" : "stops"}
            {totalDistanceKm !== null ? ` · ${formatDistance(totalDistanceKm)}` : ""}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          )}
        </span>
      </button>

      {isExpanded && (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--border)] space-y-3">
          {/* KPI Summary Widgets */}
          <div className="grid grid-cols-2 gap-2 text-left">
            <div className="p-2 bg-[var(--surface2)] rounded-xl border border-[var(--border)] space-y-0.5">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] font-mono font-semibold">
                Total Stops
              </span>
              <div className="flex items-baseline gap-1">
                <span className="text-lg font-display font-bold text-[var(--text)] leading-tight">
                  {totalSpots}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] font-medium">
                  places
                </span>
              </div>
            </div>

            <div className="p-2 bg-[var(--surface2)] rounded-xl border border-[var(--border)] space-y-0.5 truncate">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] font-mono font-semibold">
                Top Category
              </span>
              <div className="flex items-center gap-1 mt-0.5 font-sans">
                <Sparkles className="w-3 h-3 text-indigo-600 shrink-0" />
                <span className="text-xs font-bold text-[var(--text)] truncate">
                  {primaryVibe}
                </span>
              </div>
            </div>
          </div>

          {totalDistanceKm !== null && (
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-[10px] font-mono text-teal-900">
              <span className="flex items-center gap-1.5 font-semibold">
                <Route className="w-3.5 h-3.5 text-teal-700" />
                <span>Est. Straight-Line Route</span>
              </span>
              <span className="font-bold">{formatDistance(totalDistanceKm)}</span>
            </div>
          )}

          {/* Category Distribution */}
          <div className="space-y-1.5 text-left">
            <span className="text-[9px] uppercase tracking-wider font-mono font-semibold text-[var(--text-muted)]">
              Category Breakdown
            </span>
            <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-1">
              {sortedCategories.map(([catKey, count]) => {
                const percentage = totalSpots > 0 ? (count / totalSpots) * 100 : 0;
                const style = CATEGORY_COLORS[catKey] || CATEGORY_COLORS.custom;

                return (
                  <div key={catKey} className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[var(--text-muted)] w-4 text-right font-semibold">
                          {count}x
                        </span>
                        <span className={`font-bold ${style.text}`}>
                          {CATEGORY_LABEL[catKey] || catKey}
                        </span>
                      </span>
                      <span className="text-[var(--text-muted)] text-[9px] font-semibold">
                        {Math.round(percentage)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ease-out ${style.bar}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Geocode Resolution Rate */}
          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-[9px] font-mono text-[var(--text-muted)]">
            <span className="flex items-center gap-1 font-semibold">
              <Map className="w-3.5 h-3.5 text-indigo-600" />
              <span>Mapped Stops</span>
            </span>
            <span
              className={
                geocodeRate === 100
                  ? "text-emerald-700 font-bold"
                  : "text-indigo-700 font-bold"
              }
            >
              {geocodeRate}% resolved ({geocodedCount}/{totalSpots})
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
