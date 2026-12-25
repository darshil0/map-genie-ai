/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Compass, Layers, MessageSquare, Navigation } from "lucide-react";

interface MobileNavProps {
  mobileActiveTab: string;
  setMobileActiveTab: (tab: "map" | "controls" | "chat" | "itinerary") => void;
  setActiveTab: (tab: "ai" | "planner") => void;
  selectedCategories: string[];
  filteredPlacesCount: number;
}

export default function MobileNav({
  mobileActiveTab,
  setMobileActiveTab,
  setActiveTab,
  selectedCategories,
  filteredPlacesCount,
}: MobileNavProps) {
  const isFiltered = selectedCategories.length < 8;

  return (
    <nav
      id="mobile-bottom-navigation-bar"
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 h-16 bg-[var(--surface-blur)] border-t border-[var(--border)] backdrop-blur-md flex items-stretch z-50 lg:hidden select-none"
    >
      <button
        type="button"
        onClick={() => setMobileActiveTab("map")}
        aria-current={mobileActiveTab === "map" ? "page" : undefined}
        className={`relative flex-1 flex flex-col items-center justify-center gap-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
          mobileActiveTab === "map"
            ? "text-[var(--accent2)] font-semibold"
            : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
        }`}
      >
        {mobileActiveTab === "map" && (
          <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--accent2)]" />
        )}
        <Compass className="w-[18px] h-[18px]" />
        <span>Map</span>
      </button>

      <button
        type="button"
        onClick={() => setMobileActiveTab("controls")}
        aria-current={mobileActiveTab === "controls" ? "page" : undefined}
        className={`relative flex-1 flex flex-col items-center justify-center gap-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
          mobileActiveTab === "controls"
            ? "text-[var(--accent2)] font-semibold"
            : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
        }`}
      >
        {mobileActiveTab === "controls" && (
          <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--accent2)]" />
        )}
        <span className="relative">
          <Layers className="w-[18px] h-[18px]" />
          {isFiltered && (
            <span
              className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-[var(--accent)] ring-2 ring-white"
              aria-label="Filters active"
            />
          )}
        </span>
        <span>Filters</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setMobileActiveTab("chat");
          setActiveTab("ai");
        }}
        aria-current={mobileActiveTab === "chat" ? "page" : undefined}
        className={`relative flex-1 flex flex-col items-center justify-center gap-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
          mobileActiveTab === "chat"
            ? "text-[var(--accent2)] font-semibold"
            : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
        }`}
      >
        {mobileActiveTab === "chat" && (
          <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--accent2)]" />
        )}
        <MessageSquare className="w-[18px] h-[18px]" />
        <span>Chat</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setMobileActiveTab("itinerary");
          setActiveTab("planner");
        }}
        aria-current={mobileActiveTab === "itinerary" ? "page" : undefined}
        className={`relative flex-1 flex flex-col items-center justify-center gap-1 text-[11px] transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
          mobileActiveTab === "itinerary"
            ? "text-[var(--accent2)] font-semibold"
            : "text-[var(--text-muted)] hover:text-[var(--text)] font-medium"
        }`}
      >
        {mobileActiveTab === "itinerary" && (
          <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[var(--accent2)]" />
        )}
        <span className="relative">
          <Navigation className="w-[18px] h-[18px]" />
          {filteredPlacesCount > 0 && (
            <span className="absolute -top-1.5 -right-2.5 bg-[var(--accent2)] text-white font-mono tabular-nums text-[9px] h-4 min-w-[16px] rounded-full flex items-center justify-center font-semibold px-1 leading-none">
              {filteredPlacesCount}
            </span>
          )}
        </span>
        <span>Planner</span>
      </button>
    </nav>
  );
}
