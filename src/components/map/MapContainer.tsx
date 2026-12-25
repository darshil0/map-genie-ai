/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Layers, MapPin, X } from "lucide-react";
import { Place, MapLocation, MapStyleId } from "../../types";
import { getPlaceDay, hasValidCoordinates as hasValidCoords } from "../../utils/route";
import {
  getDayColor,
  MAP_STYLE_BY_ID,
  MAP_STYLES,
} from "../../constants/mapStyles";
import WeatherWidget from "./WeatherWidget";

interface MapContainerProps {
  places: Place[];
  activePlaceId: string | null;
  hoveredPlaceId?: string | null;
  onPlaceClick: (place: Place) => void;
  onPlaceHover?: (placeId: string | null) => void;
  centerLocation: MapLocation | null;
  showRouteLines?: boolean;
  showGridLines?: boolean;
  mapStyle: MapStyleId;
  onMapStyleChange: (style: MapStyleId) => void;
  isPinMode: boolean;
  onTogglePinMode: () => void;
  onMapPinClick: (lat: number, lng: number) => void;
}

export default function MapContainer({
  places,
  activePlaceId,
  hoveredPlaceId = null,
  onPlaceClick,
  onPlaceHover,
  centerLocation,
  showRouteLines = true,
  showGridLines = true,
  mapStyle,
  onMapStyleChange,
  isPinMode,
  onTogglePinMode,
  onMapPinClick,
}: MapContainerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const styleMenuRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const routePolylinesRef = useRef<L.Polyline[]>([]);
  const [isStyleMenuOpen, setIsStyleMenuOpen] = useState(false);

  // Capture latest callbacks and places map in refs to avoid stale closures in Leaflet event handlers
  const onPlaceClickRef = useRef(onPlaceClick);
  const onPlaceHoverRef = useRef(onPlaceHover);
  const onMapPinClickRef = useRef(onMapPinClick);
  const onTogglePinModeRef = useRef(onTogglePinMode);
  const isPinModeRef = useRef(isPinMode);
  const placesByIdRef = useRef<Record<string, Place>>({});

  useEffect(() => {
    onPlaceClickRef.current = onPlaceClick;
    onPlaceHoverRef.current = onPlaceHover;
    onMapPinClickRef.current = onMapPinClick;
    onTogglePinModeRef.current = onTogglePinMode;
    isPinModeRef.current = isPinMode;
  }, [onPlaceClick, onPlaceHover, onMapPinClick, onTogglePinMode, isPinMode]);

  useEffect(() => {
    const nextMap: Record<string, Place> = {};
    places.forEach((p) => {
      nextMap[p.id] = p;
    });
    placesByIdRef.current = nextMap;
  }, [places]);

  // 1. Initial Map Setup
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Default map viewport only (does not invent any pin or weather location)
    const initialLat =
      centerLocation && hasValidCoords(centerLocation.latitude, centerLocation.longitude)
        ? centerLocation.latitude
        : 52.3676;
    const initialLng =
      centerLocation && hasValidCoords(centerLocation.latitude, centerLocation.longitude)
        ? centerLocation.longitude
        : 4.9041;

    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      attributionControl: true,
    }).setView([initialLat, initialLng], 13);

    // Zoom controls on bottom right to clear space
    L.control.zoom({ position: "bottomright" }).addTo(map);

    // Initial map tile layer
    const initialStyle = MAP_STYLE_BY_ID[mapStyle] || MAP_STYLE_BY_ID.light;
    const tileLayer = L.tileLayer(initialStyle.url, {
      attribution: initialStyle.attribution,
      maxZoom: initialStyle.maxZoom,
    }).addTo(map);
    tileLayerRef.current = tileLayer;

    // Click anywhere on map to drop a pin when Pin Mode is active
    map.on("click", (e: L.LeafletMouseEvent) => {
      if (isPinModeRef.current) {
        onMapPinClickRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapInstanceRef.current = map;

    // Implement ResizeObserver to handle responsiveness and map size invalidation
    const resizeObserver = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize({ animate: true });
      }
    });

    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
      }
    };
  }, []);

  // 1b. Switch base tile layer when mapStyle changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const spec = MAP_STYLE_BY_ID[mapStyle] || MAP_STYLE_BY_ID.light;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const nextLayer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
    }).addTo(map);
    nextLayer.bringToBack();
    tileLayerRef.current = nextLayer;
  }, [mapStyle]);

  // 1c. Toggle crosshair cursor while drop-pin mode is active
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    container.style.cursor = isPinMode ? "crosshair" : "";
    return () => {
      container.style.cursor = "";
    };
  }, [isPinMode]);

  // 1d. Close style menu on outside click
  useEffect(() => {
    if (!isStyleMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        styleMenuRef.current &&
        !styleMenuRef.current.contains(e.target as Node)
      ) {
        setIsStyleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isStyleMenuOpen]);

  // 1e. Close style menu or cancel pin mode on Escape
  useEffect(() => {
    if (!isStyleMenuOpen && !isPinMode) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isStyleMenuOpen) {
        setIsStyleMenuOpen(false);
      } else if (isPinModeRef.current) {
        onTogglePinModeRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isStyleMenuOpen, isPinMode]);

  // 2. Center & Smoothly Fly To the active location when requested
  useEffect(() => {
    if (
      !mapInstanceRef.current ||
      !centerLocation ||
      !hasValidCoords(centerLocation.latitude, centerLocation.longitude)
    ) {
      return;
    }
    mapInstanceRef.current.setView(
      [centerLocation.latitude, centerLocation.longitude],
      mapInstanceRef.current.getZoom() ?? 13,
      { animate: true, duration: 1.5 },
    );
  }, [centerLocation]);

  // 3. Keep Leaflet Markers Sync with Places list
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // A. Identify places to remove (deleted or lacking valid resolved coordinates)
    const plottableIds = new Set(
      places
        .filter((p) => hasValidCoords(p.latitude, p.longitude))
        .map((p) => p.id),
    );
    Object.keys(markersRef.current).forEach((id) => {
      if (!plottableIds.has(id)) {
        markersRef.current[id].remove();
        delete markersRef.current[id];
      }
    });

    // B. Add or update markers only for places with valid coordinates (0 is valid)
    places.forEach((place, placeIndex) => {
      if (
        !hasValidCoords(place.latitude, place.longitude) ||
        place.latitude === null ||
        place.longitude === null
      ) {
        return;
      }

      const lat = place.latitude;
      const lng = place.longitude;
      const isResolved = place.geocodingStatus === "success";
      const isActive = place.id === activePlaceId;
      const isHovered = place.id === hoveredPlaceId;

      // Calculate sequential routing sequence number matching the planner workspace
      const routeSeqNumber = placeIndex + 1;

      // Category color mapping for crisp map pins
      const catColorSpec: Record<
        string,
        { border: string; activeStroke: string }
      > = {
        cafe: {
          border: "border-indigo-600",
          activeStroke: "ring-indigo-500/35",
        },
        restaurant: {
          border: "border-rose-600",
          activeStroke: "ring-rose-500/35",
        },
        museum: {
          border: "border-purple-600",
          activeStroke: "ring-purple-500/35",
        },
        temple: {
          border: "border-amber-600",
          activeStroke: "ring-amber-500/35",
        },
        park: {
          border: "border-emerald-600",
          activeStroke: "ring-emerald-500/35",
        },
        "scenic-overlook": {
          border: "border-sky-600",
          activeStroke: "ring-sky-500/35",
        },
        historic: {
          border: "border-yellow-600",
          activeStroke: "ring-yellow-500/35",
        },
        custom: {
          border: "border-slate-600",
          activeStroke: "ring-slate-500/35",
        },
      };

      const spec = catColorSpec[place.category] || catColorSpec.custom;

      // Build marker icon using DOM nodes and textContent (prevents HTML injection)
      const iconWrapper = document.createElement("div");
      iconWrapper.className = "relative flex items-center justify-center";

      const pinCircle = document.createElement("div");
      if (isActive) {
        pinCircle.className = `flex items-center justify-center w-10 h-10 rounded-full transition-transform duration-200 shadow-lg bg-white border-2 ${spec.border} text-xl scale-115 z-50 ring-4 ${spec.activeStroke} cursor-pointer`;
      } else if (isHovered) {
        pinCircle.className = `flex items-center justify-center w-10 h-10 rounded-full transition-transform duration-200 shadow-md bg-white border-2 ${spec.border} text-xl scale-110 z-40 ring-2 ${spec.activeStroke} cursor-pointer`;
      } else if (!isResolved) {
        pinCircle.className =
          "flex items-center justify-center w-10 h-10 rounded-full transition-transform duration-200 shadow-sm bg-amber-50 border border-amber-400 opacity-95 text-lg cursor-pointer hover:scale-105";
      } else {
        pinCircle.className =
          "flex items-center justify-center w-10 h-10 rounded-full transition-transform duration-200 shadow-md bg-white border border-slate-300 hover:border-slate-500 text-lg cursor-pointer hover:scale-105";
      }

      const emojiSpan = document.createElement("span");
      emojiSpan.textContent = place.emoji || "📍";
      pinCircle.appendChild(emojiSpan);
      iconWrapper.appendChild(pinCircle);

      if (!isResolved) {
        const locatingBadge = document.createElement("div");
        locatingBadge.className =
          "absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-600 text-[9px] font-bold text-white border border-white shadow-sm";
        locatingBadge.textContent = place.geocodingStatus === "error" ? "!" : "…";
        iconWrapper.appendChild(locatingBadge);
      }

      if (isResolved) {
        const dayColor = getDayColor(getPlaceDay(place));
        const seqBadge = document.createElement("div");
        seqBadge.className =
          "absolute -top-1 -left-1 flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-mono tabular-nums font-semibold text-white border border-white shadow-sm";
        seqBadge.style.backgroundColor = dayColor;
        seqBadge.textContent = String(routeSeqNumber);
        iconWrapper.appendChild(seqBadge);
      }

      const customEmojiIcon = L.divIcon({
        html: iconWrapper,
        className: "custom-map-icon",
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });

      // Build Leaflet popup using DOM nodes and textContent (prevents XSS)
      const popupContent = document.createElement("div");
      popupContent.className = "p-3.5 select-none min-w-[200px] max-w-[260px]";

      const popupHeader = document.createElement("div");
      popupHeader.className =
        "flex items-center gap-2 font-display font-bold text-slate-900 text-sm leading-snug";

      const popupEmoji = document.createElement("span");
      popupEmoji.className = "text-lg shrink-0";
      popupEmoji.textContent = place.emoji || "📍";
      popupHeader.appendChild(popupEmoji);

      const popupName = document.createElement("span");
      popupName.className = "text-slate-900 font-bold truncate";
      popupName.textContent = place.name;
      popupHeader.appendChild(popupName);
      popupContent.appendChild(popupHeader);

      const popupMeta = document.createElement("div");
      popupMeta.className =
        "mt-1 text-[11px] text-slate-500 font-sans flex items-center gap-1.5";
      const spotNumEl = document.createElement("span");
      spotNumEl.className = "font-mono tabular-nums font-semibold";
      spotNumEl.style.color = getDayColor(getPlaceDay(place));
      const dayNum = getPlaceDay(place);
      spotNumEl.textContent = place.timeSlot
        ? `Day ${dayNum} · ${place.timeSlot}`
        : `Day ${dayNum} · Stop ${routeSeqNumber}`;
      popupMeta.appendChild(spotNumEl);

      const metaSep = document.createElement("span");
      metaSep.textContent = "·";
      popupMeta.appendChild(metaSep);

      const popupCategory = document.createElement("span");
      popupCategory.className = "capitalize";
      popupCategory.textContent = place.category.replace(/-/g, " ");
      popupMeta.appendChild(popupCategory);
      popupContent.appendChild(popupMeta);

      if (place.description) {
        const popupDesc = document.createElement("p");
        popupDesc.className =
          "mt-2 text-xs text-slate-700 leading-relaxed font-sans";
        popupDesc.textContent = place.description;
        popupContent.appendChild(popupDesc);
      }

      const popupFooter = document.createElement("div");
      popupFooter.className =
        "mt-2.5 text-[11px] font-sans text-slate-500 border-t border-slate-200 pt-2 flex items-center justify-between";

      const popupStatus = document.createElement("span");
      if (place.geocodingStatus === "success") {
        popupStatus.className = "text-teal-700 font-medium";
        popupStatus.textContent = "Mapped";
      } else if (place.geocodingStatus === "loading") {
        popupStatus.className = "text-amber-700 font-medium";
        popupStatus.textContent = "Locating...";
      } else if (place.geocodingStatus === "error") {
        popupStatus.className = "text-rose-700 font-medium";
        popupStatus.textContent = "Location unavailable";
      } else {
        popupStatus.className = "text-slate-600 font-medium";
        popupStatus.textContent = "Pending";
      }
      popupFooter.appendChild(popupStatus);

      popupContent.appendChild(popupFooter);

      if (markersRef.current[place.id]) {
        // Update existing marker's position + appearance
        const marker = markersRef.current[place.id];
        marker.setLatLng([lat, lng]);
        marker.setIcon(customEmojiIcon);

        // Refresh popup content in case description or name changes dynamically
        marker.bindPopup(popupContent, { closeButton: false });

        // Dynamically adjust zIndexOffset so active/hovered markers sits on top
        if (isActive) {
          marker.setZIndexOffset(1000);
        } else if (isHovered) {
          marker.setZIndexOffset(800);
        } else {
          marker.setZIndexOffset(0);
        }
      } else {
        // Create new marker with handlers reading latest place by ID (prevents stale closure)
        const placeId = place.id;
        const marker = L.marker([lat, lng], { icon: customEmojiIcon }).addTo(
          map,
        );

        marker.on("click", () => {
          const latestPlace = placesByIdRef.current[placeId];
          if (latestPlace) {
            onPlaceClickRef.current?.(latestPlace);
          }
        });

        marker.on("mouseover", () => {
          onPlaceHoverRef.current?.(placeId);
        });

        marker.on("mouseout", () => {
          onPlaceHoverRef.current?.(null);
        });

        marker.bindPopup(popupContent, { closeButton: false });
        markersRef.current[placeId] = marker;
      }
    });
  }, [places, activePlaceId, hoveredPlaceId]);

  // 4. Fire popup or pan map when activePlaceId changes inside core view
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (!activePlaceId) {
      mapInstanceRef.current.closePopup();
      return;
    }
    const activeMarker = markersRef.current[activePlaceId];
    if (activeMarker) {
      const latlng = activeMarker.getLatLng();
      mapInstanceRef.current.setView(
        [latlng.lat, latlng.lng],
        Math.max(mapInstanceRef.current.getZoom() ?? 14, 15),
        {
          animate: true,
          duration: 1.2,
        },
      );
      activeMarker.openPopup();
    }
  }, [activePlaceId]);

  // 5. Automatically adjust map zoom level to include all active markers whenever a new list of places is generated/updated.
  // Order-invariant key prevents map jumping on simple sequencing tasks.
  const placesBoundsTrackingKey = [...places]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => `${p.id}-${p.latitude}-${p.longitude}`)
    .join(",");

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || places.length === 0) return;

    const validCoordinates = places
      .map((p) => {
        if (
          hasValidCoords(p.latitude, p.longitude) &&
          p.latitude !== null &&
          p.longitude !== null
        ) {
          return L.latLng(p.latitude, p.longitude);
        }
        return null;
      })
      .filter((loc): loc is L.LatLng => loc !== null);

    if (validCoordinates.length > 0) {
      const bounds = L.latLngBounds(validCoordinates);
      map.fitBounds(bounds, {
        padding: [60, 60],
        maxZoom: 15,
        animate: true,
        duration: 1.5,
      });
    }
  }, [placesBoundsTrackingKey]);

  // 6. Draw/Update the route polyline connecting places sequentially
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous polylines
    routePolylinesRef.current.forEach((line) => line.remove());
    routePolylinesRef.current = [];

    if (!showRouteLines) return;

    // Draw color-coded polylines per day so multi-day itineraries read clearly on the map
    const byDay = new Map<number, [number, number][]>();
    places.forEach((place) => {
      if (
        hasValidCoords(place.latitude, place.longitude) &&
        place.latitude !== null &&
        place.longitude !== null
      ) {
        const day = getPlaceDay(place);
        const list = byDay.get(day) ?? [];
        list.push([place.latitude, place.longitude]);
        byDay.set(day, list);
      }
    });

    const created: L.Polyline[] = [];
    byDay.forEach((latLngs, day) => {
      if (latLngs.length < 2) return;
      const color = getDayColor(day);
      const glowLine = L.polyline(latLngs, {
        color,
        weight: 8,
        opacity: 0.16,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(map);
      const coreLine = L.polyline(latLngs, {
        color,
        weight: 3,
        opacity: 0.88,
        lineJoin: "round",
        lineCap: "round",
        dashArray: "7, 7",
      }).addTo(map);
      created.push(glowLine, coreLine);
    });

    routePolylinesRef.current = created;

    return () => {
      routePolylinesRef.current.forEach((line) => line.remove());
      routePolylinesRef.current = [];
    };
  }, [places, showRouteLines]);

  return (
    <div className="w-full h-full relative overflow-hidden bg-[var(--bg)]">
      {/* Subtle cartographic coordinate grid overlay */}
      {showGridLines && !MAP_STYLE_BY_ID[mapStyle]?.isDark && (
        <div
          className="absolute inset-0 z-10 pointer-events-none map-grid-overlay"
          aria-hidden="true"
        />
      )}

      {/* Top-left badge & map action controls */}
      <div className="absolute top-3.5 left-3.5 z-40 flex flex-col items-start gap-2 max-w-[calc(100%-225px)] sm:max-w-[290px]">
        {centerLocation && (
          <div className="bg-[var(--surface-blur)] backdrop-blur-md px-3 py-1.5 rounded-xl border border-[var(--border)] shadow-[var(--shadow-md)] text-xs text-[var(--text)] select-none flex items-center gap-1.5 max-w-full">
            <span className="text-[var(--text-muted)] shrink-0">Center</span>
            <span className="font-semibold truncate" title={centerLocation.name}>
              {centerLocation.name}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 select-none">
          {/* Map Style Switcher */}
          <div ref={styleMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsStyleMenuOpen((prev) => !prev)}
              aria-expanded={isStyleMenuOpen}
              aria-label="Switch map style"
              title="Switch map style"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--surface-blur)] backdrop-blur-md border border-[var(--border)] hover:border-[var(--border-strong)] shadow-[var(--shadow-sm)] text-xs font-medium text-[var(--text)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>{MAP_STYLE_BY_ID[mapStyle]?.label || "Light"}</span>
            </button>

            {isStyleMenuOpen && (
              <div
                role="menu"
                aria-label="Map styles"
                className="mt-1.5 absolute left-0 min-w-[120px] rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)] p-1 z-50"
              >
                {MAP_STYLES.map((style) => {
                  const selected = style.id === mapStyle;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        onMapStyleChange(style.id);
                        setIsStyleMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? "bg-[var(--surface2)] text-[var(--accent)] font-semibold"
                          : "text-[var(--text)] hover:bg-[var(--bg)] font-medium"
                      }`}
                    >
                      <span>{style.label}</span>
                      {selected && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Drop Pin Mode Toggle */}
          <button
            type="button"
            onClick={onTogglePinMode}
            aria-pressed={isPinMode}
            title={
              isPinMode
                ? "Cancel map pin placement"
                : "Click anywhere on the map to add a custom stop"
            }
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-[var(--shadow-sm)] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap backdrop-blur-md ${
              isPinMode
                ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                : "bg-[var(--surface-blur)] border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)]"
            }`}
          >
            {isPinMode ? (
              <>
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>Cancel pin</span>
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 text-[var(--accent2)] shrink-0" />
                <span>Drop pin</span>
              </>
            )}
          </button>
        </div>

        {isPinMode && (
          <div
            role="status"
            className="px-2.5 py-1 rounded-lg bg-[var(--surface-blur)] backdrop-blur-md border border-[var(--accent)]/40 text-[11px] font-medium text-[var(--accent)] shadow-[var(--shadow-sm)]"
          >
            Click anywhere on the map to add a spot
          </div>
        )}
      </div>

      {/* Live weather overlay */}
      {(() => {
        const firstValidPlace = places.find((p) =>
          hasValidCoords(p.latitude, p.longitude),
        );
        const weatherCenter =
          centerLocation &&
          hasValidCoords(centerLocation.latitude, centerLocation.longitude)
            ? centerLocation
            : firstValidPlace &&
                firstValidPlace.latitude !== null &&
                firstValidPlace.longitude !== null
              ? {
                  name: firstValidPlace.name,
                  latitude: firstValidPlace.latitude,
                  longitude: firstValidPlace.longitude,
                }
              : null;

        if (!weatherCenter) return null;

        return (
          <div className="absolute top-3.5 right-3.5 z-40">
            <WeatherWidget
              latitude={weatherCenter.latitude}
              longitude={weatherCenter.longitude}
              locationName={weatherCenter.name}
            />
          </div>
        );
      })()}

      <div
        id="map-genie-canvas"
        ref={mapContainerRef}
        className="w-full h-full z-0"
      />
    </div>
  );
}
