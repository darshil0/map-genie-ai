/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Compass, Layers, RotateCcw, Save, Trash2 } from "lucide-react";
import { Place, SavedRoute } from "../../types";
import { US_STATES_DATA } from "../../data/usStatesData";
import OfflineCacheCard from "./OfflineCacheCard";

interface CategoryChip {
  id: string;
  label: string;
  emoji: string;
  color: string;
}

interface ControlPanelProps {
  mobileActiveTab: string;
  resetSession: () => void;
  showRouteLines: boolean;
  setShowRouteLines: (val: boolean) => void;
  showGridLines: boolean;
  setShowGridLines: (val: boolean) => void;
  handleSelectAllFilters: () => void;
  handleClearFilters: () => void;
  selectedCategories: string[];
  toggleCategoryFilter: (catId: string) => void;
  categoryChips: CategoryChip[];
  handleLoadStatePreset: (stateName: string) => void;
  newRouteName: string;
  setNewRouteName: (val: string) => void;
  places: Place[];
  handleSaveCurrentRoute: () => void;
  customSavedRoutes: SavedRoute[];
  handleLoadSavedRoute: (route: SavedRoute) => void;
  handleDeleteSavedRoute: (index: number, e: React.MouseEvent) => void;
  isOnline: boolean;
  cachedTileCount: number | null;
  hasServiceWorker: boolean;
  onRefreshCacheStats: () => void;
  onClearMapTileCache: () => void;
}

