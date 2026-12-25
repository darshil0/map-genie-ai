/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef } from "react";
import L from "leaflet";
import { Place, MapLocation } from "../types";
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
}

function hasValidCoords(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  return (
    typeof lat === "number" &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === "number" &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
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
}: MapContainerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const routePolylinesRef = useRef<L.Polyline[]>([]);

  // Capture latest callbacks and places map in refs to avoid stale closures in Leaflet event handlers
  const onPlaceClickRef = useRef(onPlaceClick);
  const onPlaceHoverRef = useRef(onPlaceHover);
  const placesByIdRef = useRef<Record<string, Place>>({});

  useEffect(() => {
    onPlaceClickRef.current = onPlaceClick;
    onPlaceHoverRef.current = onPlaceHover;
  }, [onPlaceClick, onPlaceHover]);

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

    // Beautiful premium light tiles (CartoDB Positron)
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 20,
      },
    ).addTo(map);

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
      }
    };
  }, []);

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
        const seqBadge = document.createElement("div");
        seqBadge.className =
          "absolute -top-1 -left-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-indigo-700 text-[10px] font-mono tabular-nums font-semibold text-white border border-white shadow-sm";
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
      spotNumEl.className = "font-mono tabular-nums font-semibold text-indigo-700";
      spotNumEl.textContent = `Stop ${routeSeqNumber}`;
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

    // Filter places that have valid coordinates in their defined order (0 is valid)
    const latLngs = places
      .map((place) => {
        if (
          hasValidCoords(place.latitude, place.longitude) &&
          place.latitude !== null &&
          place.longitude !== null
        ) {
          return [place.latitude, place.longitude] as [number, number];
        }
        return null;
      })
      .filter((coord): coord is [number, number] => coord !== null);

    if (latLngs.length > 1) {
      // Soft underlay for clear legibility over street labels
      const glowLine = L.polyline(latLngs, {
        color: "#4338ca",
        weight: 8,
        opacity: 0.14,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(map);

      // Core dashed route line
      const coreLine = L.polyline(latLngs, {
        color: "#4338ca",
        weight: 3,
        opacity: 0.85,
        lineJoin: "round",
        lineCap: "round",
        dashArray: "7, 7",
      }).addTo(map);

      routePolylinesRef.current = [glowLine, coreLine];
    }

    return () => {
      routePolylinesRef.current.forEach((line) => line.remove());
      routePolylinesRef.current = [];
    };
  }, [places, showRouteLines]);

  return (
    <div className="w-full h-full relative overflow-hidden bg-[var(--bg)]">
      {/* Subtle cartographic coordinate grid overlay */}
      {showGridLines && (
        <div
          className="absolute inset-0 z-10 pointer-events-none map-grid-overlay"
          aria-hidden="true"
        />
      )}

      {/* Active map center badge */}
      {centerLocation && (
        <div className="absolute top-3.5 left-3.5 z-40 max-w-[calc(100%-225px)] sm:max-w-[280px] bg-[var(--surface-blur)] backdrop-blur-md px-3 py-1.5 rounded-xl border border-[var(--border)] shadow-[var(--shadow-md)] text-xs text-[var(--text)] select-none flex items-center gap-1.5">
          <span className="text-[var(--text-muted)] shrink-0">Center</span>
          <span className="font-semibold truncate" title={centerLocation.name}>
            {centerLocation.name}
          </span>
        </div>
      )}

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
