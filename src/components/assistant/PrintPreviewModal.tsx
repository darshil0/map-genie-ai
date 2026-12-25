/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from "react";
import { Clock, MapPin, Printer, Route, X } from "lucide-react";
import { MapLocation, Place, TravelMode } from "../../types";
import {
  computeTotalDistanceByDayKm,
  computeTotalDistanceKm,
  estimateTravelMinutes,
  formatDistance,
  formatDuration,
  getPlaceDay,
} from "../../utils/route";
import { getDayColor } from "../../constants/mapStyles";

interface PrintPreviewModalProps {
  places: Place[];
  centerLocation: MapLocation | null;
  travelMode: TravelMode;
  onClose: () => void;
}

export default function PrintPreviewModal({
  places,
  centerLocation,
  travelMode,
  onClose,
}: PrintPreviewModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const dayGroups = new Map<number, Place[]>();
  places.forEach((place) => {
    const day = getPlaceDay(place);
    const list = dayGroups.get(day) ?? [];
    list.push(place);
    dayGroups.set(day, list);
  });
  const sortedDays = Array.from(dayGroups.entries()).sort((a, b) => a[0] - b[0]);

  const totalDistanceKm = computeTotalDistanceByDayKm(places);
  const totalMinutes =
    totalDistanceKm !== null
      ? estimateTravelMinutes(totalDistanceKm, travelMode)
      : null;

  return (
    <div
      className="fixed inset-0 z-[1050] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px] print-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-preview-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-white border border-[var(--border)] shadow-[var(--shadow-lg)] overflow-hidden print-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Non-print modal header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--border)] bg-[var(--bg)] shrink-0 print:hidden select-none">
          <div className="flex items-center gap-2 min-w-0">
            <Printer className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <h2
              id="print-preview-title"
              className="font-display font-bold text-base text-[var(--text)] truncate"
            >
              Printable trip summary
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="p-1.5 rounded-lg hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable body */}
        <div className="flex-1 overflow-y-auto panel-scroll p-6 sm:p-8 text-left space-y-6 bg-white print:overflow-visible print:p-0">
          <header className="border-b border-slate-200 pb-4 space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-teal-700 font-semibold">
              Map Genie Itinerary
            </p>
            <h1 className="font-display font-bold text-2xl text-slate-900 leading-tight">
              {centerLocation?.name || "Travel Itinerary"}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 font-mono tabular-nums pt-1">
              <span>
                {places.length} {places.length === 1 ? "stop" : "stops"}
              </span>
              <span>
                {sortedDays.length}{" "}
                {sortedDays.length === 1 ? "day" : "days"}
              </span>
              {totalDistanceKm !== null && (
                <span className="inline-flex items-center gap-1">
                  <Route className="w-3 h-3 text-teal-700" />
                  {formatDistance(totalDistanceKm)}
                </span>
              )}
              {totalMinutes !== null && (
                <span>
                  ~{formatDuration(totalMinutes)} {travelMode}
                </span>
              )}
            </div>
          </header>

          {sortedDays.map(([day, dayStops]) => {
            const dayDistKm = computeTotalDistanceKm(dayStops);
            const dayMins =
              dayDistKm !== null
                ? estimateTravelMinutes(dayDistKm, travelMode)
                : null;
            const color = getDayColor(day);

            return (
              <section key={day} className="space-y-3 break-inside-avoid-page">
                <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 pb-1.5">
                  <h2 className="font-display font-bold text-base text-slate-900 flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span>Day {day}</span>
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
                    {dayStops.length}{" "}
                    {dayStops.length === 1 ? "stop" : "stops"}
                    {dayDistKm !== null ? ` · ${formatDistance(dayDistKm)}` : ""}
                    {dayMins !== null ? ` · ~${formatDuration(dayMins)}` : ""}
                  </span>
                </div>

                <ol className="divide-y divide-slate-100">
                  {dayStops.map((stop, idx) => (
                    <li
                      key={stop.id}
                      className="py-3 flex items-start gap-3 break-inside-avoid"
                    >
                      <span
                        className="h-5 w-5 rounded-full text-white flex items-center justify-center text-[10px] font-mono tabular-nums font-semibold shrink-0 mt-0.5"
                        style={{ backgroundColor: color }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-display font-bold text-sm text-slate-900">
                            <span className="mr-1.5" aria-hidden="true">
                              {stop.emoji || "📍"}
                            </span>
                            {stop.name}
                          </h3>
                          {stop.timeSlot && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-600 font-medium">
                              <Clock className="w-3 h-3" />
                              {stop.timeSlot}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{stop.address}</span>
                        </p>
                        {stop.description && (
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {stop.description}
                          </p>
                        )}
                        {stop.whyMatch && (
                          <p className="text-[11px] text-indigo-800 italic">
                            Note: {stop.whyMatch}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
