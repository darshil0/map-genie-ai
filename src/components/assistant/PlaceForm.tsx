/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from "react";
import { MapPin, X } from "lucide-react";
import { Place } from "../../types";

interface PlaceFormData {
  name: string;
  description: string;
  address: string;
  category: string;
  emoji: string;
  whyMatch: string;
  day: number;
  timeSlot: string;
}

interface PlaceFormProps {
  editingPlace: Place | null;
  formData: PlaceFormData;
  setFormData: React.Dispatch<React.SetStateAction<PlaceFormData>>;
  setIsFormOpen: (val: boolean) => void;
  handleSaveCustomPlace: () => void;
  categoryEmojis: Record<string, string>;
  availableDays: number[];
  pinnedCoords?: { lat: number; lng: number } | null;
}

export default function PlaceForm({
  editingPlace,
  formData,
  setFormData,
  setIsFormOpen,
  handleSaveCustomPlace,
  categoryEmojis,
  availableDays,
  pinnedCoords = null,
}: PlaceFormProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFormOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setIsFormOpen]);

  const canSave =
    formData.name.trim().length > 0 && formData.address.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[2px]"
      onClick={() => setIsFormOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="place-form-modal-title"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSave) {
            handleSaveCustomPlace();
          }
        }}
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)] overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[var(--border)] shrink-0 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <MapPin className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <h3
              id="place-form-modal-title"
              className="font-display font-bold text-base text-[var(--text)] truncate"
            >
              {editingPlace ? `Edit ${editingPlace.name}` : "Add custom spot"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setIsFormOpen(false)}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-[var(--surface2)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto panel-scroll text-left">
          <div>
            <label
              htmlFor="place-name-input"
              className="block text-xs font-medium text-[var(--text)] mb-1.5"
            >
              Spot name <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="place-name-input"
              type="text"
              autoFocus
              required
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="e.g. Secret Courtyard Tea House"
              className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
            />
          </div>

          <div className="grid grid-cols-[1fr_92px] gap-3">
            <div>
              <label
                htmlFor="place-category-select"
                className="block text-xs font-medium text-[var(--text)] mb-1.5"
              >
                Category
              </label>
              <select
                id="place-category-select"
                value={formData.category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  const suggestedEmoji = categoryEmojis[newCat] || "📍";
                  setFormData((prev) => ({
                    ...prev,
                    category: newCat,
                    emoji: suggestedEmoji,
                  }));
                }}
                className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)]"
              >
                <option value="cafe">Cafe</option>
                <option value="restaurant">Restaurant</option>
                <option value="museum">Museum</option>
                <option value="temple">Temple</option>
                <option value="park">Park</option>
                <option value="scenic-overlook">Scenic overlook</option>
                <option value="historic">Historic site</option>
                <option value="custom">Custom spot</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="place-emoji-input"
                className="block text-xs font-medium text-[var(--text)] mb-1.5"
              >
                Marker icon
              </label>
              <input
                id="place-emoji-input"
                type="text"
                value={formData.emoji}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, emoji: e.target.value }))
                }
                placeholder="📍"
                maxLength={4}
                className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] text-center"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="place-address-input"
              className="block text-xs font-medium text-[var(--text)] mb-1.5"
            >
              Address <span className="text-[var(--danger)]">*</span>
            </label>
            <input
              id="place-address-input"
              type="text"
              required
              value={formData.address}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, address: e.target.value }))
              }
              placeholder="e.g. Kyoto Tower, Shimogyo Ward, Kyoto, Japan"
              className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1">
              {pinnedCoords
                ? `Pinned directly on the map (${pinnedCoords.lat.toFixed(5)}, ${pinnedCoords.lng.toFixed(5)}).`
                : "Located automatically via OpenStreetMap Nominatim."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="place-day-select"
                className="block text-xs font-medium text-[var(--text)] mb-1.5"
              >
                Trip day
              </label>
              <select
                id="place-day-select"
                value={formData.day}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    day: Number(e.target.value) || 1,
                  }))
                }
                className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)]"
              >
                {Array.from(
                  new Set([
                    ...availableDays,
                    formData.day,
                    Math.min(30, Math.max(...availableDays, 1) + 1),
                  ]),
                )
                  .sort((a, b) => a - b)
                  .map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="place-time-input"
                className="block text-xs font-medium text-[var(--text)] mb-1.5"
              >
                Time slot (optional)
              </label>
              <input
                id="place-time-input"
                type="time"
                value={formData.timeSlot}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, timeSlot: e.target.value }))
                }
                className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="place-description-input"
              className="block text-xs font-medium text-[var(--text)] mb-1.5"
            >
              Description
            </label>
            <textarea
              id="place-description-input"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Highlights, hours, or tips..."
              rows={3}
              className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] placeholder:text-[var(--text-muted)]/75 resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="place-match-input"
              className="block text-xs font-medium text-[var(--text)] mb-1.5"
            >
              Personal note
            </label>
            <input
              id="place-match-input"
              type="text"
              value={formData.whyMatch}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, whyMatch: e.target.value }))
              }
              placeholder="Why this stop belongs in your trip"
              className="w-full bg-[var(--bg)] text-sm px-3 py-2 rounded-lg border border-[var(--border)] focus:border-[var(--accent2)] text-[var(--text)] placeholder:text-[var(--text-muted)]/75"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--border)] bg-[var(--bg)] shrink-0 select-none">
          <button
            type="button"
            onClick={() => setIsFormOpen(false)}
            className="px-4 py-2 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface2)] border border-[var(--border)] text-[var(--text)] font-medium text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="px-5 py-2 rounded-lg bg-[var(--accent2)] hover:bg-[var(--accent2-hover)] disabled:opacity-40 text-white font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            {editingPlace ? "Save changes" : "Add spot"}
          </button>
        </div>
      </form>
    </div>
  );
}