export default function ControlPanel({
  mobileActiveTab,
  resetSession,
  showRouteLines,
  setShowRouteLines,
  showGridLines,
  setShowGridLines,
  handleSelectAllFilters,
  handleClearFilters,
  selectedCategories,
  toggleCategoryFilter,
  categoryChips,
  handleLoadStatePreset,
  newRouteName,
  setNewRouteName,
  places,
  handleSaveCurrentRoute,
  customSavedRoutes,
  handleLoadSavedRoute,
  handleDeleteSavedRoute,
  isOnline,
  cachedTileCount,
  hasServiceWorker,
  onRefreshCacheStats,
  onClearMapTileCache,
}: ControlPanelProps) {
  return (
    <aside
      id="left-control-panel-column"
      className={`w-full lg:w-[276px] xl:w-[300px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] flex-col h-full overflow-hidden ${
        mobileActiveTab === "controls" ? "flex" : "hidden lg:flex"
      }`}
    >
      {/* Brand Header */}
      <header className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-[var(--accent)] flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-[15px] text-[var(--text)] leading-tight tracking-tight truncate">
              Map Genie
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
              Layers &amp; saved routes
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetSession}
          title="Reset current session"
          aria-label="Reset current session"
          className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </header>

      {/* Scrollable Controls */}
      <div className="flex-1 overflow-y-auto panel-scroll px-4 py-4 space-y-6 text-left">
        {/* Map Layers */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 select-none">
            <Layers className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Map Layers</span>
          </h2>
          <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] divide-y divide-[var(--border)]">
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs text-[var(--text)] cursor-pointer hover:bg-[var(--surface2)]/70 transition-colors select-none rounded-t-xl">
              <span className="font-medium">Connect route path</span>
              <input
                type="checkbox"
                checked={showRouteLines}
                onChange={(e) => setShowRouteLines(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent2)] cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs text-[var(--text)] cursor-pointer hover:bg-[var(--surface2)]/70 transition-colors select-none rounded-b-xl">
              <span className="font-medium">Coordinate grid</span>
              <input
                type="checkbox"
                checked={showGridLines}
                onChange={(e) => setShowGridLines(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent2)] cursor-pointer shrink-0"
              />
            </label>
          </div>
        </section>

        {/* Category Filters */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 select-none">
            <h2 className="text-xs font-semibold text-[var(--text)]">
              Category Filters
            </h2>
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--text-muted)] shrink-0">
              <button
                type="button"
                onClick={handleSelectAllFilters}
                className="hover:text-[var(--accent2)] transition-colors cursor-pointer whitespace-nowrap"
              >
                All
              </button>
              <span className="text-[var(--border-strong)]" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={handleClearFilters}
                className="hover:text-[var(--danger)] transition-colors cursor-pointer whitespace-nowrap"
              >
                None
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {categoryChips.map((chip) => {
              const isSelected = selectedCategories.includes(chip.id);
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => toggleCategoryFilter(chip.id)}
                  aria-pressed={isSelected}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs border text-left cursor-pointer transition-colors min-w-0 ${
                    isSelected
                      ? `${chip.color} font-medium`
                      : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--bg)] hover:text-[var(--text)]"
                  }`}
                >
                  <span className="text-sm leading-none shrink-0" aria-hidden="true">
                    {chip.emoji}
                  </span>
                  <span className="truncate">{chip.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* US State Presets */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold text-[var(--text)] select-none">
            State Presets
          </h2>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => handleLoadStatePreset("California")}
              className="w-full px-3 py-2 bg-[var(--surface)] hover:bg-[var(--surface2)] border border-[var(--border-strong)] rounded-lg text-xs font-medium text-[var(--text)] transition-colors cursor-pointer text-left flex items-center justify-between gap-2"
            >
              <span className="truncate">California Highlights</span>
              <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                CA
              </span>
            </button>
            <select
              value=""
              aria-label="Load another US state preset"
              onChange={(e) => {
                if (e.target.value) {
                  handleLoadStatePreset(e.target.value);
                }
              }}
              className="w-full bg-[var(--bg)] text-xs px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--text)] font-sans cursor-pointer focus:border-[var(--accent2)] transition-colors"
            >
              <option value="" disabled>
                Choose another state...
              </option>
              {US_STATES_DATA.filter((s) => s.name !== "California").map(
                (s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} ({s.code})
                  </option>
                ),
              )}
            </select>
          </div>
        </section>

        {/* Saved Routes */}
        <section className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          <div className="flex items-center justify-between gap-2 select-none">
            <h2 className="text-xs font-semibold text-[var(--text)]">
              Saved Routes
            </h2>
            {customSavedRoutes.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                {customSavedRoutes.length}
              </span>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveCurrentRoute();
            }}
            className="space-y-2"
          >
            <input
              type="text"
              value={newRouteName}
              onChange={(e) => setNewRouteName(e.target.value)}
              placeholder="Name this route (e.g. Kyoto Weekend)"
              aria-label="Route name"
              disabled={places.length === 0}
              className="w-full bg-[var(--bg)] text-xs px-3 py-2 rounded-lg border border-[var(--border)] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 focus:border-[var(--accent2)] disabled:opacity-50 transition-colors"
            />
            <button
              type="submit"
              disabled={!newRouteName.trim() || places.length === 0}
              className="w-full py-2 px-3 bg-[var(--accent2)] hover:bg-[var(--accent2-hover)] disabled:opacity-40 text-xs font-medium text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 shrink-0" />
              <span>Save current route</span>
            </button>
          </form>

          {customSavedRoutes.length > 0 ? (
            <ul className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl bg-[var(--surface)] max-h-[168px] overflow-y-auto panel-scroll">
              {customSavedRoutes.map((route, i) => (
                <li key={`${route.name}-${i}`} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => handleLoadSavedRoute(route)}
                    className="flex-1 min-w-0 px-3 py-2 text-left hover:bg-[var(--bg)] transition-colors cursor-pointer"
                  >
                    <span className="block text-xs font-medium text-[var(--text)] truncate">
                      {route.name}
                    </span>
                    <span className="block text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                      {route.places.length}{" "}
                      {route.places.length === 1 ? "stop" : "stops"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteSavedRoute(i, e)}
                    className="p-2 mr-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-rose-50 cursor-pointer transition-colors shrink-0"
                    title="Delete saved route"
                    aria-label={`Delete saved route ${route.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Save an active itinerary to reload it later on this device.
            </p>
          )}
        </section>

        {/* Offline Cache & Install */}
        <OfflineCacheCard
          isOnline={isOnline}
          cachedTileCount={cachedTileCount}
          hasServiceWorker={hasServiceWorker}
          onRefreshCacheStats={onRefreshCacheStats}
          onClearMapTileCache={onClearMapTileCache}
          activePlacesCount={places.length}
          savedRoutesCount={customSavedRoutes.length}
        />
      </div>
    </aside>
  );
}
