/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Loader2, Mic, MicOff, Search, AlertCircle } from "lucide-react";
import MapContainer from "./MapContainer";
import { Place, MapLocation, MapStyleId } from "../../types";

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
  mapStyle: MapStyleId;
  onMapStyleChange: (style: MapStyleId) => void;
  isPinMode: boolean;
  onTogglePinMode: () => void;
  onMapPinClick: (lat: number, lng: number) => void;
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
  mapStyle,
  onMapStyleChange,
  isPinMode,
  onTogglePinMode,
  onMapPinClick,
}: MapPanelProps) {
  const isMapMicActive = isListening && listeningTarget === "map";

  return (
    <main
      id="center-spatial-panel-column"
      className={`flex-1 h-full relative flex-col min-w-0 ${
        mobileActiveTab === "map" ? "flex" : "hidden lg:flex"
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
        mapStyle={mapStyle}
        onMapStyleChange={onMapStyleChange}
        isPinMode={isPinMode}
        onTogglePinMode={onTogglePinMode}
        onMapPinClick={onMapPinClick}
      />

      {/* Floating Map Location Search Bar — clears mobile zoom controls and bottom nav */}
      <div className="absolute bottom-5 left-3 right-14 sm:inset-x-4 max-w-md mx-auto z-30 space-y-2 pointer-events-none">
        {mapSearchError && (
          <div
            role="status"
            className="pointer-events-auto mx-auto w-fit max-w-full flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium shadow-[var(--shadow-md)]"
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
          className="pointer-events-auto w-full bg-[var(--surface-blur)] backdrop-blur-md border border-[var(--border)] rounded-2xl p-1.5 flex items-center gap-1.5 shadow-[var(--shadow-lg)]"
        >
          <button
            onClick={() => toggleListening("map")}
            type="button"
            aria-label={
              isMapMicActive ? "Stop voice search" : "Speak a place to locate"
            }
            aria-pressed={isMapMicActive}
            className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-center shrink-0 ${
              isMapMicActive
                ? "bg-[var(--danger)] border-[var(--danger)] text-white"
                : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)]"
            }`}
            title={
              isMapMicActive ? "Stop voice search" : "Speak a place to locate"
            }
          >
            {isMapMicActive ? (
              <Mic className="w-4 h-4" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
          </button>

          <div className="flex-1 relative min-w-0">
            <input
              type="text"
              disabled={isSearchingMap}
              value={mapSearchQuery}
              onChange={(e) => setMapSearchQuery(e.target.value)}
              placeholder={
                isMapMicActive
                  ? "Listening for a place..."
                  : "Jump to a city or address..."
              }
              aria-label="Search map location"
              className="w-full bg-[var(--bg)] border border-[var(--border)] text-xs py-2.5 pl-3 pr-10 rounded-xl focus:border-[var(--accent2)] transition-colors placeholder:text-[var(--text-muted)]/80 disabled:opacity-50 text-[var(--text)] font-medium"
            />
            <button
              type="submit"
              disabled={isSearchingMap || !mapSearchQuery.trim()}
              aria-label="Locate place on map"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white disabled:opacity-40 disabled:bg-transparent disabled:text-[var(--text-muted)] transition-colors cursor-pointer"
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
