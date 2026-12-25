/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from "react";
import {
  MessageSquare,
  Navigation,
  Loader2,
  Compass,
  Edit3,
  Trash2,
  MapPin,
  Plus,
  Download,
  Upload,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Mic,
  MicOff,
  Info,
  Send,
  AlertCircle,
  GripVertical,
  ExternalLink,
  Route,
  CheckCircle2,
  Map as MapIcon,
  Share2,
  Copy,
  X,
  Undo2,
  Redo2,
  Sparkles,
  Printer,
  Footprints,
  Car,
  Clock,
} from "lucide-react";
import { Message, Place, TravelMode } from "../../types";
import ItineraryAnalytics from "./ItineraryAnalytics";
import BudgetCalculator from "./BudgetCalculator";
import {
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsMultiStopDirectionsUrl,
  computeLegDistancesKm,
  computeTotalDistanceKm,
  estimateTravelMinutes,
  formatDistance,
  formatDuration,
  getPlaceDay,
  hasValidCoordinates,
} from "../../utils/route";
import { getDayColor } from "../../constants/mapStyles";

interface StarterPrompt {
  text: string;
  icon: string;
}

function renderBoldText(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

interface AssistantPanelProps {
  mobileActiveTab: string;
  activeTab: "ai" | "planner";
  setActiveTab: (tab: "ai" | "planner") => void;
  setIsFormOpen: (val: boolean) => void;
  filteredPlaces: Place[];
  totalPlacesCount: number;
  legDistancesKm: Array<number | null>;
  totalDistanceKm: number | null;
  messages: Message[];
  isLoading: boolean;
  activePlaceId: string | null;
  hoveredPlaceId: string | null;
  setHoveredPlaceId: (id: string | null) => void;
  handleCardClick: (place: Place) => void;
  openEditForm: (place: Place, e?: React.MouseEvent) => void;
  handleDeletePlace: (id: string, e?: React.MouseEvent) => void;
  handleSendMessage: (customText?: string) => void;
  starterPrompts: StarterPrompt[];
  categoryLabels: Record<string, string>;
  openAddForm: () => void;
  handleExportItinerary: () => void;
  handleImportItinerary: (file: File) => void;
  handleShareItinerary: () => void;
  shareUrl: string | null;
  handleCopyShareUrl: () => void;
  handleDismissShareUrl: () => void;
  importFeedback: { type: "success" | "error"; text: string } | null;
  handleCreateFromScratch: () => void;
  handleMovePlace: (
    placeId: string,
    direction: "up" | "down",
    e?: React.MouseEvent,
  ) => void;
  handleReorderPlace: (sourceId: string, targetId: string) => void;
  handleRetryGeocode: (placeId: string, e?: React.MouseEvent) => void;
  chatBottomRef: React.RefObject<HTMLDivElement | null>;
  micError: string | null;
  toggleListening: (target: "map" | "chat") => void;
  isListening: boolean;
  listeningTarget: "map" | "chat" | null;
  inputMessage: string;
  setInputMessage: (val: string) => void;
  travelMode: TravelMode;
  onTravelModeChange: (mode: TravelMode) => void;
  activeDayFilter: number | null;
  setActiveDayFilter: (day: number | null) => void;
  availableDays: number[];
  onAddDay: () => void;
  onChangePlaceDay: (placeId: string, day: number) => void;
  onOptimizeRoute: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenPrintPreview: () => void;
}

export default function AssistantPanel({
  mobileActiveTab,
  activeTab,
  setActiveTab,
  setIsFormOpen,
  filteredPlaces,
  totalPlacesCount,
  legDistancesKm,
  totalDistanceKm,
  messages,
  isLoading,
  activePlaceId,
  hoveredPlaceId,
  setHoveredPlaceId,
  handleCardClick,
  openEditForm,
  handleDeletePlace,
  handleSendMessage,
  starterPrompts,
  categoryLabels,
  openAddForm,
  handleExportItinerary,
  handleImportItinerary,
  handleShareItinerary,
  shareUrl,
  handleCopyShareUrl,
  handleDismissShareUrl,
  importFeedback,
  handleCreateFromScratch,
  handleMovePlace,
  handleReorderPlace,
  handleRetryGeocode,
  chatBottomRef,
  micError,
  toggleListening,
  isListening,
  listeningTarget,
  inputMessage,
  setInputMessage,
  travelMode,
  onTravelModeChange,
  activeDayFilter,
  setActiveDayFilter,
  availableDays,
  onAddDay,
  onChangePlaceDay,
  onOptimizeRoute,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenPrintPreview,
}: AssistantPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draggedPlaceId, setDraggedPlaceId] = useState<string | null>(null);
  const [dragOverPlaceId, setDragOverPlaceId] = useState<string | null>(null);

  const isChatMicActive = isListening && listeningTarget === "chat";

  const onFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImportItinerary(file);
    }
    e.target.value = "";
  };

  const formatCategory = (cat: string) =>
    categoryLabels[cat] || cat.replace(/-/g, " ");

  const multiStopRouteUrl = buildGoogleMapsMultiStopDirectionsUrl(
    filteredPlaces,
    travelMode,
  );
  const totalEstimatedMinutes =
    totalDistanceKm !== null
      ? estimateTravelMinutes(totalDistanceKm, travelMode)
      : null;

  // Group visible stops by trip day in ascending day order
  const plannerDayGroups = (() => {
    const map = new Map<number, Place[]>();
    filteredPlaces.forEach((p) => {
      const day = getPlaceDay(p);
      const list = map.get(day) ?? [];
      list.push(p);
      map.set(day, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  })();

  const daySelectOptions = Array.from(
    new Set([
      ...availableDays,
      Math.min(30, Math.max(...availableDays, 1) + 1),
    ]),
  ).sort((a, b) => a - b);

  const canOptimize = plannerDayGroups.some(
    ([, stops]) =>
      stops.filter((p) => hasValidCoordinates(p.latitude, p.longitude)).length >=
      3,
  );

  // Build global visible index lookup for numbering matching map pins
  const visibleIndexById = new Map<string, number>();
  filteredPlaces.forEach((p, i) => visibleIndexById.set(p.id, i));

  return (
    <section
      id="right-assistant-panel-column"
      className={`w-full lg:w-[400px] xl:w-[440px] shrink-0 border-l border-[var(--border)] bg-[var(--bg)] flex-col h-full overflow-hidden ${
        mobileActiveTab === "chat" || mobileActiveTab === "itinerary"
          ? "flex"
          : "hidden lg:flex"
      }`}
    >
      {/* Segmented Mode Switcher */}
      <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--surface)] select-none shrink-0">
        <div
          className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface2)] gap-1"
          role="tablist"
          aria-label="Assistant mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ai"}
            onClick={() => {
              setActiveTab("ai");
              setIsFormOpen(false);
            }}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "ai"
                ? "bg-[var(--surface)] text-[var(--text)] font-semibold shadow-[var(--shadow-sm)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>Assistant</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "planner"}
            onClick={() => setActiveTab("planner")}
            className={`flex items-center justify-center gap-1.5 py-2 px-3 text-xs rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "planner"
                ? "bg-[var(--surface)] text-[var(--text)] font-semibold shadow-[var(--shadow-sm)]"
                : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
            }`}
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span>Planner</span>
            {filteredPlaces.length > 0 && (
              <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                ({filteredPlaces.length})
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Itinerary Summary */}
      {filteredPlaces.length > 0 && (
        <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface)] shrink-0">
          <ItineraryAnalytics
            places={filteredPlaces}
            totalDistanceKm={totalDistanceKm}
          />
        </div>
      )}

      {/* Scrollable Body */}
      <div
        id="sidebar-logs"
        className="flex-1 overflow-y-auto panel-scroll px-4 py-4 space-y-4"
      >
        {activeTab === "ai" && (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1 text-[11px] text-[var(--text-muted)] select-none">
                  <span className="font-medium">
                    {msg.sender === "user" ? "You" : "Map Genie"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                </div>

                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed text-left ${
                    msg.sender === "user"
                      ? "bg-[var(--accent2)] text-white rounded-tr-sm"
                      : "bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-tl-sm"
                  }`}
                >
                  <div className="whitespace-pre-line">
                    {renderBoldText(msg.text)}
                  </div>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex flex-col items-start select-none">
                <div className="text-[11px] text-[var(--text-muted)] mb-1">
                  Map Genie
                </div>
                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl rounded-tl-sm px-3.5 py-2.5 flex items-center gap-2.5">
                  <Loader2 className="w-3.5 h-3.5 text-[var(--accent2)] animate-spin shrink-0" />
                  <span className="text-xs text-[var(--text-muted)]">
                    Finding and mapping spots...
                  </span>
                </div>
              </div>
            )}

            {filteredPlaces.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <h3 className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 select-none">
                  <Compass className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Suggested spots</span>
                  <span className="font-mono tabular-nums text-[var(--text-muted)] font-normal">
                    ({filteredPlaces.length})
                  </span>
                </h3>

                <div className="space-y-2.5">
                  {filteredPlaces.map((place) => {
                    const isActive = place.id === activePlaceId;
                    const isHovered = place.id === hoveredPlaceId;

                    return (
                      <article
                        key={place.id}
                        onClick={() => handleCardClick(place)}
                        onMouseEnter={() => setHoveredPlaceId(place.id)}
                        onMouseLeave={() => setHoveredPlaceId(null)}
                        className={`group p-3.5 border rounded-xl cursor-pointer transition-colors text-left bg-[var(--surface)] ${
                          isActive
                            ? "border-[var(--accent2)] ring-1 ring-[var(--accent2)]/20"
                            : isHovered
                              ? "border-[var(--border-strong)]"
                              : "border-[var(--border)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className="text-lg leading-none pt-0.5 select-none shrink-0"
                              aria-hidden="true"
                            >
                              {place.emoji || "📍"}
                            </span>
                            <div className="min-w-0">
                              <h4 className="font-display font-bold text-[13px] text-[var(--text)] leading-snug truncate">
                                {place.name}
                              </h4>
                              <span className="block text-[11px] text-[var(--text-muted)] capitalize mt-0.5">
                                {formatCategory(place.category)}
                              </span>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-0.5 shrink-0 select-none"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => openEditForm(place, e)}
                              className="p-1.5 rounded-lg hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
                              title="Edit spot"
                              aria-label={`Edit ${place.name}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeletePlace(place.id, e)}
                              className="p-1.5 rounded-lg hover:bg-rose-50 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                              title="Delete spot"
                              aria-label={`Delete ${place.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {place.description && (
                          <p className="mt-2 text-xs text-[var(--text-muted)] leading-relaxed">
                            {place.description}
                          </p>
                        )}

                        {place.whyMatch && (
                          <p className="mt-2 text-[11px] text-[var(--accent2)] bg-indigo-50/70 px-2.5 py-1.5 rounded-lg leading-relaxed">
                            <span className="font-semibold">Why it fits:</span>{" "}
                            {place.whyMatch}
                          </p>
                        )}

                        {place.geocodingStatus === "loading" && (
                          <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                            <span className="font-medium">Locating...</span>
                          </div>
                        )}

                        {place.geocodingStatus === "error" && (
                          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-rose-800 bg-rose-50 px-2.5 py-1.5 rounded-lg">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate font-medium">
                                Location unavailable
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleRetryGeocode(place.id, e)}
                              className="shrink-0 px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800 hover:bg-rose-600 hover:text-white hover:border-rose-600 font-medium transition-colors cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        )}

                        <div className="mt-2.5 pt-2 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2 select-none">
                          <span className="flex items-center gap-1 min-w-0">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate" title={place.address}>
                              {place.address}
                            </span>
                          </span>
                          <a
                            href={buildGoogleMapsDirectionsUrl(place)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 inline-flex items-center gap-1 text-[var(--accent)] hover:text-[var(--accent-hover)] font-medium hover:underline whitespace-nowrap"
                            title="Open directions in Google Maps"
                          >
                            <span>Directions</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredPlaces.length === 0 && !isLoading && (
              <div className="pt-2 space-y-2.5">
                <h3 className="text-xs font-semibold text-[var(--text)] select-none">
                  Try asking
                </h3>
                <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl bg-[var(--surface)] overflow-hidden">
                  {starterPrompts.map((p) => (
                    <button
                      type="button"
                      key={p.text}
                      onClick={() => handleSendMessage(p.text)}
                      className="w-full flex items-center gap-2.5 text-left px-3.5 py-2.5 hover:bg-[var(--bg)] text-[var(--text)] text-xs font-medium transition-colors cursor-pointer"
                    >
                      <span className="text-base leading-none shrink-0" aria-hidden="true">
                        {p.icon}
                      </span>
                      <span className="truncate">{p.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* PLANNER TAB */}
        {activeTab === "planner" && (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="space-y-2 pb-3 border-b border-[var(--border)] select-none">
              <div className="grid grid-cols-[1fr_auto] gap-1.5">
                <button
                  type="button"
                  onClick={openAddForm}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[var(--accent2)] hover:bg-[var(--accent2-hover)] text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Add custom spot</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareItinerary}
                  disabled={totalPlacesCount === 0}
                  title="Generate a shareable link for this itinerary"
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[var(--surface)] hover:bg-[var(--surface2)] border border-[var(--border-strong)] disabled:opacity-40 text-[var(--text)] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0 text-[var(--accent)]" />
                  <span>Share</span>
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={onFileSelected}
                className="hidden"
                aria-label="Import itinerary JSON file"
              />

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1 px-2 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface2)] text-[var(--text)] rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Import itinerary from JSON"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportItinerary}
                  disabled={totalPlacesCount === 0}
                  className="flex items-center justify-center gap-1 px-2 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface2)] disabled:opacity-40 text-[var(--text)] rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Export all places to JSON"
                >
                  <Download className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenPrintPreview}
                  disabled={totalPlacesCount === 0}
                  className="flex items-center justify-center gap-1 px-2 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface2)] disabled:opacity-40 text-[var(--text)] rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Open printable trip summary or save as PDF"
                >
                  <Printer className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleCreateFromScratch}
                  className="flex items-center justify-center gap-1 px-2 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-rose-50 hover:border-rose-200 text-[var(--text-muted)] hover:text-[var(--danger)] rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  title="Start fresh list"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Undo/Redo, Optimize, and Multi-stop Google Maps Route */}
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden shrink-0">
                  <button
                    type="button"
                    onClick={onUndo}
                    disabled={!canUndo}
                    aria-label="Undo last change"
                    title="Undo (Ctrl/Cmd+Z)"
                    className="p-2 text-[var(--text-muted)] hover:bg-[var(--surface2)] hover:text-[var(--text)] disabled:opacity-30 transition-colors cursor-pointer border-r border-[var(--border)]"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onRedo}
                    disabled={!canRedo}
                    aria-label="Redo last change"
                    title="Redo (Ctrl/Cmd+Shift+Z)"
                    className="p-2 text-[var(--text-muted)] hover:bg-[var(--surface2)] hover:text-[var(--text)] disabled:opacity-30 transition-colors cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOptimizeRoute}
                  disabled={!canOptimize}
                  title="Reorder stops for the shortest route within each day"
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-indigo-50 hover:border-indigo-200 hover:text-[var(--accent2)] disabled:opacity-40 text-[var(--text)] rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--accent2)]" />
                  <span>Optimize</span>
                </button>

                {multiStopRouteUrl ? (
                  <a
                    href={multiStopRouteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Open full ${travelMode} route in Google Maps`}
                    className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 border border-[var(--border)] bg-[var(--surface)] hover:bg-teal-50 hover:border-teal-200 text-[var(--accent)] rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Full route</span>
                  </a>
                ) : (
                  <span className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 border border-[var(--border)] bg-[var(--surface)] opacity-40 text-[var(--text-muted)] rounded-lg text-[11px] font-medium whitespace-nowrap">
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Full route</span>
                  </span>
                )}
              </div>

              {/* Day Filter Strip */}
              <div
                className="flex items-center gap-1 overflow-x-auto pb-0.5 panel-scroll"
                role="tablist"
                aria-label="Filter by trip day"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeDayFilter === null}
                  onClick={() => setActiveDayFilter(null)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeDayFilter === null
                      ? "bg-[var(--text)] text-white border-[var(--text)] font-semibold"
                      : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] font-medium"
                  }`}
                >
                  All
                </button>
                {availableDays.map((day) => {
                  const selected = activeDayFilter === day;
                  const color = getDayColor(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveDayFilter(day)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        selected
                          ? "bg-[var(--surface)] text-[var(--text)] border-[var(--text)] font-semibold shadow-[var(--shadow-sm)]"
                          : "bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] font-medium"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <span>Day {day}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onAddDay}
                  title="Add a new trip day"
                  className="px-2 py-1 rounded-lg text-[11px] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Day</span>
                </button>
              </div>

              {shareUrl && (
                <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Shareable itinerary URL"
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 bg-[var(--bg)] text-[11px] font-mono px-2.5 py-1.5 rounded-md border border-[var(--border)] text-[var(--text)] select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyShareUrl}
                    aria-label="Copy share link"
                    title="Copy link"
                    className="p-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white transition-colors cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissShareUrl}
                    aria-label="Close share link bar"
                    title="Dismiss"
                    className="p-1.5 rounded-md hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {importFeedback && (
                <div
                  role="status"
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border ${
                    importFeedback.type === "success"
                      ? "bg-teal-50 border-teal-200 text-teal-900"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  {importFeedback.type === "success" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{importFeedback.text}</span>
                </div>
              )}
            </div>

            <BudgetCalculator places={filteredPlaces} />

            {filteredPlaces.length > 0 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] select-none">
                  <div
                    className="inline-flex rounded-lg bg-[var(--surface2)] p-0.5"
                    role="group"
                    aria-label="Travel mode for time estimates"
                  >
                    <button
                      type="button"
                      onClick={() => onTravelModeChange("walking")}
                      aria-pressed={travelMode === "walking"}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                        travelMode === "walking"
                          ? "bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs"
                          : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
                      }`}
                    >
                      <Footprints className="w-3 h-3" />
                      <span>Walk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTravelModeChange("driving")}
                      aria-pressed={travelMode === "driving"}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                        travelMode === "driving"
                          ? "bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs"
                          : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
                      }`}
                    >
                      <Car className="w-3 h-3" />
                      <span>Drive</span>
                    </button>
                  </div>

                  {totalDistanceKm !== null && (
                    <span className="text-[var(--accent)] font-mono tabular-nums font-semibold inline-flex items-center gap-1">
                      <Route className="w-3 h-3" />
                      <span>
                        {formatDistance(totalDistanceKm)}
                        {totalEstimatedMinutes !== null
                          ? ` · ~${formatDuration(totalEstimatedMinutes)}`
                          : ""}
                      </span>
                    </span>
                  )}
                </div>

                {plannerDayGroups.map(([day, dayStops]) => {
                  const dayColor = getDayColor(day);
                  const dayLegs = computeLegDistancesKm(dayStops);
                  const dayTotalKm = computeTotalDistanceKm(dayStops);
                  const dayTotalMins =
                    dayTotalKm !== null
                      ? estimateTravelMinutes(dayTotalKm, travelMode)
                      : null;

                  return (
                    <section key={day} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 pb-1.5 select-none">
                        <h3 className="text-xs font-display font-bold text-[var(--text)] flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: dayColor }}
                            aria-hidden="true"
                          />
                          <span>Day {day}</span>
                          <span className="font-mono font-normal tabular-nums text-[11px] text-[var(--text-muted)]">
                            ({dayStops.length})
                          </span>
                        </h3>
                        {dayTotalKm !== null && (
                          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                            {formatDistance(dayTotalKm)}
                            {dayTotalMins !== null
                              ? ` · ~${formatDuration(dayTotalMins)}`
                              : ""}
                          </span>
                        )}
                      </div>

                      <div>
                        {dayStops.map((place, dayIndex) => {
                          const globalIndex =
                            visibleIndexById.get(place.id) ?? dayIndex;
                          const isActive = place.id === activePlaceId;
                          const isHovered = place.id === hoveredPlaceId;
                          const isFirst = dayIndex === 0;
                          const isLast = dayIndex === dayStops.length - 1;
                          const isDragging = draggedPlaceId === place.id;
                          const isDragTarget =
                            dragOverPlaceId === place.id &&
                            draggedPlaceId !== null &&
                            draggedPlaceId !== place.id;
                          const legKm =
                            dayLegs[dayIndex] ??
                            (dayIndex === 0 ? null : legDistancesKm[globalIndex] ?? null);
                          const legMins =
                            legKm !== null
                              ? estimateTravelMinutes(legKm, travelMode)
                              : null;

                          return (
                            <React.Fragment key={place.id}>
                              {dayIndex > 0 && (
                                <div className="flex items-center gap-2 pl-6 py-1 select-none">
                                  <span
                                    className="h-4 border-l border-dashed border-[var(--border-strong)]"
                                    aria-hidden="true"
                                  />
                                  {legKm !== null && (
                                    <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                                      ~{formatDistance(legKm)}
                                      {legMins !== null
                                        ? ` · ${formatDuration(legMins)} ${travelMode === "walking" ? "walk" : "drive"}`
                                        : ""}
                                    </span>
                                  )}
                                </div>
                              )}

                              <article
                                draggable
                                onDragStart={(e) => {
                                  setDraggedPlaceId(place.id);
                                  e.dataTransfer.effectAllowed = "move";
                                  e.dataTransfer.setData("text/plain", place.id);
                                }}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  e.dataTransfer.dropEffect = "move";
                                  if (dragOverPlaceId !== place.id) {
                                    setDragOverPlaceId(place.id);
                                  }
                                }}
                                onDragLeave={() => {
                                  if (dragOverPlaceId === place.id) {
                                    setDragOverPlaceId(null);
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const sourceId =
                                    draggedPlaceId ||
                                    e.dataTransfer.getData("text/plain");
                                  if (sourceId && sourceId !== place.id) {
                                    handleReorderPlace(sourceId, place.id);
                                  }
                                  setDraggedPlaceId(null);
                                  setDragOverPlaceId(null);
                                }}
                                onDragEnd={() => {
                                  setDraggedPlaceId(null);
                                  setDragOverPlaceId(null);
                                }}
                                onClick={() => handleCardClick(place)}
                                onMouseEnter={() => setHoveredPlaceId(place.id)}
                                onMouseLeave={() => setHoveredPlaceId(null)}
                                className={`group relative p-3.5 border rounded-xl cursor-pointer transition-colors text-left bg-[var(--surface)] ${
                                  isDragging
                                    ? "opacity-50 border-[var(--accent2)]"
                                    : isDragTarget
                                      ? "border-[var(--accent2)] ring-2 ring-indigo-200 bg-indigo-50/40"
                                      : isActive
                                        ? "border-[var(--accent2)] ring-1 ring-[var(--accent2)]/20"
                                        : isHovered
                                          ? "border-[var(--border-strong)]"
                                          : "border-[var(--border)] hover:border-[var(--border-strong)]"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span
                                      className="pt-0.5 text-slate-400 group-hover:text-[var(--text)] cursor-grab active:cursor-grabbing shrink-0"
                                      title="Drag to reorder"
                                      aria-hidden="true"
                                    >
                                      <GripVertical className="w-3.5 h-3.5" />
                                    </span>
                                    <span
                                      className="h-5 w-5 rounded-full text-white flex items-center justify-center text-[10px] font-mono tabular-nums font-semibold shrink-0 mt-0.5"
                                      style={{ backgroundColor: dayColor }}
                                    >
                                      {globalIndex + 1}
                                    </span>
                                    <div className="min-w-0">
                                      <h4 className="font-display font-bold text-[13px] text-[var(--text)] leading-snug truncate">
                                        <span className="mr-1.5" aria-hidden="true">
                                          {place.emoji || "📍"}
                                        </span>
                                        {place.name}
                                      </h4>
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)] mt-0.5">
                                        <span className="capitalize">
                                          {formatCategory(place.category)}
                                        </span>
                                        {place.timeSlot && (
                                          <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-[var(--accent2)] font-medium">
                                            <Clock className="w-2.5 h-2.5" />
                                            {place.timeSlot}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div
                                    className="flex items-center gap-0.5 shrink-0 select-none"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <select
                                      aria-label={`Assign day for ${place.name}`}
                                      value={day}
                                      onChange={(e) =>
                                        onChangePlaceDay(
                                          place.id,
                                          Number(e.target.value) || 1,
                                        )
                                      }
                                      className="text-[10px] font-mono font-semibold bg-[var(--bg)] border border-[var(--border)] rounded px-1 py-0.5 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer mr-0.5"
                                      title="Move stop to another day"
                                    >
                                      {daySelectOptions.map((d) => (
                                        <option key={d} value={d}>
                                          D{d}
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      onClick={(e) =>
                                        handleMovePlace(place.id, "up", e)
                                      }
                                      disabled={isFirst}
                                      className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface2)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer transition-colors"
                                      title={`Move stop up in Day ${day}`}
                                      aria-label={`Move ${place.name} up in Day ${day}`}
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) =>
                                        handleMovePlace(place.id, "down", e)
                                      }
                                      disabled={isLast}
                                      className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface2)] hover:text-[var(--text)] disabled:opacity-25 cursor-pointer transition-colors"
                                      title={`Move stop down in Day ${day}`}
                                      aria-label={`Move ${place.name} down in Day ${day}`}
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => openEditForm(place, e)}
                                      className="p-1 rounded-md text-[var(--text-muted)] hover:bg-[var(--surface2)] hover:text-[var(--text)] cursor-pointer transition-colors"
                                      title="Edit stop"
                                      aria-label={`Edit ${place.name}`}
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => handleDeletePlace(place.id, e)}
                                      className="p-1 rounded-md text-[var(--text-muted)] hover:bg-rose-50 hover:text-[var(--danger)] cursor-pointer transition-colors"
                                      title="Delete stop"
                                      aria-label={`Delete ${place.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {place.description && (
                                  <p className="mt-2 text-xs text-[var(--text-muted)] leading-relaxed">
                                    {place.description}
                                  </p>
                                )}

                                {place.whyMatch && (
                                  <p className="mt-2 text-[11px] text-[var(--accent2)] bg-indigo-50/70 px-2.5 py-1.5 rounded-lg leading-relaxed">
                                    <span className="font-semibold">Why it fits:</span>{" "}
                                    {place.whyMatch}
                                  </p>
                                )}

                                {place.geocodingStatus === "loading" && (
                                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                    <span className="font-medium">Locating...</span>
                                  </div>
                                )}

                                {place.geocodingStatus === "error" && (
                                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-rose-800 bg-rose-50 px-2.5 py-1.5 rounded-lg">
                                    <span className="flex items-center gap-1.5 min-w-0">
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span className="truncate font-medium">
                                        Location unavailable
                                      </span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => handleRetryGeocode(place.id, e)}
                                      className="shrink-0 px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-800 hover:bg-rose-600 hover:text-white hover:border-rose-600 font-medium transition-colors cursor-pointer"
                                    >
                                      Retry
                                    </button>
                                  </div>
                                )}

                                <div className="mt-2.5 pt-2 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2 select-none">
                                  <span className="flex items-center gap-1 min-w-0">
                                    <MapPin className="w-3 h-3 shrink-0" />
                                    <span className="truncate" title={place.address}>
                                      {place.address}
                                    </span>
                                  </span>
                                  <a
                                    href={buildGoogleMapsDirectionsUrl(place)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="shrink-0 inline-flex items-center gap-1 text-[var(--accent)] hover:text-[var(--accent-hover)] font-medium hover:underline whitespace-nowrap"
                                    title="Open directions in Google Maps"
                                  >
                                    <span>Directions</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              </article>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <div className="border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-5 py-8 rounded-2xl text-center space-y-4">
                <div className="mx-auto h-11 w-11 rounded-xl bg-[var(--surface2)] flex items-center justify-center text-[var(--text-muted)]">
                  <MapIcon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-display font-bold text-sm text-[var(--text)]">
                    Your planner is empty
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed max-w-[240px] mx-auto">
                    Ask the assistant for ideas, import a saved JSON itinerary,
                    or add your own stops.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-1 select-none max-w-[220px] mx-auto">
                  <button
                    type="button"
                    onClick={openAddForm}
                    className="py-2 px-3 rounded-lg bg-[var(--accent2)] hover:bg-[var(--accent2-hover)] text-white font-medium text-xs transition-colors cursor-pointer"
                  >
                    Add custom spot
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2 px-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] hover:bg-[var(--bg)] text-xs font-medium transition-colors cursor-pointer"
                  >
                    Import JSON itinerary
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* Chat Composer */}
      <footer className="px-4 py-3 border-t border-[var(--border)] bg-[var(--surface)] select-none shrink-0">
        {micError && (
          <div
            role="status"
            className="mb-2 px-2.5 py-1.5 bg-rose-50 text-rose-800 rounded-lg text-[11px] border border-rose-200 flex items-center gap-1.5 font-medium"
          >
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <button
            onClick={() => toggleListening("chat")}
            type="button"
            aria-label={isChatMicActive ? "Stop voice chat" : "Speak to Map Genie"}
            aria-pressed={isChatMicActive}
            className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-center shrink-0 ${
              isChatMicActive
                ? "bg-[var(--danger)] border-[var(--danger)] text-white"
                : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)]"
            }`}
            title={isChatMicActive ? "Stop voice chat" : "Speak to Map Genie"}
          >
            {isChatMicActive ? (
              <Mic className="w-4 h-4" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
          </button>

          <div className="flex-1 relative min-w-0">
            <input
              type="text"
              disabled={isLoading}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={
                isChatMicActive
                  ? "Listening..."
                  : "Ask for places (e.g. temples in Kyoto)..."
              }
              aria-label="Message Map Genie chat"
              className="w-full bg-[var(--bg)] text-xs py-2.5 pl-3 pr-10 rounded-xl border border-[var(--border)] focus:border-[var(--accent2)] transition-colors text-[var(--text)] placeholder:text-[var(--text-muted)]/80 font-medium disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              aria-label="Send chat message"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-[var(--accent2)] hover:bg-[var(--accent2-hover)] text-white disabled:opacity-40 disabled:bg-transparent disabled:text-[var(--text-muted)] transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </footer>
    </section>
  );
}
