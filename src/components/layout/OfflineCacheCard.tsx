/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { HardDrive, RefreshCw, Trash2, WifiOff } from "lucide-react";
import PWAInstallButton from "./PWAInstallButton";

interface OfflineCacheCardProps {
  isOnline: boolean;
  cachedTileCount: number | null;
  hasServiceWorker: boolean;
  onRefreshCacheStats: () => void;
  onClearMapTileCache: () => void;
  activePlacesCount: number;
  savedRoutesCount: number;
}

export default function OfflineCacheCard({
  isOnline,
  cachedTileCount,
  hasServiceWorker,
  onRefreshCacheStats,
  onClearMapTileCache,
  activePlacesCount,
  savedRoutesCount,
}: OfflineCacheCardProps) {
  return (
    <section className="space-y-2.5 pt-2 border-t border-[var(--border)]">
      <div className="flex items-center justify-between gap-2 select-none">
        <h2 className="text-xs font-semibold text-[var(--text)] flex items-center gap-1.5">
          {isOnline ? (
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-600" />
          )}
          <span>Offline Cache</span>
        </h2>
        <button
          type="button"
          onClick={onRefreshCacheStats}
          title="Refresh local cache count"
          aria-label="Refresh local cache count"
          className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface2)] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
        </button>
      </div>

      <div className="rounded-xl bg-[var(--bg)] border border-[var(--border)] divide-y divide-[var(--border)] text-xs">
        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[var(--text-muted)]">Itineraries on device</span>
          <span className="font-mono tabular-nums font-medium text-[var(--text)]">
            {savedRoutesCount} saved · {activePlacesCount} stops
          </span>
        </div>

        <div className="px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[var(--text-muted)]">Cached map tiles</span>
          <div className="flex items-center gap-1.5">
            <span className="font-mono tabular-nums font-medium text-[var(--text)]">
              {cachedTileCount !== null ? cachedTileCount : "—"}
            </span>
            {cachedTileCount !== null && cachedTileCount > 0 && (
              <button
                type="button"
                onClick={onClearMapTileCache}
                title="Clear cached map tiles"
                aria-label="Clear cached map tiles"
                className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
        {hasServiceWorker
          ? "Itineraries save locally in your browser. Pan or zoom a destination while online to cache its map tiles for offline viewing."
          : "Itineraries save locally in your browser. Service worker caching activates on supported browsers over HTTPS or localhost."}
      </p>

      <PWAInstallButton />
    </section>
  );
}
