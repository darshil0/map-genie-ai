/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from "react";
import { Sparkles, X } from "lucide-react";
import { Place } from "../types";

interface PlaceFormProps {
  editingPlace: Place | null;
  formData: {
    name: string;
    description: string;
    address: string;
    category: string;
    emoji: string;
    whyMatch: string;
  };
  setFormData: React.Dispatch<
    React.SetStateAction<{
      name: string;
      description: string;
      address: string;
      category: string;
      emoji: string;
      whyMatch: string;
    }>
  >;
  setIsFormOpen: (val: boolean) => void;
  handleSaveCustomPlace: () => void;
  categoryEmojis: Record<string, string>;
}

export default function PlaceForm({
  editingPlace,
  formData,
  setFormData,
  setIsFormOpen,
  handleSaveCustomPlace,
  categoryEmojis,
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

  const canSave = formData.name.trim().length > 0 && formData.address.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-sm"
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
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[var(--border)] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3 select-none">
          <h3
            id="place-form-modal-title"
            className="font-display font-bold text-sm text-[var(--text)] flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span>
              {editingPlace
                ? `Edit Spot: ${editingPlace.name}`
                : "Add Spot from Scratch"}
            </span>
          </h3>
          <button
            type="button"
            onClick={() => setIsFormOpen(false)}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5 text-left">
          <div>
            <label
              htmlFor="place-name-input"
              className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
            >
              Spot Name *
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
              placeholder="e.g. My Secret Courtyard Tea"
              className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] font-sans"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="place-category-select"
                className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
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
                className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] font-sans"
              >
                <option value="cafe">☕ Cafe</option>
                <option value="restaurant">🍣 Restaurant</option>
                <option value="museum">🖼️ Museum</option>
                <option value="temple">⛩️ Temple</option>
                <option value="park">🌳 Park</option>
                <option value="scenic-overlook">🌄 Scenic Overlook</option>
                <option value="historic">🏰 Historic Site</option>
                <option value="custom">📍 Custom Spot</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="place-emoji-input"
                className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
              >
                Icon Emoji
              </label>
              <input
                id="place-emoji-input"
                type="text"
                value={formData.emoji}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, emoji: e.target.value }))
                }
                placeholder="e.g. 🏮"
                maxLength={4}
                className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] text-center font-sans"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="place-address-input"
              className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
            >
              Geocodable Address *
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
              className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] font-sans"
            />
            <span className="text-[10px] text-[var(--text-muted)] font-sans mt-1 block leading-snug">
              We will locate this marker automatically via OpenStreetMap Nominatim.
            </span>
          </div>

          <div>
            <label
              htmlFor="place-description-input"
              className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
            >
              Description
            </label>
            <textarea
              id="place-description-input"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="Add outstanding details, highlights, or tips..."
              rows={3}
              className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] font-sans resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="place-match-input"
              className="block text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-wider mb-1 font-bold"
            >
              Personal Note / Recommendation Vibe
            </label>
            <input
              id="place-match-input"
              type="text"
              value={formData.whyMatch}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, whyMatch: e.target.value }))
              }
              placeholder="Why this spot belongs in your journey"
              className="w-full bg-[var(--bg)] text-xs p-2.5 rounded-lg border border-[var(--border)] focus:border-indigo-600 focus:outline-none text-[var(--text)] font-sans"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-3 border-t border-[var(--border)] select-none">
          <button
            type="submit"
            disabled={!canSave}
            className="flex-grow py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-semibold text-xs transition-all shadow-md cursor-pointer"
          >
            {editingPlace ? "Save Changes" : "Add Spot"}
          </button>
          <button
            type="button"
            onClick={() => setIsFormOpen(false)}
            className="px-5 py-2.5 rounded-xl bg-[var(--surface2)] hover:bg-slate-200 border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] font-semibold text-xs transition-all cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
