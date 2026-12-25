/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StarterPrompt {
  text: string;
  icon: string;
}

export interface CategoryChip {
  id: string;
  label: string;
  emoji: string;
  color: string;
}

export const ALL_CATEGORY_IDS: string[] = [
  "cafe",
  "restaurant",
  "museum",
  "temple",
  "park",
  "scenic-overlook",
  "historic",
  "custom",
];

export const STARTER_PROMPTS: StarterPrompt[] = [
  { text: "Cozy coffee shops in Amsterdam", icon: "☕" },
  { text: "Hidden temples near Kyoto", icon: "🛕" },
  { text: "Scenic clifftop vistas near Mallorca", icon: "⛰️" },
  { text: "Art deco buildings in Miami", icon: "🌴" },
];

export const CATEGORY_EMOJIS: Record<string, string> = {
  cafe: "☕",
  restaurant: "🍣",
  museum: "🖼️",
  temple: "⛩️",
  park: "🌳",
  "scenic-overlook": "🌄",
  historic: "🏰",
  custom: "📍",
};

export const CATEGORY_LABELS: Record<string, string> = {
  cafe: "Cafe",
  restaurant: "Dining",
  museum: "Museum",
  temple: "Temple",
  park: "Park",
  "scenic-overlook": "Overlook",
  historic: "Historic",
  custom: "Custom",
};

export const CATEGORY_CHIPS: CategoryChip[] = [
  {
    id: "cafe",
    label: "Cafes",
    emoji: "☕",
    color: "text-indigo-900 bg-indigo-50 border-indigo-200 hover:bg-indigo-100/70",
  },
  {
    id: "restaurant",
    label: "Dining",
    emoji: "🍣",
    color: "text-indigo-900 bg-indigo-50 border-indigo-200 hover:bg-indigo-100/70",
  },
  {
    id: "museum",
    label: "Museums",
    emoji: "🖼️",
    color: "text-indigo-900 bg-indigo-50 border-indigo-200 hover:bg-indigo-100/70",
  },
  {
    id: "temple",
    label: "Temples",
    emoji: "⛩️",
    color: "text-indigo-900 bg-indigo-50 border-indigo-200 hover:bg-indigo-100/70",
  },
  {
    id: "park",
    label: "Parks",
    emoji: "🌳",
    color: "text-teal-900 bg-teal-50 border-teal-200 hover:bg-teal-100/70",
  },
  {
    id: "scenic-overlook",
    label: "Vistas",
    emoji: "🌄",
    color: "text-teal-900 bg-teal-50 border-teal-200 hover:bg-teal-100/70",
  },
  {
    id: "historic",
    label: "Historic",
    emoji: "🏰",
    color: "text-slate-900 bg-slate-100 border-slate-300 hover:bg-slate-200/70",
  },
  {
    id: "custom",
    label: "Custom",
    emoji: "📍",
    color: "text-slate-900 bg-slate-100 border-slate-300 hover:bg-slate-200/70",
  },
];
