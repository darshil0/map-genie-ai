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
  BookOpen,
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
} from "lucide-react";
import { Message, Place } from "../types";
import ItineraryAnalytics from "./ItineraryAnalytics";
import {
  buildGoogleMapsDirectionsUrl,
  formatDistance,
} from "../utils/route";

interface StarterPrompt {
  text: string;
  icon: string;
}

function renderBoldText(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-bold">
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

  return (
    <section
      id="right-assistant-panel-column"
      className={`w-full lg:w-[420px] xl:w-[460px] shrink-0 border-l border-[var(--border)] bg-[var(--surface-blur)] flex flex-col h-full overflow-hidden relative ${
        mobileActiveTab === "chat" || mobileActiveTab === "itinerary"
          ? "flex h-[calc(100vh-64px)]"
          : "hidden lg:flex"
      }`}
    >
      <div className="bg-mesh-glow" />

      {/* Dual action Tabs defining Assistant vs Planner */}
      <div className="flex border-b border-[var(--border)] bg-[var(--surface2)]/60 backdrop-blur-sm p-3 gap-2 select-none z-10">
        <button
          type="button"
          onClick={() => {
            setActiveTab("ai");
            setIsFormOpen(false);
          }}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl border btn-tab cursor-pointer ${
            activeTab === "ai"
              ? "btn-tab-active border-indigo-500/50 text-indigo-600"
              : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface2)]"
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>AI Genie Chat</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("planner")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-xl border btn-tab cursor-pointer ${
            activeTab === "planner"
              ? "btn-tab-active border-indigo-500/50 text-indigo-600"
              : "bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface2)]"
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>Planner Workspace</span>
        </button>
      </div>

      {/* Collapsible Light-Mode Itinerary Summary */}
      {filteredPlaces.length > 0 && (
        <div className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface2)]/60 backdrop-blur-sm z-10 shrink-0">
          <ItineraryAnalytics
            places={filteredPlaces}
            totalDistanceKm={totalDistanceKm}
          />
        </div>
      )}

      {/* Scrollable conversation / planner body */}
      <div
        id="sidebar-logs"
        className="flex-1 overflow-y-auto p-4 space-y-4 z-10"
      >
        {activeTab === "ai" && (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
              >
                <div className="flex items-center gap-1.5 mb-1 text-[10px] font-mono text-[var(--text-muted)] select-none font-bold">
                  <span>
                    {msg.sender === "user" ? "You" : "Genie Assistant"}
                  </span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                </div>

                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed text-left ${
                    msg.sender === "user"
                      ? "bg-indigo-600 text-white rounded-tr-none shadow-md"
                      : "bg-[var(--surface2)] text-[var(--text)] border border-[var(--border)] rounded-tl-none font-sans"
                  }`}
                >
                  <div
                    className={`prose prose-sm whitespace-pre-line font-medium ${
                      msg.sender === "user"
                        ? "text-white"
                        : "text-[var(--text)]"
                    }`}
                  >
                    {renderBoldText(msg.text)}
                  </div>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex flex-col items-start select-none">
                <div className="flex items-center gap-1.5 mb-1 text-[10px] font-mono text-[var(--text-muted)]">
                  <span>Map Genie</span>
                  <span>•</span>
                  <span>Searching...</span>
                </div>
                <div className="bg-[var(--surface2)] border border-[var(--border)] rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-3">
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                  <span className="text-[11px] text-[var(--text-muted)] font-mono font-bold">
                    Finding and mapping spots...
                  </span>
                </div>
              </div>
            )}

            {filteredPlaces.length > 0 && (
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-[10px] font-mono text-[var(--text-muted)] tracking-wider uppercase flex items-center gap-1 select-none font-bold">
                    <Compass className="w-4 h-4 text-indigo-600" />
                    <span>Suggested Spots ({filteredPlaces.length})</span>
                  </h3>
                </div>

                <div className="space-y-2.5">
                  {filteredPlaces.map((place) => {
                    const isActive = place.id === activePlaceId;
                    const isHovered = place.id === hoveredPlaceId;

                    return (
                      <div
                        key={place.id}
                        onClick={() => handleCardClick(place)}
                        onMouseEnter={() => setHoveredPlaceId(place.id)}
                        onMouseLeave={() => setHoveredPlaceId(null)}
                        className={`group p-3 border rounded-xl cursor-pointer transition-all duration-300 text-left ${
                          isActive
                            ? "border-indigo-600 bg-indigo-50/70 shadow-inner"
                            : isHovered
                              ? "border-indigo-400 bg-indigo-50/30 scale-[1.01]"
                              : "border-[var(--border)] bg-[var(--surface2)] hover:border-[var(--accent2)]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex gap-2 min-w-0">
                            <span className="text-xl pt-0.5 select-none shrink-0">
                              {place.emoji || "📍"}
                            </span>
                            <div className="min-w-0">
                              <h4 className="font-display font-semibold text-xs text-[var(--text)] group-hover:text-indigo-600 transition-colors truncate">
                                {place.name}
                              </h4>
                              <span className="inline-block mt-0.5 text-[8px] font-mono bg-[var(--bg)] border border-[var(--border)] px-1 py-0.5 rounded text-[var(--text-muted)] uppercase tracking-wider select-none font-bold">
                                {categoryLabels[place.category] ||
                                  place.category}
                              </span>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0 select-none"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => openEditForm(place, e)}
                              className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-indigo-600 text-[var(--text-muted)] hover:text-indigo-600 transition-all cursor-pointer"
                              title="Edit Spot"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDeletePlace(place.id, e)}
                              className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-rose-600 text-[var(--text-muted)] hover:text-rose-600 transition-all cursor-pointer"
                              title="Delete Spot"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <p className="mt-1.5 text-[11px] text-[var(--text-muted)] leading-relaxed font-sans font-medium">
                          {place.description}
                        </p>

                        {place.whyMatch && (
                          <div className="mt-2 text-[9px] text-indigo-800 bg-indigo-50/70 border border-indigo-200/70 p-2 rounded-lg font-mono leading-relaxed">
                            <span className="font-bold">Match Vibe:</span>{" "}
                            {place.whyMatch}
                          </div>
                        )}

                        {place.geocodingStatus === "loading" && (
                          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                            <span className="font-bold">Locating...</span>
                          </div>
                        )}

                        {place.geocodingStatus === "error" && (
                          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] font-mono text-rose-800 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                            <span className="flex items-center gap-1 min-w-0">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span className="truncate font-bold">
                                Location could not be found
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleRetryGeocode(place.id, e)}
                              className="shrink-0 px-2 py-0.5 rounded bg-white border border-rose-300 text-rose-700 hover:bg-rose-600 hover:text-white hover:border-rose-600 font-bold transition-colors cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        )}

                        <div className="mt-2 text-[9px] text-[var(--text-muted)] font-mono flex items-center justify-between gap-2 border-t border-[var(--border)] pt-1.5 select-none">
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
                            className="shrink-0 inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-bold hover:underline"
                            title="Open directions in Google Maps"
                          >
                            <span>Directions</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredPlaces.length === 0 && !isLoading && (
              <div className="border border-[var(--border)] bg-[var(--surface2)]/50 p-4 rounded-xl space-y-3">
                <h4 className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-1.5 select-none font-bold">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Starter Prompts</span>
                </h4>
                <div className="grid grid-cols-1 gap-1.5 text-left">
                  {starterPrompts.map((p) => (
                    <button
                      type="button"
                      key={p.text}
                      onClick={() => handleSendMessage(p.text)}
                      className="flex items-center gap-2 text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface2)] hover:border-indigo-600 hover:bg-white text-[var(--text-muted)] hover:text-slate-900 text-xs transition-all cursor-pointer"
                    >
                      <span className="text-base shrink-0">{p.icon}</span>
                      <span className="truncate font-bold">{p.text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB B: PLANNER WORKSPACE SEQUENCE */}
        {activeTab === "planner" && (
          <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col gap-2 border-b border-[var(--border)] pb-3 select-none">
              <button
                type="button"
                onClick={openAddForm}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 border border-indigo-400 bg-indigo-50/70 hover:bg-indigo-600 text-indigo-900 hover:text-white rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Custom Spot</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={onFileSelected}
                className="hidden"
                aria-label="Import itinerary JSON file"
              />

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 border border-indigo-300 bg-indigo-50 hover:bg-indigo-600 text-indigo-800 hover:text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                  title="Import itinerary from JSON"
                >
                  <Upload className="w-3 h-3" />
                  <span>Import</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportItinerary}
                  disabled={totalPlacesCount === 0}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 border border-emerald-500/50 bg-emerald-50 hover:bg-emerald-600 disabled:opacity-40 disabled:hover:bg-emerald-50 disabled:hover:text-emerald-800 text-emerald-800 hover:text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                  title="Export all places to JSON"
                >
                  <Download className="w-3 h-3" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={handleCreateFromScratch}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 border border-[var(--border)] bg-[var(--surface2)] hover:bg-rose-50 hover:border-rose-300 text-[var(--text-muted)] hover:text-rose-700 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                  title="Start fresh list"
                >
                  <RotateCcw className="w-3 h-3 text-rose-600" />
                  <span>Reset</span>
                </button>
              </div>

              {importFeedback && (
                <div
                  role="status"
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-bold border ${
                    importFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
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

            {filteredPlaces.length > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider select-none font-bold pb-1">
                  <span>Drag or use arrows to reorder</span>
                  {totalDistanceKm !== null && (
                    <span className="text-teal-800 inline-flex items-center gap-1 normal-case">
                      <Route className="w-3 h-3" />
                      {formatDistance(totalDistanceKm)}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {filteredPlaces.map((place, index) => {
                    const isActive = place.id === activePlaceId;
                    const isHovered = place.id === hoveredPlaceId;
                    const isFirst = index === 0;
                    const isLast = index === filteredPlaces.length - 1;
                    const isDragging = draggedPlaceId === place.id;
                    const isDragTarget =
                      dragOverPlaceId === place.id &&
                      draggedPlaceId !== null &&
                      draggedPlaceId !== place.id;
                    const legDistanceKm = legDistancesKm[index] ?? null;

                    return (
                      <React.Fragment key={place.id}>
                        {index > 0 && legDistanceKm !== null && (
                          <div className="flex items-center gap-2 pl-5 py-0.5 select-none">
                            <span className="h-4 border-l-2 border-dashed border-indigo-300" />
                            <span className="text-[9px] font-mono font-semibold text-[var(--text-muted)] bg-[var(--bg)] border border-[var(--border)] px-2 py-0.5 rounded-full">
                              ~{formatDistance(legDistanceKm)}
                            </span>
                          </div>
                        )}

                        <div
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
                          className={`group relative p-3 border rounded-xl cursor-pointer transition-all duration-200 text-left ${
                            isDragging
                              ? "opacity-50 scale-[0.99] border-indigo-400"
                              : isDragTarget
                                ? "border-indigo-600 ring-2 ring-indigo-300 bg-indigo-50/80"
                                : isActive
                                  ? "border-indigo-600 bg-indigo-50/70 shadow-inner"
                                  : isHovered
                                    ? "border-indigo-400 bg-indigo-50/30"
                                    : "border-[var(--border)] bg-[var(--surface2)] hover:border-[var(--accent2)]"
                          }`}
                        >
                          {/* Sequential Badge */}
                          <div className="absolute -top-1.5 -left-1.5 h-5 w-5 rounded-full bg-indigo-600 border border-white flex items-center justify-center text-[9px] font-mono font-bold text-white select-none shadow-sm">
                            {index + 1}
                          </div>

                          <div className="flex items-start justify-between gap-2 pl-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <span
                                className="pt-1 text-slate-400 group-hover:text-indigo-600 cursor-grab active:cursor-grabbing shrink-0"
                                title="Drag to reorder"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-xl pt-0.5 select-none shrink-0">
                                {place.emoji || "📍"}
                              </span>
                              <div className="min-w-0">
                                <h4 className="font-display font-semibold text-xs text-[var(--text)] group-hover:text-indigo-600 transition-colors truncate">
                                  {place.name}
                                </h4>
                                <span className="inline-block mt-0.5 text-[8px] font-mono bg-[var(--bg)] border border-[var(--border)] px-1 py-0.5 rounded text-[var(--text-muted)] uppercase tracking-wider select-none font-bold">
                                  {categoryLabels[place.category] ||
                                    place.category}
                                </span>
                              </div>
                            </div>

                            <div
                              className="flex items-center gap-1 shrink-0 select-none"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleMovePlace(place.id, "up", e)
                                }
                                disabled={isFirst}
                                className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)] hover:text-indigo-600 hover:border-indigo-300 disabled:opacity-20 cursor-pointer transition-all"
                                title="Move Stop Up"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) =>
                                  handleMovePlace(place.id, "down", e)
                                }
                                disabled={isLast}
                                className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[var(--text-muted)] hover:text-indigo-600 hover:border-indigo-300 disabled:opacity-20 cursor-pointer transition-all"
                                title="Move Stop Down"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => openEditForm(place, e)}
                                className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-indigo-600 text-[var(--text-muted)] hover:text-indigo-600 cursor-pointer transition-all"
                                title="Edit Stop"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeletePlace(place.id, e)}
                                className="p-1 rounded bg-[var(--bg)] border border-[var(--border)] hover:border-rose-600 hover:text-rose-600 text-[var(--text-muted)] cursor-pointer transition-all"
                                title="Delete Stop"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-1.5 pl-2 text-[11px] text-[var(--text-muted)] leading-relaxed font-sans font-medium">
                            {place.description}
                          </p>

                          {place.whyMatch && (
                            <div className="ml-2 mt-2 text-[9px] text-indigo-800 bg-indigo-50/70 border border-indigo-200/70 p-2 rounded-lg font-mono leading-relaxed">
                              <span className="font-bold">Match Vibe:</span>{" "}
                              {place.whyMatch}
                            </div>
                          )}

                          {place.geocodingStatus === "loading" && (
                            <div className="ml-2 mt-2 flex items-center gap-1.5 text-[10px] font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                              <span className="font-bold">Locating...</span>
                            </div>
                          )}

                          {place.geocodingStatus === "error" && (
                            <div className="ml-2 mt-2 flex items-center justify-between gap-2 text-[10px] font-mono text-rose-800 bg-rose-50 border border-rose-200 px-2 py-1 rounded-lg">
                              <span className="flex items-center gap-1 min-w-0">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                <span className="truncate font-bold">
                                  Location could not be found
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleRetryGeocode(place.id, e)}
                                className="shrink-0 px-2 py-0.5 rounded bg-white border border-rose-300 text-rose-700 hover:bg-rose-600 hover:text-white hover:border-rose-600 font-bold transition-colors cursor-pointer"
                              >
                                Retry
                              </button>
                            </div>
                          )}

                          <div className="mt-2 ml-2 text-[9px] text-[var(--text-muted)] font-mono flex items-center justify-between gap-2 border-t border-[var(--border)] pt-1.5 select-none">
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
                              className="shrink-0 inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-bold hover:underline"
                              title="Open directions in Google Maps"
                            >
                              <span>Directions</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-[var(--border)] bg-[var(--surface2)]/40 p-6 rounded-2xl text-center space-y-4">
                <div className="mx-auto h-12 w-12 rounded-full bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-xl select-none">
                  🗺️
                </div>
                <div>
                  <h4 className="font-display font-bold text-xs text-[var(--text)]">
                    Your Planner is Empty
                  </h4>
                  <p className="mt-1 text-[11px] text-[var(--text-muted)] leading-relaxed max-w-[240px] mx-auto font-medium">
                    Build your trip by chatting with AI, importing a saved JSON
                    file, or adding your own custom stops.
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 pt-2 select-none">
                  <button
                    type="button"
                    onClick={openAddForm}
                    className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs tracking-wide transition-all shadow-md cursor-pointer"
                  >
                    + Add Custom Spot
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-2 rounded-xl bg-[var(--bg)] border border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold transition-all cursor-pointer"
                  >
                    Import JSON Itinerary
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* Chat input bar inside right panel */}
      <footer className="p-4 border-t border-[var(--border)] bg-[var(--surface-blur)] backdrop-blur select-none">
        {micError && (
          <div className="mb-2 p-1.5 bg-rose-50 text-rose-700 rounded-lg text-[10px] font-mono border border-rose-200 flex items-center gap-1 font-bold">
            <Info className="w-3 h-3 shrink-0" />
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
            className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-center shrink-0 ${
              isChatMicActive
                ? "bg-rose-600 border-rose-500 text-white shadow-lg animate-pulse"
                : "bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:text-indigo-600"
            }`}
            title={isChatMicActive ? "Stop voice chat" : "Speak to Genie"}
          >
            {isChatMicActive ? (
              <Mic className="w-3.5 h-3.5" />
            ) : (
              <MicOff className="w-3.5 h-3.5" />
            )}
          </button>

          <div className="flex-1 relative">
            <input
              type="text"
              disabled={isLoading}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={
                isChatMicActive
                  ? "Listening for Genie prompt..."
                  : "Ask Genie (e.g. temples in Kyoto)..."
              }
              aria-label="Message AI Genie chat"
              className="w-full bg-[var(--bg)] text-xs py-2.5 pl-3 pr-9 rounded-xl border border-[var(--border)] focus:outline-none focus:border-indigo-600 transition-all text-[var(--text)] placeholder:text-[var(--text-muted)] font-medium"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              aria-label="Send chat message"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-45 disabled:bg-transparent disabled:text-slate-400 transition-all cursor-pointer"
            >
              <Send className="w-3 h-3" />
            </button>
          </div>
        </form>
      </footer>
    </section>
  );
}
