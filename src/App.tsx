/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Place, Message, MapLocation, SavedRoute } from "./types";
import { geocodeAddress } from "./utils/geocoder";
import { computeLegDistancesKm, computeTotalDistanceKm } from "./utils/route";
import { US_STATES_DATA } from "./data/usStatesData";
import ControlPanel from "./components/ControlPanel";
import MapPanel from "./components/MapPanel";
import AssistantPanel from "./components/AssistantPanel";
import PlaceForm from "./components/PlaceForm";
import MobileNav from "./components/MobileNav";

const STARTER_PROMPTS = [
  { text: "Cozy coffee shops in Amsterdam", icon: "☕" },
  { text: "Hidden temples near Kyoto", icon: "🛕" },
  { text: "Scenic clifftop vistas near Mallorca", icon: "⛰️" },
  { text: "Art deco buildings in Miami", icon: "🌴" },
];

const CATEGORY_EMOJIS: Record<string, string> = {
  cafe: "☕",
  restaurant: "🍣",
  museum: "🖼️",
  temple: "⛩️",
  park: "🌳",
  "scenic-overlook": "🌄",
  historic: "🏰",
  custom: "📍",
};

const CATEGORY_LABELS: Record<string, string> = {
  cafe: "☕ Cafes",
  restaurant: "🍣 Dining",
  museum: "🖼️ Museums",
  temple: "⛩️ Temples",
  park: "🌳 Parks",
  "scenic-overlook": "🌄 Vistas",
  historic: "🏰 Historic",
  custom: "📍 Handcrafted",
};

const CATEGORY_CHIPS = [
  {
    id: "cafe",
    label: "Cafes",
    emoji: "☕",
    color:
      "text-indigo-700 bg-indigo-50 border-indigo-200 hover:border-indigo-400 hover:bg-indigo-100/60 font-medium",
  },
  {
    id: "restaurant",
    label: "Dining",
    emoji: "🍣",
    color:
      "text-rose-700 bg-rose-50 border-rose-200 hover:border-rose-400 hover:bg-rose-100/60 font-medium",
  },
  {
    id: "museum",
    label: "Museums",
    emoji: "🖼️",
    color:
      "text-purple-700 bg-purple-50 border-purple-200 hover:border-purple-400 hover:bg-purple-100/60 font-medium",
  },
  {
    id: "temple",
    label: "Temples",
    emoji: "⛩️",
    color:
      "text-amber-800 bg-amber-50 border-amber-200 hover:border-amber-400 hover:bg-amber-100/60 font-medium",
  },
  {
    id: "park",
    label: "Parks",
    emoji: "🌳",
    color:
      "text-emerald-800 bg-emerald-50 border-emerald-200 hover:border-emerald-400 hover:bg-emerald-100/60 font-medium",
  },
  {
    id: "scenic-overlook",
    label: "Vistas",
    emoji: "🌄",
    color:
      "text-sky-700 bg-sky-50 border-sky-200 hover:border-sky-400 hover:bg-sky-100/60 font-medium",
  },
  {
    id: "historic",
    label: "Historic",
    emoji: "🏰",
    color:
      "text-yellow-800 bg-yellow-50 border-yellow-200 hover:border-yellow-400 hover:bg-yellow-100/60 font-medium",
  },
  {
    id: "custom",
    label: "Custom Pins",
    emoji: "📍",
    color:
      "text-slate-800 bg-slate-100 border-slate-300 hover:border-slate-400 hover:bg-slate-200/60 font-medium",
  },
];

