/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  MapLocation,
  MapStyleId,
  Message,
  Place,
  SavedRoute,
  TravelMode,
} from "./types";
import { geocodeAddress } from "./utils/geocoder";
import {
  computeLegDistancesKm,
  computeTotalDistanceByDayKm,
  getPlaceDay,
  hasValidCoordinates as hasValidCoords,
  optimizePlacesByDay,
} from "./utils/route";
import {
  STORAGE_KEYS,
  isValidLat,
  isValidLng,
  isValidLocation,
  isValidMessage,
  normalizePlace,
  normalizeSavedRoute,
  safeGetStorageItem,
  safeJsonParse,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from "./utils/storage";
import {
  buildShareUrl,
  copyTextToClipboard,
  decodeItineraryFromHash,
} from "./utils/share";
import {
  ALL_CATEGORY_IDS,
  CATEGORY_CHIPS,
  CATEGORY_EMOJIS,
  CATEGORY_LABELS,
  STARTER_PROMPTS,
} from "./constants/categories";
import { US_STATES_DATA } from "./data/usStatesData";
import ControlPanel from "./components/layout/ControlPanel";
import MapPanel from "./components/map/MapPanel";
import AssistantPanel from "./components/assistant/AssistantPanel";
import PlaceForm from "./components/assistant/PlaceForm";
import PrintPreviewModal from "./components/assistant/PrintPreviewModal";
import MobileNav from "./components/layout/MobileNav";
import OfflineNotice from "./components/layout/OfflineNotice";
import { useOnlineStatus } from "./hooks/useOnlineStatus";

interface SpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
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
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const {
    isOnline,
    isOfflineReady,
    dismissOfflineReady,
    hasServiceWorker,
    cachedTileCount,
    refreshCacheStats,
    clearMapTileCache,
  } = useOnlineStatus();

  // Layout states (3 Panels / 4 Mobile Tabs / Layers)
  const [activeTab, setActiveTab] = useState<"ai" | "planner">("ai");
  const [mobileActiveTab, setMobileActiveTab] = useState<
    "map" | "controls" | "chat" | "itinerary"
  >("map");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);
  const [hoveredPlaceId, setHoveredPlaceId] = useState<string | null>(null);
  const [isPrintPreviewOpen, setIsPrintPreviewOpen] = useState(false);

  // Map styles, drop-pin mode, travel mode, and multi-day filter state
  const [mapStyle, setMapStyle] = useState<MapStyleId>(() => {
    const saved = safeGetStorageItem(STORAGE_KEYS.mapStyle);
    return saved === "light" ||
      saved === "street" ||
      saved === "terrain" ||
      saved === "dark"
      ? saved
      : "light";
  });
  const [travelMode, setTravelMode] = useState<TravelMode>(() => {
    const saved = safeGetStorageItem(STORAGE_KEYS.travelMode);
    return saved === "driving" ? "driving" : "walking";
  });
  const [isPinMode, setIsPinMode] = useState(false);
  const [pinnedCoords, setPinnedCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [activeDayFilter, setActiveDayFilter] = useState<number | null>(null);
  const [extraDays, setExtraDays] = useState(1);

  // Undo / redo history stack for stop edits and reordering
  const [historyPast, setHistoryPast] = useState<Place[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<Place[][]>([]);

  // Map settings toggles
  const [showRouteLines, setShowRouteLines] = useState(true);
  const [showGridLines, setShowGridLines] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    ...ALL_CATEGORY_IDS,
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
    day: 1,
    timeSlot: "",
  });

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const listeningTargetRef = useRef<"map" | "chat">("chat");
  const placesRef = useRef<Place[]>(places);
  const historyPastRef = useRef<Place[][]>(historyPast);
  const historyFutureRef = useRef<Place[][]>(historyFuture);
  const selectedCategoriesRef = useRef<string[]>(selectedCategories);

  useEffect(() => {
    placesRef.current = places;
  }, [places]);

  useEffect(() => {
    historyPastRef.current = historyPast;
  }, [historyPast]);

  useEffect(() => {
    historyFutureRef.current = historyFuture;
  }, [historyFuture]);

  useEffect(() => {
    selectedCategoriesRef.current = selectedCategories;
  }, [selectedCategories]);

  // 1. Initial State Persistence (guarded JSON.parse + shape validation)
  useEffect(() => {
    const parsedRoutes = safeJsonParse(
      safeGetStorageItem(STORAGE_KEYS.savedRoutes),
    );
    if (Array.isArray(parsedRoutes)) {
      const validRoutes = parsedRoutes
        .map(normalizeSavedRoute)
        .filter((r): r is SavedRoute => r !== null);
      setCustomSavedRoutes(validRoutes);
    }

    const parsedMessages = safeJsonParse(
      safeGetStorageItem(STORAGE_KEYS.messages),
    );
    const parsedPlaces = safeJsonParse(
      safeGetStorageItem(STORAGE_KEYS.places),
    );
    const parsedLocation = safeJsonParse(
      safeGetStorageItem(STORAGE_KEYS.location),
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

    const sharedItinerary = decodeItineraryFromHash(window.location.hash);
    if (sharedItinerary) {
      const firstPlotted = sharedItinerary.places.find(
        (p) =>
          p.latitude !== null &&
          p.longitude !== null &&
          hasValidCoords(p.latitude, p.longitude),
      );
      const resolvedCenter =
        sharedItinerary.centerLocation ??
        (firstPlotted &&
        firstPlotted.latitude !== null &&
        firstPlotted.longitude !== null
          ? {
              name: firstPlotted.name,
              latitude: firstPlotted.latitude,
              longitude: firstPlotted.longitude,
            }
          : null);

      setPlaces(sharedItinerary.places);
      setCurrentLocation(resolvedCenter);
      setActivePlaceId(sharedItinerary.places[0].id);
      setActiveTab("planner");
      setImportFeedback({
        type: "success",
        text: `Loaded shared itinerary (${sharedItinerary.places.length} ${sharedItinerary.places.length === 1 ? "spot" : "spots"}).`,
      });
      setMessages([
        {
          id: `shared-welcome-${Date.now()}`,
          sender: "assistant",
          text: `Loaded a shared itinerary with **${sharedItinerary.places.length} ${sharedItinerary.places.length === 1 ? "stop" : "stops"}**${resolvedCenter ? ` around **${resolvedCenter.name}**` : ""}. You can reorder stops, get directions, or keep refining the route here.`,
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          places: sharedItinerary.places,
          location: resolvedCenter,
        },
      ]);

      // Clear fragment so later edits/refreshes do not reload the initial share link
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );

      // Geocode any shared spots that lacked coordinates
      sharedItinerary.places
        .filter((p) => p.geocodingStatus === "loading" && p.address.trim())
        .forEach((spot) => {
          void geocodePlaceById(spot.id, spot.address, false);
        });
      return;
    }

    if (validMessages.length > 0 && validPlaces !== null) {
      setMessages(validMessages);
      setPlaces(validPlaces);
      setCurrentLocation(validLocation);
      if (parsedLocation !== null && validLocation === null) {
        safeRemoveStorageItem(STORAGE_KEYS.location);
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
      safeSetStorageItem(STORAGE_KEYS.messages, JSON.stringify(messages));
      safeSetStorageItem(STORAGE_KEYS.places, JSON.stringify(places));
      if (currentLocation) {
        safeSetStorageItem(
          STORAGE_KEYS.location,
          JSON.stringify(currentLocation),
        );
      } else {
        safeRemoveStorageItem(STORAGE_KEYS.location);
      }
    }
  }, [messages, places, currentLocation]);

  // Persist map style and travel mode preferences
  useEffect(() => {
    safeSetStorageItem(STORAGE_KEYS.mapStyle, mapStyle);
  }, [mapStyle]);

  useEffect(() => {
    safeSetStorageItem(STORAGE_KEYS.travelMode, travelMode);
  }, [travelMode]);

  // Helper to commit a places change while capturing an undo snapshot (StrictMode-pure: no nested setState)
  const MAX_HISTORY_STEPS = 30;
  const commitPlaces = (updater: (current: Place[]) => Place[]) => {
    const current = placesRef.current;
    const next = updater(current);
    if (next === current) return;

    const nextPast = [...historyPastRef.current.slice(-(MAX_HISTORY_STEPS - 1)), current];
    placesRef.current = next;
    historyPastRef.current = nextPast;
    historyFutureRef.current = [];

    setPlaces(next);
    setHistoryPast(nextPast);
    setHistoryFuture([]);
  };

  const handleUndo = () => {
    const past = historyPastRef.current;
    if (past.length === 0) return;

    const previous = past[past.length - 1];
    const nextPast = past.slice(0, -1);
    const nextFuture = [placesRef.current, ...historyFutureRef.current];

    placesRef.current = previous;
    historyPastRef.current = nextPast;
    historyFutureRef.current = nextFuture;

    setPlaces(previous);
    setHistoryPast(nextPast);
    setHistoryFuture(nextFuture);
  };

  const handleRedo = () => {
    const future = historyFutureRef.current;
    if (future.length === 0) return;

    const [next, ...rest] = future;
    const nextPast = [
      ...historyPastRef.current.slice(-(MAX_HISTORY_STEPS - 1)),
      placesRef.current,
    ];

    placesRef.current = next;
    historyPastRef.current = nextPast;
    historyFutureRef.current = rest;

    setPlaces(next);
    setHistoryPast(nextPast);
    setHistoryFuture(rest);
  };

  // Global keyboard shortcuts for Undo (Ctrl/Cmd+Z) and Redo (Ctrl/Cmd+Shift+Z / Ctrl+Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.metaKey)) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Scroll to bottom of chat
  useEffect(() => {
    if (activeTab === "ai") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, activeTab]);

  // 3. Setup Web Speech Recognition Hook
  useEffect(() => {
    const win = window as WindowWithSpeech;
    const SpeechRecognition =
      win.SpeechRecognition || win.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
        setMicError(null);
      };

      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          if (listeningTargetRef.current === "map") {
            setMapSearchError(null);
            setMapSearchQuery(transcript);
          } else {
            setInputMessage(transcript);
          }
        }
      };

      rec.onerror = (e) => {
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

    if (!navigator.onLine) {
      setMapSearchError(
        "You are offline. Saved itineraries and cached map tiles remain available.",
      );
      return;
    }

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
    safeRemoveStorageItem(STORAGE_KEYS.messages);
    safeRemoveStorageItem(STORAGE_KEYS.places);
    safeRemoveStorageItem(STORAGE_KEYS.location);
    placesRef.current = [];
    historyPastRef.current = [];
    historyFutureRef.current = [];
    setPlaces([]);
    setCurrentLocation(null);
    setActivePlaceId(null);
    setActiveDayFilter(null);
    setExtraDays(1);
    setHistoryPast([]);
    setHistoryFuture([]);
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
    setPinnedCoords(null);
    setFormData({
      name: "",
      description: "",
      address: "",
      category: "cafe",
      emoji: CATEGORY_EMOJIS["cafe"] || "☕",
      whyMatch: "Custom hand-made itinerary spot",
      day: activeDayFilter ?? 1,
      timeSlot: "",
    });
    setIsFormOpen(true);
  };

  // Drop pin anywhere on map -> open Add form prefilled with exact coordinates
  const handleMapPinClick = (lat: number, lng: number) => {
    setIsPinMode(false);
    setEditingPlace(null);
    setPinnedCoords({ lat, lng });
    setFormData({
      name: "",
      description: "",
      address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
      category: "custom",
      emoji: CATEGORY_EMOJIS["custom"] || "📍",
      whyMatch: "Pinned directly on map",
      day: activeDayFilter ?? 1,
      timeSlot: "",
    });
    setIsFormOpen(true);
  };

  // Open Form to Edit an Existing Spot
  const openEditForm = (place: Place, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingPlace(place);
    setPinnedCoords(null);
    setFormData({
      name: place.name,
      description: place.description,
      address: place.address,
      category: place.category,
      emoji: place.emoji,
      whyMatch: place.whyMatch || "",
      day: getPlaceDay(place),
      timeSlot: place.timeSlot || "",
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
    const hasPinnedCoords = !isEdit && pinnedCoords !== null;
    const addressChanged =
      !isEdit || editingPlace.address.trim() !== trimmedAddress;
    const existingHasCoords =
      isEdit &&
      editingPlace.latitude !== null &&
      editingPlace.longitude !== null &&
      hasValidCoords(editingPlace.latitude, editingPlace.longitude);
    const shouldGeocode =
      !hasPinnedCoords && (addressChanged || !existingHasCoords);

    const normalizedTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(
      formData.timeSlot.trim(),
    )
      ? formData.timeSlot.trim()
      : undefined;

    const newPlace: Place = {
      id: targetId,
      name: trimmedName,
      description: formData.description.trim(),
      whyMatch: formData.whyMatch.trim(),
      emoji: formData.emoji.trim() || "📍",
      address: trimmedAddress,
      latitude: hasPinnedCoords
        ? pinnedCoords.lat
        : shouldGeocode || !editingPlace
          ? null
          : editingPlace.latitude,
      longitude: hasPinnedCoords
        ? pinnedCoords.lng
        : shouldGeocode || !editingPlace
          ? null
          : editingPlace.longitude,
      geocodingStatus: hasPinnedCoords
        ? "success"
        : shouldGeocode || !editingPlace
          ? "loading"
          : editingPlace.geocodingStatus,
      category: formData.category,
      day: Math.min(30, Math.max(1, Math.floor(formData.day || 1))),
      ...(normalizedTime ? { timeSlot: normalizedTime } : {}),
    };

    commitPlaces((currentList) =>
      isEdit
        ? currentList.map((p) => (p.id === targetId ? newPlace : p))
        : [...currentList, newPlace],
    );
    setPinnedCoords(null);
    setIsFormOpen(false);
    setActiveTab("planner");
    if (hasPinnedCoords) {
      setActivePlaceId(targetId);
    }

    if (shouldGeocode) {
      await geocodePlaceById(targetId, trimmedAddress, !isEdit);
    }
  };

  // Delete Place
  const handleDeletePlace = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    commitPlaces((currentList) => currentList.filter((p) => p.id !== id));
    if (activePlaceId === id) {
      setActivePlaceId(null);
    }
  };

  // Swap order of visible stops strictly within the same trip day
  const handleMovePlace = (
    placeId: string,
    direction: "up" | "down",
    e?: React.MouseEvent,
  ) => {
    e?.stopPropagation();
    commitPlaces((currentList) => {
      const target = currentList.find((p) => p.id === placeId);
      if (!target) return currentList;

      const targetDay = getPlaceDay(target);
      const dayVisibleIds = currentList
        .filter(
          (p) =>
            selectedCategoriesRef.current.includes(p.category || "custom") &&
            getPlaceDay(p) === targetDay,
        )
        .map((p) => p.id);
      const visibleIndex = dayVisibleIds.indexOf(placeId);
      if (visibleIndex === -1) return currentList;

      const swapVisibleIndex =
        direction === "up" ? visibleIndex - 1 : visibleIndex + 1;
      if (swapVisibleIndex < 0 || swapVisibleIndex >= dayVisibleIds.length) {
        return currentList;
      }

      const swapTargetId = dayVisibleIds[swapVisibleIndex];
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

  // Drag-and-drop reorder by place ID (also moves dragged stop to target's day if dropped on a different day)
  const handleReorderPlace = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    commitPlaces((currentList) => {
      const fromIndex = currentList.findIndex((p) => p.id === sourceId);
      const toIndex = currentList.findIndex((p) => p.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return currentList;

      const targetDay = getPlaceDay(currentList[toIndex]);
      const nextList = [...currentList];
      const [moved] = nextList.splice(fromIndex, 1);
      nextList.splice(toIndex, 0, { ...moved, day: targetDay });
      return nextList;
    });
  };

  // Reassign a stop to a different trip day
  const handleChangePlaceDay = (placeId: string, day: number) => {
    const safeDay = Math.min(30, Math.max(1, Math.floor(day)));
    setExtraDays((prev) => Math.max(prev, safeDay));
    commitPlaces((currentList) =>
      currentList.map((p) => (p.id === placeId ? { ...p, day: safeDay } : p)),
    );
  };

  // Add a new empty day tab in the Planner
  const handleAddDay = () => {
    const nextDay = Math.min(
      30,
      Math.max(extraDays, ...places.map(getPlaceDay), 1) + 1,
    );
    setExtraDays(nextDay);
    setActiveDayFilter(nextDay);
  };

  // Optimize stop order within the active day (or each day separately when viewing All)
  const handleOptimizeRoute = () => {
    commitPlaces((currentList) =>
      optimizePlacesByDay(currentList, activeDayFilter),
    );
    setImportFeedback({
      type: "success",
      text:
        activeDayFilter !== null
          ? `Optimized Day ${activeDayFilter} stop order. Use Undo to revert.`
          : "Optimized stop order by day. Use Undo to revert.",
    });
  };

  // Full manual reset to construct itinerary completely from scratch
  const handleCreateFromScratch = () => {
    placesRef.current = [];
    historyPastRef.current = [];
    historyFutureRef.current = [];
    setPlaces([]);
    setHistoryPast([]);
    setHistoryFuture([]);
    setCurrentLocation(null);
    setActivePlaceId(null);
    setActiveDayFilter(null);
    setExtraDays(1);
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

      commitPlaces(() => importedPlaces);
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
      setActiveDayFilter(null);
      setExtraDays(1);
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

  // Generate a shareable web link encoding the current itinerary in the URL fragment
  const handleShareItinerary = async () => {
    if (places.length === 0) return;

    const { url, tooLong } = buildShareUrl(places, currentLocation);
    if (tooLong) {
      setShareUrl(null);
      setImportFeedback({
        type: "error",
        text: "Itinerary is too large for a single link. Use Export JSON instead.",
      });
      return;
    }

    setShareUrl(url);
    const copied = await copyTextToClipboard(url);
    setImportFeedback({
      type: "success",
      text: copied
        ? "Share link copied to clipboard."
        : "Share link ready. Copy it below.",
    });
  };

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    const copied = await copyTextToClipboard(shareUrl);
    setImportFeedback({
      type: copied ? "success" : "error",
      text: copied
        ? "Share link copied to clipboard."
        : "Could not copy automatically. Select the link below.",
    });
  };

  const handleDismissShareUrl = () => {
    setShareUrl(null);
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
          day,
          timeSlot,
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
          ...(day ? { day } : {}),
          ...(timeSlot ? { timeSlot } : {}),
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

    // Load places (undoable) and reset day filter so loaded itinerary is visible
    commitPlaces(() => selected.spots);
    setActiveDayFilter(null);
    setExtraDays(1);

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
    safeSetStorageItem(STORAGE_KEYS.savedRoutes, JSON.stringify(updated));
    setNewRouteName("");
  };

  const handleDeleteSavedRoute = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customSavedRoutes.filter((_, i) => i !== index);
    setCustomSavedRoutes(updated);
    safeSetStorageItem(STORAGE_KEYS.savedRoutes, JSON.stringify(updated));
  };

  const handleLoadSavedRoute = (route: (typeof customSavedRoutes)[0]) => {
    commitPlaces(() => route.places);
    setActiveDayFilter(null);
    setExtraDays(1);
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

    if (!navigator.onLine) {
      setMessages((prev) => [
        ...prev,
        {
          id: `offline-${Date.now()}`,
          sender: "assistant",
          text: "You're currently offline. Your saved itineraries, custom stops, and previously viewed map tiles remain available on this device. Reconnect to ask for new AI suggestions.",
          timestamp: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
      setIsLoading(false);
      return;
    }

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
        (rawSpot: unknown, idx: number) => {
          const spot =
            rawSpot && typeof rawSpot === "object"
              ? (rawSpot as Record<string, unknown>)
              : {};
          return {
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
          };
        },
      );

      // Update places based on validated server mode ("append" or "replace")
      const shouldAppend = mode === "append";
      if (!shouldAppend) {
        setActiveDayFilter(null);
        setExtraDays(1);
      }
      commitPlaces((currentList) =>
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
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error && err.message
          ? err.message
          : "An unexpected error occurred.";
      console.error("Failed loading Map Genie travel spots:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: "assistant",
          text: `🚨 **Map Connection Failed**: ${errorMessage}\n\nCould not query Gemini Flash successfully. Please try again!`,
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

  // Derive sorted trip days from stops + manually added days
  const availableDays = useMemo(() => {
    const daySet = new Set<number>();
    for (let d = 1; d <= Math.max(1, extraDays); d += 1) {
      daySet.add(d);
    }
    places.forEach((p) => daySet.add(getPlaceDay(p)));
    return Array.from(daySet).sort((a, b) => a - b);
  }, [places, extraDays]);

  // Memoize filtered places stably sorted by trip day so map badges, Planner cards, routes, and print view match 1-to-1
  const filteredPlaces = useMemo(
    () =>
      places
        .filter(
          (place) =>
            selectedCategories.includes(place.category || "custom") &&
            (activeDayFilter === null || getPlaceDay(place) === activeDayFilter),
        )
        .sort((a, b) => getPlaceDay(a) - getPlaceDay(b)),
    [places, selectedCategories, activeDayFilter],
  );

  const legDistancesKm = useMemo(
    () => computeLegDistancesKm(filteredPlaces),
    [filteredPlaces],
  );

  const totalDistanceKm = useMemo(
    () => computeTotalDistanceByDayKm(filteredPlaces),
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
    setSelectedCategories([...ALL_CATEGORY_IDS]);
  };

  const handleClearFilters = () => {
    setSelectedCategories([]);
  };

  return (
    <>
      <div
        className={`flex flex-col h-screen w-screen overflow-hidden bg-[var(--bg)] text-[var(--text)] font-sans relative pb-16 lg:pb-0 ${
          isPrintPreviewOpen ? "print-hide" : ""
        }`}
      >
        <OfflineNotice
          isOnline={isOnline}
          isOfflineReady={isOfflineReady}
          onDismissOfflineReady={dismissOfflineReady}
          cachedTileCount={cachedTileCount}
        />

        <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">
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
            isOnline={isOnline}
            cachedTileCount={cachedTileCount}
            hasServiceWorker={hasServiceWorker}
            onRefreshCacheStats={() => void refreshCacheStats()}
            onClearMapTileCache={() => void clearMapTileCache()}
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
            mapStyle={mapStyle}
            onMapStyleChange={setMapStyle}
            isPinMode={isPinMode}
            onTogglePinMode={() => setIsPinMode((prev) => !prev)}
            onMapPinClick={handleMapPinClick}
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
            handleShareItinerary={handleShareItinerary}
            shareUrl={shareUrl}
            handleCopyShareUrl={handleCopyShareUrl}
            handleDismissShareUrl={handleDismissShareUrl}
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
            travelMode={travelMode}
            onTravelModeChange={setTravelMode}
            activeDayFilter={activeDayFilter}
            setActiveDayFilter={setActiveDayFilter}
            availableDays={availableDays}
            onAddDay={handleAddDay}
            onChangePlaceDay={handleChangePlaceDay}
            onOptimizeRoute={handleOptimizeRoute}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenPrintPreview={() => setIsPrintPreviewOpen(true)}
          />
        </div>

        {isFormOpen && (
          <PlaceForm
            editingPlace={editingPlace}
            formData={formData}
            setFormData={setFormData}
            setIsFormOpen={(val) => {
              setIsFormOpen(val);
              if (!val) setPinnedCoords(null);
            }}
            handleSaveCustomPlace={handleSaveCustomPlace}
            categoryEmojis={CATEGORY_EMOJIS}
            availableDays={availableDays}
            pinnedCoords={pinnedCoords}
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

      {isPrintPreviewOpen && (
        <PrintPreviewModal
          places={filteredPlaces}
          centerLocation={currentLocation}
          travelMode={travelMode}
          onClose={() => setIsPrintPreviewOpen(false)}
        />
      )}
    </>
  );
}
