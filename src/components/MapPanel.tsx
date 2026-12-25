/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Loader2, Mic, MicOff, Search, AlertCircle } from "lucide-react";
import MapContainer from "./MapContainer";
import { Place, MapLocation } from "../types";

interface MapPanelProps {
  mobileActiveTab: string;
  filteredPlaces: Place[];
  activePlaceId: string | null;
  hoveredPlaceId: string | null;
  handleCardClick: (place: Place) => void;
  setHoveredPlaceId: (id: string | null) => void;
  currentLocation: MapLocation | null;
  showRouteLines: boolean;
  showGridLines: boolean;
  toggleListening: (target: "map" | "chat") => void;
  isListening: boolean;
  listeningTarget: "map" | "chat" | null;
  mapSearchQuery: string;
  setMapSearchQuery: (val: string) => void;
  isSearchingMap: boolean;
  mapSearchError: string | null;
  handleMapSearch: () => void;
}

export default function MapPanel({
  mobileActiveTab,
  filteredPlaces,
  activePlaceId,
  hoveredPlaceId,
  handleCardClick,
  setHoveredPlaceId,
  currentLocation,
  showRouteLines,
  showGridLines,
  toggleListening,
  isListening,
  listeningTarget,
  mapSearchQuery,
  setMapSearchQuery,
  isSearchingMap,
  mapSearchError,
  handleMapSearch,
}: MapPanelProps) {
  const isMapMicActive = isListening && listeningTarget === "map";

  return (
    <main
      id="center-spatial-panel-column"
      className={`flex-1 h-full relative flex flex-col ${
        mobileActiveTab === "map"
          ? "flex h-[calc(100vh-64px)]"
          : "hidden lg:flex"
      }`}
    >
      <MapContainer
        places={filteredPlaces}
        activePlaceId={activePlaceId}
        hoveredPlaceId={hoveredPlaceId}
        onPlaceClick={handleCardClick}
        onPlaceHover={setHoveredPlaceId}
        centerLocation={currentLocation}
        showRouteLines={showRouteLines}
        showGridLines={showGridLines}
      />

      {/* FLOATING MAP PLACE SEARCH BAR */}
      <div className="absolute bottom-6 inset-x-4 max-w-md mx-auto z-30 select-none pb-4 md:pb-0 space-y-1.5">
        {mapSearchError && (
          <div
            role="status"
            className="mx-auto w-fit max-w-full flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-mono font-bold shadow-md"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{mapSearchError}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleMapSearch();
          }}
          className="w-full bg-[var(--surface-blur)] backdrop-blur-md border border-[var(--border)] rounded-2xl p-2 flex items-center gap-2 shadow-xl"
        >
          <button
            onClick={() => toggleListening("map")}
            type="button"
            className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center shrink-0 ${
              isMapMicActive
                ? "bg-rose-600 border-rose-500 text-white shadow-lg animate-pulse"
                : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-indigo-600 hover:border-indigo-300"
            }`}
            title={
              isMapMicActive ? "Stop voice search" : "Speak a place to locate"
            }
          >
            {isMapMicActive ? (
              <Mic className="w-4 h-4 animate-bounce" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
          </button>

          <div className="flex-1 relative">
            <input
              type="text"
              disabled={isSearchingMap}
              value={mapSearchQuery}
              onChange={(e) => setMapSearchQuery(e.target.value)}
              placeholder={
                isMapMicActive
                  ? "Listening for a place..."
                  : "Jump to a place or address..."
              }
              aria-label="Search map location"
              className="w-full bg-[var(--bg)] border border-[var(--border)] text-xs py-2.5 pl-3 pr-10 rounded-xl focus:outline-none focus:border-indigo-600 transition-all placeholder:text-[var(--text-muted)] disabled:opacity-50 text-[var(--text)] font-semibold"
            />
            <button
              type="submit"
              disabled={isSearchingMap || !mapSearchQuery.trim()}
              aria-label="Locate place on map"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white disabled:opacity-45 disabled:bg-transparent disabled:text-slate-500 transition-all cursor-pointer"
            >
              {isSearchingMap ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