function isValidLat(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isValidLng(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -180 && value <= 180;
}

function hasValidCoords(
  lat: unknown,
  lng: unknown,
): lat is number {
  return isValidLat(lat) && isValidLng(lng);
}

function safeJsonParse(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isValidLocation(value: unknown): value is MapLocation {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.name === "string" &&
    isValidLat(obj.latitude) &&
    isValidLng(obj.longitude)
  );
}

const VALID_GEOCODING_STATUSES = new Set(["idle", "loading", "success", "error"]);

function isValidPlace(value: unknown): value is Place {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  const latValid = obj.latitude === null || isValidLat(obj.latitude);
  const lngValid = obj.longitude === null || isValidLng(obj.longitude);
  return (
    typeof obj.id === "string" &&
    typeof obj.name === "string" &&
    typeof obj.description === "string" &&
    typeof obj.whyMatch === "string" &&
    typeof obj.emoji === "string" &&
    typeof obj.address === "string" &&
    latValid &&
    lngValid &&
    typeof obj.geocodingStatus === "string" &&
    VALID_GEOCODING_STATUSES.has(obj.geocodingStatus) &&
    typeof obj.category === "string"
  );
}

function normalizePlace(value: unknown): Place | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (typeof obj.id !== "string" || typeof obj.name !== "string" || typeof obj.address !== "string") {
    return null;
  }
  const hasCoords = isValidLat(obj.latitude) && isValidLng(obj.longitude);
  const rawStatus = typeof obj.geocodingStatus === "string" && VALID_GEOCODING_STATUSES.has(obj.geocodingStatus)
    ? (obj.geocodingStatus as Place["geocodingStatus"])
    : hasCoords
      ? "success"
      : "idle";
  const candidate: Place = {
    id: obj.id,
    name: obj.name,
    description: typeof obj.description === "string" ? obj.description : "",
    whyMatch: typeof obj.whyMatch === "string" ? obj.whyMatch : "",
    emoji: typeof obj.emoji === "string" ? obj.emoji : "📍",
    address: obj.address,
    latitude: hasCoords ? (obj.latitude as number) : null,
    longitude: hasCoords ? (obj.longitude as number) : null,
    geocodingStatus: rawStatus === "success" && !hasCoords ? "error" : rawStatus,
    category: typeof obj.category === "string" ? obj.category : "custom",
  };
  return isValidPlace(candidate) ? candidate : null;
}

function isValidMessage(value: unknown): value is Message {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === "string" &&
    (obj.sender === "user" || obj.sender === "assistant") &&
    typeof obj.text === "string" &&
    typeof obj.timestamp === "string"
  );
}

