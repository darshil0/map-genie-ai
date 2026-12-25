/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from "react";

export const MAP_TILES_CACHE_NAME = "map-tiles-cache";
export const OFFLINE_READY_EVENT = "map-genie:offline-ready";

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [cachedTileCount, setCachedTileCount] = useState<number | null>(null);
  const [hasServiceWorker, setHasServiceWorker] = useState(false);

  const refreshCacheStats = useCallback(async () => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        setHasServiceWorker(Boolean(reg));
      } catch {
        setHasServiceWorker(false);
      }
    }

    if ("caches" in window) {
      try {
        const cache = await window.caches.open(MAP_TILES_CACHE_NAME);
        const keys = await cache.keys();
        setCachedTileCount(keys.length);
      } catch {
        setCachedTileCount(null);
      }
    }
  }, []);

  const clearMapTileCache = useCallback(async () => {
    if (typeof window === "undefined" || !("caches" in window)) return false;
    try {
      const deleted = await window.caches.delete(MAP_TILES_CACHE_NAME);
      setCachedTileCount(0);
      return deleted;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      void refreshCacheStats();
    };
    const handleOffline = () => {
      setIsOnline(false);
      void refreshCacheStats();
    };
    const handleOfflineReady = () => {
      setIsOfflineReady(true);
      setHasServiceWorker(true);
      void refreshCacheStats();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener(OFFLINE_READY_EVENT, handleOfflineReady);

    void refreshCacheStats();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener(OFFLINE_READY_EVENT, handleOfflineReady);
    };
  }, [refreshCacheStats]);

  return {
    isOnline,
    isOfflineReady,
    dismissOfflineReady: () => setIsOfflineReady(false),
    hasServiceWorker,
    cachedTileCount,
    refreshCacheStats,
    clearMapTileCache,
  };
}
