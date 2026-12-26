"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// ── Memoized polling ─────────────────────────────────────────────────────────
// The live views poll every few seconds. Naive setInterval + setState
// re-renders the whole table even when the payload is byte-identical, which
// is exactly when nothing visually changed. This hook:
//
//   1. chains setTimeout instead of setInterval so a slow response can never
//      overlap the next request,
//   2. skips the data update unless the payload actually changed (stable
//      JSON compare) — the heavy tables stay referentially still,
//   3. pauses while the tab is hidden and catches up on focus,
//   4. keeps the optional transform in a ref so callers can pass an inline
//      arrow without restarting the poll loop on every render.

function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, val) =>
    val instanceof Date ? val.toISOString() : val
  );
}

interface PolledData<T> {
  data: T | null;
  lastUpdated: Date | null;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function usePolledData<T>(
  path: string,
  pollMs: number,
  transform?: (raw: unknown) => T
): PolledData<T> {
  const [data, setData] = useState<T | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inFlight = useRef(false);
  const lastFingerprint = useRef<string>("");
  const mounted = useRef(true);
  const transformRef = useRef(transform);
  useEffect(() => {
    transformRef.current = transform;
  });

  const fetchData = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (mounted.current) setRefreshing(true);
    try {
      const res = await fetch(`/api/backend${path}`);
      if (res.status === 401) {
        // Session expired mid-use — log out immediately, never half-render.
        window.location.href = "/signin?expired=1";
        return;
      }
      if (!res.ok) throw new Error(`Request failed (${res.status})`);

      const raw = await res.json();
      const next = transformRef.current
        ? transformRef.current(raw)
        : (raw as T);

      // The expensive part of a re-render is recomputing derived tables from
      // a new array identity — skip the update unless the payload moved.
      const fingerprint = stableStringify(next);
      if (fingerprint !== lastFingerprint.current) {
        lastFingerprint.current = fingerprint;
        if (mounted.current) {
          setData(next);
          setLastUpdated(new Date());
          setError(null);
        }
      }
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : "Request failed");
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, [path]);

  // Manual refresh bypasses the fingerprint (the caller wants a visible tick).
  const refresh = useCallback(async () => {
    lastFingerprint.current = "";
    await fetchData();
  }, [fetchData]);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      if (cancelled) return;
      if (document.hidden) {
        timer = setTimeout(tick, pollMs);
        return;
      }
      await fetchData();
      if (!cancelled) timer = setTimeout(tick, pollMs);
    };

    void tick();
    const onVisible = () => {
      if (!document.hidden) void fetchData();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      mounted.current = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchData, pollMs]);

  return { data, lastUpdated, refreshing, error, refresh };
}