function normalizeSavedRoute(value: unknown): SavedRoute | null {
  if (typeof value !== "object" || value === null) return null;
  const obj = value as Record<string, unknown>;
  if (typeof obj.name !== "string" || !Array.isArray(obj.places)) return null;
  const normalizedPlaces = obj.places
    .map(normalizePlace)
    .filter((p): p is Place => p !== null);
  const center =
    obj.centerLocation === null || obj.centerLocation === undefined
      ? null
      : isValidLocation(obj.centerLocation)
        ? obj.centerLocation
        : null;
  return {
    name: obj.name,
    places: normalizedPlaces,
    centerLocation: center,
  };
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [currentLocation, setCurrentLocation] = useState<MapLocation | null>(
    null,
  );
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState("");
  const [mapSearchQuery, setMapSearchQuery] = useState("");
  const [isSearchingMap, setIsSearchingMap] = useState(false);
  const [mapSearchError, setMapSearchError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState<"map" | "chat" | null>(
    null,
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Layout states (3 Panels / 4 Mobile Tabs / Layers)
  const [activeTab, setActiveTab] = useState<"ai" | "planner">("ai");
  const [mobileActiveTab, setMobileActiveTab] = useState<
    "map" | "controls" | "chat" | "itinerary"
  >("map");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);

  // Map settings toggles
  const [showRouteLines, setShowRouteLines] = useState(true);
  const [showGridLines, setShowGridLines] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    "cafe",
    "restaurant",
    "museum",
    "temple",
    "park",
    "scenic-overlook",
    "historic",
    "custom",
  ]);

  // Saved Routes state
  const [customSavedRoutes, setCustomSavedRoutes] = useState<
    Array<{ name: string; places: Place[]; centerLocation: MapLocation | null }>
  >([]);
  const [newRouteName, setNewRouteName] = useState("");

  // Form Fields
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    address: "",
    category: "cafe",
    emoji: "📍",
    whyMatch: "",
  });

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const listeningTargetRef = useRef<"map" | "chat">("chat");
  const placesRef = useRef<Place[]>(places);
  const selectedCategoriesRef = useRef<string[]>(selectedCategories);

  useEffect(() => {
    placesRef.current = places;
  }, [places]);

  useEffect(() => {
    selectedCategoriesRef.current = selectedCategories;
  }, [selectedCategories]);

  // 1. Initial State Persistence (guarded JSON.parse + shape validation)
  useEffect(() => {
    const parsedRoutes = safeJsonParse(
      localStorage.getItem("map_genie_custom_saved_routes"),
    );
    if (Array.isArray(parsedRoutes)) {
      const validRoutes = parsedRoutes
        .map(normalizeSavedRoute)
        .filter((r): r is SavedRoute => r !== null);
      setCustomSavedRoutes(validRoutes);
    }

    const parsedMessages = safeJsonParse(
      localStorage.getItem("map_genie_messages"),
    );
    const parsedPlaces = safeJsonParse(
      localStorage.getItem("map_genie_places"),
    );
    const parsedLocation = safeJsonParse(
      localStorage.getItem("map_genie_location"),
    );

    const validMessages = Array.isArray(parsedMessages)
      ? parsedMessages.filter(isValidMessage)
      : [];
    const validPlaces = Array.isArray(parsedPlaces)
      ? parsedPlaces
          .map(normalizePlace)
          .filter((p): p is Place => p !== null)
      : null;
    const validLocation =
      parsedLocation === null
        ? null
        : isValidLocation(parsedLocation)
          ? parsedLocation
          : null;

    if (validMessages.length > 0 && validPlaces !== null) {
      setMessages(validMessages);
      setPlaces(validPlaces);
      setCurrentLocation(validLocation);
      if (parsedLocation !== null && validLocation === null) {
        localStorage.removeItem("map_genie_location");
      }
    } else {
      // Welcome Intro
      const welcomeMsg: Message = {
        id: "welcome",
        sender: "assistant",
        text: "✨ Welcome to **Map Genie**! I'm your AI travel sidekick. Tell or speak to me who or what you are looking for—e.g., 'cozy coffee shops in Amsterdam' or 'jazz bars in Tokyo'. \n\nI will generate high-fidelity place cards and map markers on our clean light map. You can continue chatting to refine these lists or add nearby highlights (like 'parks nearby' after 'restaurants') without starting over!",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        places: [],
      };
      setMessages([welcomeMsg]);
    }
  }, []);

  // 2. Persist State Changes (remove stored location when cleared)
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem("map_genie_messages", JSON.stringify(messages));
      localStorage.setItem("map_genie_places", JSON.stringify(places));
      if (currentLocation) {
        localStorage.setItem(
          "map_genie_location",
          JSON.stringify(currentLocation),
        );
      } else {
        localStorage.removeItem("map_genie_location");
      }
    }
  }, [messages, places, currentLocation]);

  // Scroll to bottom of chat
  useEffect(() => {
    if (activeTab === "ai") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, activeTab]);

  // 3. Setup Web Speech Recognition Hook
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
        setMicError(null);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          if (listeningTargetRef.current === "map") {
            setMapSearchError(null);
            setMapSearchQuery(transcript);
          } else {
            setInputMessage(transcript);
          }
        }
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        setMicError(
          "Microphone error occurred. Try speaking clearly or type instead.",
        );
        setIsListening(false);
        setListeningTarget(null);
      };

      rec.onend = () => {
        setIsListening(false);
        setListeningTarget(null);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Toggle voice recognition for either the map search bar or the chat input
  const toggleListening = (target: "map" | "chat") => {
    if (!recognitionRef.current) {
      setMicError(
        "Speech recognition is not fully supported in this browser. Try Google Chrome or Safari.",
      );
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setListeningTarget(null);
      if (listeningTargetRef.current === target) {
        return;
      }
    }

    listeningTargetRef.current = target;
    setListeningTarget(target);
    setMicError(null);
    try {
      recognitionRef.current.start();
    } catch (err) {
      console.warn("Speech session failed to target:", err);
      setListeningTarget(null);
    }
  };

  // Update map search input while clearing stale errors
  const handleMapSearchQueryChange = (val: string) => {
    setMapSearchQuery(val);
    if (mapSearchError) {
      setMapSearchError(null);
    }
  };

  // Geocode and pan map independently without sending a chat message
  const handleMapSearch = async () => {
    const trimmed = mapSearchQuery.trim();
    if (!trimmed || isSearchingMap) return;

    setIsSearchingMap(true);
    setMapSearchError(null);

    try {
      const coords = await geocodeAddress(trimmed);
      if (coords && isValidLat(coords.lat) && isValidLng(coords.lng)) {
        setCurrentLocation({
          name: trimmed,
          latitude: coords.lat,
          longitude: coords.lng,
        });
        setActivePlaceId(null);
        setMapSearchQuery("");
      } else {
        setMapSearchError(`Could not locate "${trimmed}"`);
      }
    } catch {
      setMapSearchError("Location lookup failed. Try again.");
    } finally {
      setIsSearchingMap(false);
    }
  };

  // Reset Session
  const resetSession = () => {
    localStorage.removeItem("map_genie_messages");
    localStorage.removeItem("map_genie_places");
    localStorage.removeItem("map_genie_location");
    setPlaces([]);
    setCurrentLocation(null);
    setActivePlaceId(null);
    setMessages([
      {
        id: "welcome-reset",
        sender: "assistant",
        text: "💼 Map Genie has been reset. Type or speak your next dream itinerary above!",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        places: [],
      },
    ]);
  };

  // Open Form to Add a Spot from Scratch
  const openAddForm = () => {
    setEditingPlace(null);
    setFormData({
      name: "",
      description: "",
      address: "",
      category: "cafe",
      emoji: CATEGORY_EMOJIS["cafe"] || "☕",
      whyMatch: "Custom hand-made itinerary spot",
    });
    setIsFormOpen(true);
  };

  // Open Form to Edit an Existing Spot
  const openEditForm = (place: Place, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingPlace(place);
    setFormData({
      name: place.name,
      description: place.description,
      address: place.address,
      category: place.category,
      emoji: place.emoji,
      whyMatch: place.whyMatch || "",
    });
    setIsFormOpen(true);
  };

  // Geocode a specific place and apply result only if address has not changed while in flight
  const geocodePlaceById = async (
    targetId: string,
    targetAddress: string,
    centerOnSuccess: boolean,
  ) => {
    try {
      const coords = await geocodeAddress(targetAddress);
      const latestMatch = placesRef.current.find(
        (item) => item.id === targetId && item.address === targetAddress,
      );

      setPlaces((currentList) =>
        currentList.map((item) => {
          if (item.id !== targetId || item.address !== targetAddress) {
            return item;
          }
          if (coords && isValidLat(coords.lat) && isValidLng(coords.lng)) {
            return {
              ...item,
              latitude: coords.lat,
              longitude: coords.lng,
              geocodingStatus: "success",
            };
          }
          return {
            ...item,
            latitude: null,
            longitude: null,
            geocodingStatus: "error",
          };
        }),
      );

      if (
        centerOnSuccess &&
        latestMatch &&
        coords &&
        isValidLat(coords.lat) &&
        isValidLng(coords.lng)
      ) {
        setCurrentLocation({
          name: latestMatch.name,
          latitude: coords.lat,
          longitude: coords.lng,
        });
      }
    } catch (err) {
      console.error("Geocoding failed for spot address:", err);
      setPlaces((currentList) =>
        currentList.map((item) => {
          if (item.id !== targetId || item.address !== targetAddress) {
            return item;
          }
          return {
            ...item,
            latitude: null,
            longitude: null,
            geocodingStatus: "error",
          };
        }),
      );
    }
  };

  // Retry failed geocoding for a spot
  const handleRetryGeocode = (placeId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const target = placesRef.current.find((p) => p.id === placeId);
    if (!target || !target.address.trim()) return;

    const targetAddress = target.address;
    setPlaces((currentList) =>
      currentList.map((item) =>
        item.id === placeId
          ? {
              ...item,
              latitude: null,
              longitude: null,
              geocodingStatus: "loading",
            }
          : item,
      ),
    );

    void geocodePlaceById(placeId, targetAddress, false);
  };

  // Handle Save of Custom Spot (Add/Update)
  const handleSaveCustomPlace = async () => {
    const trimmedName = formData.name.trim();
    const trimmedAddress = formData.address.trim();
    if (!trimmedName || !trimmedAddress) {
      return;
    }

    const isEdit = editingPlace !== null;
    const targetId = isEdit ? editingPlace.id : `custom-${Date.now()}`;
    const addressChanged =
      !isEdit || editingPlace.address.trim() !== trimmedAddress;
    const existingHasCoords =
      isEdit &&
      editingPlace.latitude !== null &&
      editingPlace.longitude !== null &&
      hasValidCoords(editingPlace.latitude, editingPlace.longitude);
    const shouldGeocode = addressChanged || !existingHasCoords;

    const newPlace: Place = {
      id: targetId,
      name: trimmedName,
      description: formData.description.trim(),
      whyMatch: formData.whyMatch.trim(),
      emoji: formData.emoji.trim() || "📍",
      address: trimmedAddress,
      latitude: shouldGeocode ? null : editingPlace.latitude,
      longitude: shouldGeocode ? null : editingPlace.longitude,
      geocodingStatus: shouldGeocode ? "loading" : editingPlace.geocodingStatus,
      category: formData.category,
    };

    setPlaces((currentList) =>
      isEdit
        ? currentList.map((p) => (p.id === targetId ? newPlace : p))
        : [...currentList, newPlace],
    );
    setIsFormOpen(false);
    setActiveTab("planner");

    if (shouldGeocode) {
      await geocodePlaceById(targetId, trimmedAddress, !isEdit);
    }
  };

  // Delete Place
  const handleDeletePlace = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPlaces((currentList) => currentList.filter((p) => p.id !== id));
    if (activePlaceId === id) {
      setActivePlaceId(null);
    }
  };

  // Swap Order of Places by ID so move up/down works correctly with category filters active
  const handleMovePlace = (
    placeId: string,
    direction: "up" | "down",
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    setPlaces((currentList) => {
      const visibleIds = currentList
        .filter((p) =>
          selectedCategoriesRef.current.includes(p.category || "custom"),
        )
        .map((p) => p.id);
      const visibleIndex = visibleIds.indexOf(placeId);
      if (visibleIndex === -1) return currentList;

      const swapVisibleIndex =
        direction === "up" ? visibleIndex - 1 : visibleIndex + 1;
      if (swapVisibleIndex < 0 || swapVisibleIndex >= visibleIds.length) {
        return currentList;
      }

      const swapTargetId = visibleIds[swapVisibleIndex];
      const fullIndexA = currentList.findIndex((p) => p.id === placeId);
      const fullIndexB = currentList.findIndex((p) => p.id === swapTargetId);
      if (fullIndexA === -1 || fullIndexB === -1) return currentList;

      const nextList = [...currentList];
      const temp = nextList[fullIndexA];
      nextList[fullIndexA] = nextList[fullIndexB];
      nextList[fullIndexB] = temp;
      return nextList;
    });
  };

  // Drag-and-drop reorder by place ID (works accurately with category filters active)
  const handleReorderPlace = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    setPlaces((currentList) => {
      const fromIndex = currentList.findIndex((p) => p.id === sourceId);
      const toIndex = currentList.findIndex((p) => p.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return currentList;

      const nextList = [...currentList];
      const [moved] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, moved);
      return nextList;
    });
  };

  // Full manual reset to construct itinerary completely from scratch
  const handleCreateFromScratch = () => {
    setPlaces([]);
    setCurrentLocation(null);
    setActivePlaceId(null);
    setImportFeedback(null);
    setMessages([
      {
        id: `scratch-${Date.now()}`,
        sender: "assistant",
        text: "🆕 **New Custom Itinerary Initiated from Scratch!**\n\nUse the form to pin and custom-build your personal travel locations manually, or switch back to the AI chat whenever you need on-the-fly suggestions in seconds.",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        places: [],
      },
    ]);
    setActiveTab("planner");
    openAddForm();
  };

  // Import previously exported JSON itinerary safely (supports { places, centerLocation } or raw Place[])
  const handleImportItinerary = async (file: File) => {
    const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportFeedback({
        type: "error",
        text: "File is too large (max 2 MB).",
      });
      return;
    }

    try {
      const rawText = await file.text();
      const parsed = safeJsonParse(rawText);
      if (parsed === null) {
        setImportFeedback({
          type: "error",
          text: "Invalid JSON file.",
        });
        return;
      }

      const rawPlaces = Array.isArray(parsed)
        ? parsed
        : typeof parsed === "object" &&
            Array.isArray((parsed as Record<string, unknown>).places)
          ? ((parsed as Record<string, unknown>).places as unknown[])
          : null;

      if (!rawPlaces) {
        setImportFeedback({
          type: "error",
          text: "Expected an itinerary JSON with a places array.",
        });
        return;
      }

      const seenIds = new Set<string>();
      const importedPlaces: Place[] = [];
      rawPlaces.forEach((entry, idx) => {
        const normalized = normalizePlace(entry);
        if (!normalized) return;
        let uniqueId = normalized.id;
        if (seenIds.has(uniqueId)) {
          uniqueId = `${uniqueId}-${Date.now()}-${idx}`;
        }
        seenIds.add(uniqueId);
        const hasCoords =
          normalized.latitude !== null &&
          normalized.longitude !== null &&
          hasValidCoords(normalized.latitude, normalized.longitude);
        importedPlaces.push({
          ...normalized,
          id: uniqueId,
          geocodingStatus: hasCoords ? "success" : "loading",
          latitude: hasCoords ? normalized.latitude : null,
          longitude: hasCoords ? normalized.longitude : null,
        });
      });

      if (importedPlaces.length === 0) {
        setImportFeedback({
          type: "error",
          text: "No valid places found in the selected file.",
        });
        return;
      }

      const rawCenter =
        !Array.isArray(parsed) && typeof parsed === "object"
          ? (parsed as Record<string, unknown>).centerLocation
          : null;
      const validCenter = isValidLocation(rawCenter) ? rawCenter : null;
      const firstPlotted = importedPlaces.find(
        (p) =>
          p.latitude !== null &&
          p.longitude !== null &&
          hasValidCoords(p.latitude, p.longitude),
      );

      setPlaces(importedPlaces);
      if (validCenter) {
        setCurrentLocation(validCenter);
      } else if (
        firstPlotted &&
        firstPlotted.latitude !== null &&
        firstPlotted.longitude !== null
      ) {
        setCurrentLocation({
          name: firstPlotted.name,
          latitude: firstPlotted.latitude,
          longitude: firstPlotted.longitude,
        });
      }
      setActivePlaceId(importedPlaces[0].id);
      setActiveTab("planner");
      setImportFeedback({
        type: "success",
        text: `Imported ${importedPlaces.length} ${importedPlaces.length === 1 ? "spot" : "spots"}.`,
      });

      // Geocode any imported spots that lacked coordinates
      importedPlaces
        .filter((p) => p.geocodingStatus === "loading" && p.address.trim())
        .forEach((spot) => {
          void geocodePlaceById(spot.id, spot.address, false);
        });
    } catch {
      setImportFeedback({
        type: "error",
        text: "Could not read the selected file.",
      });
    }
  };

  // Export current itinerary to a downloadable JSON file
  const handleExportItinerary = () => {
    if (places.length === 0) return;

    const exportData = {
      appName: "Map Genie Itinerary",
      exportedAt: new Date().toISOString(),
      centerLocation: currentLocation,
      places: places.map(
        ({
          id,
          name,
          description,
          category,
          emoji,
          address,
          latitude,
          longitude,
          geocodingStatus,
          whyMatch,
        }) => ({
          id,
          name,
          description,
          category,
          emoji,
          address,
          latitude,
          longitude,
          geocodingStatus,
          whyMatch,
        }),
      ),
    };

    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(exportData, null, 2),
    )}`;
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", jsonString);
    const fileName = `map-genie-itinerary-${currentLocation?.name?.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "trip"}.json`;
    downloadAnchor.setAttribute("download", fileName);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Load US State Preset on map and planner
  const handleLoadStatePreset = (stateName: string) => {
    if (!stateName) return;
    const selected = US_STATES_DATA.find((s) => s.name === stateName);
    if (!selected) return;

    // Load places
    setPlaces(selected.spots);

    // Set map focus
    setCurrentLocation({
      name: `${selected.name} (${selected.capital})`,
      latitude: selected.centroid.latitude,
      longitude: selected.centroid.longitude,
    });

    if (selected.spots.length > 0) {
      setActivePlaceId(selected.spots[0].id);
    }

    // Set a matching narrative in conversation to introduce the loaded itinerary
    const presetMsg: Message = {
      id: `state-preset-${Date.now()}`,
      sender: "assistant",
      text: `🇺🇸 Loaded curated travel itinerary spots for **${selected.name}**! I have plotted **${selected.spots.length} major spots** (connected sequentially via pathways on the map). \n\nYou can use the **Planner Workspace** tab to rearrange, add custom spots, or export them into a JSON file anytime. Happy travels!`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      places: selected.spots,
    };

    setMessages((prev) => [...prev, presetMsg]);
  };

  // Custom Saved Route capabilities
  const handleSaveCurrentRoute = () => {
    if (!newRouteName.trim() || places.length === 0) return;

    const newSavedItem = {
      name: newRouteName.trim(),
      places: [...places],
      centerLocation: currentLocation,
    };

    const updated = [...customSavedRoutes, newSavedItem];
    setCustomSavedRoutes(updated);
    localStorage.setItem(
      "map_genie_custom_saved_routes",
      JSON.stringify(updated),
    );
    setNewRouteName("");
  };

  const handleDeleteSavedRoute = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customSavedRoutes.filter((_, i) => i !== index);
    setCustomSavedRoutes(updated);
    localStorage.setItem(
      "map_genie_custom_saved_routes",
      JSON.stringify(updated),
    );
  };

  const handleLoadSavedRoute = (route: (typeof customSavedRoutes)[0]) => {
    setPlaces(route.places);
    setCurrentLocation(route.centerLocation);
    if (route.places.length > 0) {
      setActivePlaceId(route.places[0].id);
    }
    const loadMsg: Message = {
      id: `saved-load-${Date.now()}`,
      sender: "assistant",
      text: `📁 Recalled your personal saved route **"${route.name}"** successfully! Loaded **${route.places.length} travel nodes** sequentially on your canvas.`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMessages((prev) => [...prev, loadMsg]);
    setMobileActiveTab("map");
  };

  // 4. Submit Chat and Handle Progressive Geocoding
  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText ?? inputMessage;
    if (!textToSend.trim() || isLoading) return;

    // A. Append user message
    const userMsgId = `usr-${Date.now()}`;
    const userMessage: Message = {
      id: userMsgId,
      sender: "user",
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");
    setIsLoading(true);

    // Switch to assistant chat tab
    setActiveTab("ai");
    setMobileActiveTab("chat");

    try {
      // B. Post to Gemini backend
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          history: messages,
          currentLocation: currentLocation,
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          errJson.error ?? `Backend returned status ${response.status}`,
        );
      }

      const responseData = await response.json();
      const { mode, resolvedLocation, aiResponseText, spots } = responseData;

      const hasResolvedLocation =
        resolvedLocation &&
        typeof resolvedLocation.name === "string" &&
        isValidLat(resolvedLocation.latitude) &&
        isValidLng(resolvedLocation.longitude);

      const newCityLocation: MapLocation | null = hasResolvedLocation
        ? {
            name: resolvedLocation.name,
            latitude: resolvedLocation.latitude,
            longitude: resolvedLocation.longitude,
          }
        : null;

      if (newCityLocation) {
        setCurrentLocation(newCityLocation);
      }

      // C. Model new generated spots with null coordinates and 'loading' geocodingStatus
      const formattedSpots: Place[] = (Array.isArray(spots) ? spots : []).map(
        (spot: any, idx: number) => ({
          id: `spot-${Date.now()}-${idx}`,
          name: typeof spot.name === "string" ? spot.name : "Unnamed Spot",
          description:
            typeof spot.description === "string" ? spot.description : "",
          whyMatch: typeof spot.whyMatch === "string" ? spot.whyMatch : "",
          emoji: typeof spot.emoji === "string" ? spot.emoji : "📍",
          address: typeof spot.address === "string" ? spot.address : "",
          latitude: null,
          longitude: null,
          geocodingStatus: "loading",
          category:
            typeof spot.category === "string" ? spot.category : "custom",
        }),
      );

      // Update places based on validated server mode ("append" or "replace")
      const shouldAppend = mode === "append";
      setPlaces((currentList) =>
        shouldAppend ? [...currentList, ...formattedSpots] : [...formattedSpots],
      );

      // D. Append Assistant text
      const assistantMsgId = `ast-${Date.now()}`;
      const assistantMessage: Message = {
        id: assistantMsgId,
        sender: "assistant",
        text:
          typeof aiResponseText === "string"
            ? aiResponseText
            : "Here are your suggested spots.",
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        places: formattedSpots,
        location: newCityLocation,
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // E. Resolve Geocoding asynchronously via queued /api/geocode proxy (never fabricate pins on error)
      formattedSpots.forEach((spot) => {
        void geocodePlaceById(spot.id, spot.address, false);
      });
    } catch (err: any) {
      console.error("Failed loading Map Genie travel spots:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "assistant",
          text: `🚨 **Map Connection Failed**: ${err.message || "An unexpected error occurred."}\n\nCould not query Gemini Flash successfully. Please try again!`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCardClick = (place: Place) => {
    setActivePlaceId(place.id);
    if (
      place.latitude !== null &&
      place.longitude !== null &&
      hasValidCoords(place.latitude, place.longitude)
    ) {
      setCurrentLocation({
        name: place.name,
        latitude: place.latitude,
        longitude: place.longitude,
      });
    }
  };

  // Memoize filtered places so map effects do not rerun unnecessarily every render
  const filteredPlaces = useMemo(
    () =>
      places.filter((place) =>
        selectedCategories.includes(place.category || "custom"),
      ),
    [places, selectedCategories],
  );

  const legDistancesKm = useMemo(
    () => computeLegDistancesKm(filteredPlaces),
    [filteredPlaces],
  );

  const totalDistanceKm = useMemo(
    () => computeTotalDistanceKm(filteredPlaces),
    [filteredPlaces],
  );

  const toggleCategoryFilter = (catId: string) => {
    if (selectedCategories.includes(catId)) {
      setSelectedCategories(selectedCategories.filter((id) => id !== catId));
    } else {
      setSelectedCategories([...selectedCategories, catId]);
    }
  };

  const handleSelectAllFilters = () => {
    setSelectedCategories([
      "cafe",
      "restaurant",
      "museum",
      "temple",
      "park",
      "scenic-overlook",
      "historic",
      "custom",
    ]);
  };

  const handleClearFilters = () => {
    setSelectedCategories([]);
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-[var(--bg)] text-[var(--text)] font-sans relative">
      <ControlPanel
        mobileActiveTab={mobileActiveTab}
        resetSession={resetSession}
        showRouteLines={showRouteLines}
        setShowRouteLines={setShowRouteLines}
        showGridLines={showGridLines}
        setShowGridLines={setShowGridLines}
        handleSelectAllFilters={handleSelectAllFilters}
        handleClearFilters={handleClearFilters}
        selectedCategories={selectedCategories}
        toggleCategoryFilter={toggleCategoryFilter}
        categoryChips={CATEGORY_CHIPS}
        handleLoadStatePreset={handleLoadStatePreset}
        newRouteName={newRouteName}
        setNewRouteName={setNewRouteName}
        places={places}
        handleSaveCurrentRoute={handleSaveCurrentRoute}
        customSavedRoutes={customSavedRoutes}
        handleLoadSavedRoute={handleLoadSavedRoute}
        handleDeleteSavedRoute={handleDeleteSavedRoute}
      />

      <MapPanel
        mobileActiveTab={mobileActiveTab}
        filteredPlaces={filteredPlaces}
        activePlaceId={activePlaceId}
        hoveredPlaceId={hoveredPlaceId}
        handleCardClick={handleCardClick}
        setHoveredPlaceId={setHoveredPlaceId}
        currentLocation={currentLocation}
        showRouteLines={showRouteLines}
        showGridLines={showGridLines}
        toggleListening={toggleListening}
        isListening={isListening}
        listeningTarget={listeningTarget}
        mapSearchQuery={mapSearchQuery}
        setMapSearchQuery={handleMapSearchQueryChange}
        isSearchingMap={isSearchingMap}
        mapSearchError={mapSearchError}
        handleMapSearch={handleMapSearch}
      />

      <AssistantPanel
        mobileActiveTab={mobileActiveTab}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setIsFormOpen={setIsFormOpen}
        filteredPlaces={filteredPlaces}
        totalPlacesCount={places.length}
        legDistancesKm={legDistancesKm}
        totalDistanceKm={totalDistanceKm}
        messages={messages}
        isLoading={isLoading}
        activePlaceId={activePlaceId}
        hoveredPlaceId={hoveredPlaceId}
        setHoveredPlaceId={setHoveredPlaceId}
        handleCardClick={handleCardClick}
        openEditForm={openEditForm}
        handleDeletePlace={handleDeletePlace}
        handleSendMessage={handleSendMessage}
        starterPrompts={STARTER_PROMPTS}
        categoryLabels={CATEGORY_LABELS}
        openAddForm={openAddForm}
        handleExportItinerary={handleExportItinerary}
        handleImportItinerary={handleImportItinerary}
        importFeedback={importFeedback}
        handleCreateFromScratch={handleCreateFromScratch}
        handleMovePlace={handleMovePlace}
        handleReorderPlace={handleReorderPlace}
        handleRetryGeocode={handleRetryGeocode}
        chatBottomRef={chatBottomRef}
        micError={micError}
        toggleListening={toggleListening}
        isListening={isListening}
        listeningTarget={listeningTarget}
        inputMessage={inputMessage}
        setInputMessage={setInputMessage}
      />

      {isFormOpen && (
        <PlaceForm
          editingPlace={editingPlace}
          formData={formData}
          setFormData={setFormData}
          setIsFormOpen={setIsFormOpen}
          handleSaveCustomPlace={handleSaveCustomPlace}
          categoryEmojis={CATEGORY_EMOJIS}
        />
      )}

      <MobileNav
        mobileActiveTab={mobileActiveTab}
        setMobileActiveTab={setMobileActiveTab}
        setActiveTab={setActiveTab}
        selectedCategories={selectedCategories}
        filteredPlacesCount={filteredPlaces.length}
      />
    </div>
  );
}
