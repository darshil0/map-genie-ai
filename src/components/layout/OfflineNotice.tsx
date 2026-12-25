/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WifiOff, CheckCircle2, X } from "lucide-react";

interface OfflineNoticeProps {
  isOnline: boolean;
  isOfflineReady: boolean;
  onDismissOfflineReady: () => void;
  cachedTileCount: number | null;
}

export default function OfflineNotice({
  isOnline,
  isOfflineReady,
  onDismissOfflineReady,
  cachedTileCount,
}: OfflineNoticeProps) {
  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full shrink-0 bg-amber-50 border-b border-amber-200 px-3.5 py-2 text-xs text-amber-950 flex items-center justify-center gap-2 z-50"
      >
        <WifiOff className="w-3.5 h-3.5 text-amber-700 shrink-0" />
        <span className="leading-snug text-center">
          <strong className="font-semibold">Offline mode.</strong> Saved
          itineraries
          {cachedTileCount !== null && cachedTileCount > 0 ? (
            <>
              {" "}
              and{" "}
              <span className="font-mono tabular-nums font-medium">
                {cachedTileCount}
              </span>{" "}
              cached map tiles
            </>
          ) : (
            " and previously viewed map tiles"
          )}{" "}
          remain available on this device. AI suggestions and new searches
          resume when you reconnect.
        </span>
      </div>
    );
  }

  if (isOfflineReady) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full shrink-0 bg-teal-50 border-b border-teal-200 px-3.5 py-2 text-xs text-teal-950 flex items-center justify-between gap-3 z-50"
      >
        <span className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="leading-snug truncate">
            <strong className="font-semibold">Ready for offline travel.</strong>{" "}
            Saved itineraries and viewed map tiles are cached locally.
          </span>
        </span>
        <button
          type="button"
          onClick={onDismissOfflineReady}
          aria-label="Dismiss offline notice"
          className="p-1 rounded-md text-teal-800 hover:bg-teal-100 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return null;
}
