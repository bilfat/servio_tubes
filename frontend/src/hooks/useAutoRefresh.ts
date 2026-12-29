"use client";

import { useEffect, useRef } from "react";

export interface SyncSignalOptions {
  eventName?: string;
  channelName?: string;
  storageKey?: string;
  detail?: Record<string, unknown>;
}

/**
 * Broadcasts an update signal across the current window (`CustomEvent`),
 * sibling browser tabs (`BroadcastChannel`), and storage fallback (`localStorage`).
 */
export function emitSyncSignal({
  eventName,
  channelName,
  storageKey,
  detail,
}: SyncSignalOptions): void {
  if (typeof window === "undefined") return;

  const payload = {
    ...(detail || {}),
    timestamp: Date.now(),
  };

  if (eventName) {
    try {
      window.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
    } catch {
      // Ignore event dispatch issues
    }
  }

  if (channelName) {
    try {
      if ("BroadcastChannel" in window) {
        const ch = new BroadcastChannel(channelName);
        ch.postMessage(payload);
        ch.close();
      }
    } catch {
      // Ignore unsupported BroadcastChannel contexts
    }
  }

  if (storageKey) {
    try {
      window.localStorage.setItem(storageKey, String(payload.timestamp));
    } catch {
      // Ignore storage quota or private mode restrictions
    }
  }
}

export interface UseAutoRefreshOptions {
  /** Whether listeners and polling are active. Defaults to true. */
  enabled?: boolean;
  /** Polling interval in ms when tab is visible. Set 0 or omit to disable interval polling. */
  intervalMs?: number;
  /** Minimum delay between passive refreshes (focus/visibility) in ms. Defaults to 1500ms. */
  minGapMs?: number;
  /** Custom window event name that triggers an immediate silent refresh. */
  eventName?: string;
  /** BroadcastChannel name that triggers an immediate cross-tab refresh. */
  channelName?: string;
  /** localStorage key observed via `storage` events for cross-tab fallback. */
  storageKey?: string;
  /** Refresh automatically when window regains focus. Defaults to true. */
  refreshOnFocus?: boolean;
  /** Refresh automatically when tab becomes visible. Defaults to true. */
  refreshOnVisibility?: boolean;
  /** Pause interval & passive refreshes while modal/editor is active. Defaults to false. */
  paused?: boolean;
}

/**
 * Shared auto-reload hook that keeps views synchronized with backend state via:
 * - Same-tab custom events & cross-tab `BroadcastChannel` / `storage` notifications
 * - Immediate sync on browser `focus` & `visibilitychange` (visible)
 * - Battery-safe adaptive interval polling (paused automatically when tab is hidden)
 * - Concurrent request deduplication & throttling
 */
export function useAutoRefresh(
  onRefresh: () => void | Promise<unknown>,
  options: UseAutoRefreshOptions = {}
): void {
  const {
    enabled = true,
    intervalMs = 0,
    minGapMs = 1500,
    eventName,
    channelName,
    storageKey,
    refreshOnFocus = true,
    refreshOnVisibility = true,
    paused = false,
  } = options;

  const callbackRef = useRef(onRefresh);
  const inFlightRef = useRef(false);
  const pendingForcedRef = useRef(false);
  const lastRunRef = useRef(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    callbackRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled || paused || typeof window === "undefined") {
      pendingForcedRef.current = false;
      return;
    }

    let unmounted = false;

    const executeRefresh = (force: boolean) => {
      if (unmounted) return;
      if (typeof document !== "undefined" && document.hidden) return;

      if (inFlightRef.current) {
        if (force) {
          pendingForcedRef.current = true;
        }
        return;
      }

      const now = Date.now();
      if (!force && now - lastRunRef.current < minGapMs) {
        return;
      }

      lastRunRef.current = now;
      inFlightRef.current = true;

      Promise.resolve(callbackRef.current())
        .catch(() => {
          // Individual callers handle/display error state cleanly
        })
        .finally(() => {
          inFlightRef.current = false;
          if (pendingForcedRef.current && !unmounted) {
            pendingForcedRef.current = false;
            executeRefresh(true);
          }
        });
    };

    const scheduleForcedRefresh = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        executeRefresh(true);
      }, 150);
    };

    const handleFocus = () => {
      if (refreshOnFocus) {
        executeRefresh(false);
      }
    };

    const handleVisibility = () => {
      if (
        refreshOnVisibility &&
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        executeRefresh(false);
      }
    };

    const handleCustomEvent = () => scheduleForcedRefresh();
    const handleStorage = (e: StorageEvent) => {
      if (storageKey && e.key === storageKey) {
        scheduleForcedRefresh();
      }
    };

    if (refreshOnFocus) {
      window.addEventListener("focus", handleFocus);
    }
    if (refreshOnVisibility) {
      document.addEventListener("visibilitychange", handleVisibility);
    }
    if (eventName) {
      window.addEventListener(eventName, handleCustomEvent);
    }
    if (storageKey) {
      window.addEventListener("storage", handleStorage);
    }

    let channel: BroadcastChannel | null = null;
    if (channelName) {
      try {
        if ("BroadcastChannel" in window) {
          channel = new BroadcastChannel(channelName);
          channel.onmessage = () => scheduleForcedRefresh();
        }
      } catch {
        channel = null;
      }
    }

    const intervalId =
      intervalMs > 0
        ? setInterval(() => {
            if (typeof document !== "undefined" && document.hidden) return;
            executeRefresh(false);
          }, intervalMs)
        : null;

    return () => {
      unmounted = true;
      if (refreshOnFocus) {
        window.removeEventListener("focus", handleFocus);
      }
      if (refreshOnVisibility) {
        document.removeEventListener("visibilitychange", handleVisibility);
      }
      if (eventName) {
        window.removeEventListener(eventName, handleCustomEvent);
      }
      if (storageKey) {
        window.removeEventListener("storage", handleStorage);
      }
      if (channel) {
        channel.close();
      }
      if (intervalId) {
        clearInterval(intervalId);
      }
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    enabled,
    paused,
    intervalMs,
    minGapMs,
    eventName,
    channelName,
    storageKey,
    refreshOnFocus,
    refreshOnVisibility,
  ]);
}
