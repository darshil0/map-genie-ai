/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MapStyleId } from "../types";

export interface MapStyleSpec {
  id: MapStyleId;
  label: string;
  url: string;
  attribution: string;
  maxZoom: number;
  isDark: boolean;
}

export const MAP_STYLES: MapStyleSpec[] = [
  {
    id: "light",
    label: "Light",
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
    isDark: false,
  },
  {
    id: "street",
    label: "Street",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    isDark: false,
  },
  {
    id: "terrain",
    label: "Terrain",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
    maxZoom: 17,
    isDark: false,
  },
  {
    id: "dark",
    label: "Dark",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 20,
    isDark: true,
  },
];

export const MAP_STYLE_BY_ID: Record<MapStyleId, MapStyleSpec> = {
  light: MAP_STYLES[0],
  street: MAP_STYLES[1],
  terrain: MAP_STYLES[2],
  dark: MAP_STYLES[3],
};

export const DAY_COLORS = [
  "#4338ca", // Day 1: Indigo
  "#0f766e", // Day 2: Teal
  "#be123c", // Day 3: Rose
  "#b45309", // Day 4: Amber
  "#7c3aed", // Day 5: Violet
  "#0369a1", // Day 6: Sky
  "#047857", // Day 7: Emerald
  "#475569", // Day 8+: Slate
];

export function getDayColor(day: number): string {
  const index = Math.max(0, (Math.floor(day) - 1) % DAY_COLORS.length);
  return DAY_COLORS[index];
}
