"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FraudAlert } from "@/lib/types";

// ── Live fraud + tamper alert feed ───────────────────────────────────────────
// Polls the authenticated proxy so the bell badge, the drawer and the toast
// stack all share one request loop. "Read" state persists in localStorage so
// a reload does not resurrect alerts the admin has already seen.

const POLL_MS = 15_000;
const READ_KEY = "fg_read_alerts";

interface TamperAlertRaw {
  id: string;
  nozzle_id: string;
  alert_type: string;
  description?: string | null;
  resolved?: boolean;
  timestamp?: string;
}

export interface LiveAlert extends FraudAlert {
  source: "fraud" | "tamper";
}

function loadRead(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function saveRead(ids: Set<string>) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids].slice(-500)));
  } catch {
    /* storage full or blocked — read state stays in memory */
  }
}

async function getJson<T>(path: string): Promise<T | null> {
  const res = await fetch(`/api/backend${path}`);
  if (res.status === 401) {
    window.location.href = "/signin?expired=1";
    return null;
  }
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export function useLiveAlerts() {
  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [read, setRead] = useState<Set<string>>(new Set());
  const [fresh, setFresh] = useState<LiveAlert[]>([]);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => setRead(loadRead()), []);

  const poll = useCallback(async () => {
    try {
      const [fraud, tamper] = await Promise.all([
        getJson<{ items: FraudAlert[] }>("/fraud/alerts?limit=30"),
        getJson<TamperAlertRaw[]>("/nozzles/alerts/tamper?resolved=false"),
      ]);
      const merged: LiveAlert[] = [
        ...(fraud?.items ?? []).map((a) => ({ ...a, source: "fraud" as const })),
        ...(tamper ?? []).map((t) => ({
          id: `tamper_${t.id}`,
          alert_type: `tamper_${t.alert_type || "alert"}`,
          severity: "critical" as const,
          status: "open" as const,
          nozzle_id: t.nozzle_id,
          transaction_id: null,
          description: t.description || "Hardware tamper sensor triggered",
          evidence: {},
          created_at: t.timestamp ?? new Date().toISOString(),
          resolved_at: null,
          resolved_by: null,
          source: "tamper" as const,
        })),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      if (known.current === null) {
        known.current = new Set(merged.map((a) => a.id));
      } else {
        const arrived = merged.filter(
          (a) =>
            !known.current!.has(a.id) &&
            a.status !== "resolved" &&
            (a.severity === "high" || a.severity === "critical")
        );
        merged.forEach((a) => known.current!.add(a.id));
        if (arrived.length) setFresh((prev) => [...arrived, ...prev].slice(0, 4));
      }
      setAlerts(merged.slice(0, 40));
    } catch {
      /* keep the last good state; the next tick retries */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (cancelled) return;
      if (!document.hidden) await poll();
      if (!cancelled) timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    const onVisible = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const markRead = useCallback((id: string) => {
    setRead((prev) => {
      const next = new Set(prev).add(id);
      saveRead(next);
      return next;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setRead((prev) => {
      const next = new Set(prev);
      alerts.forEach((a) => next.add(a.id));
      saveRead(next);
      return next;
    });
  }, [alerts]);

  const dismissFresh = useCallback((id: string) => {
    setFresh((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const unreadCount = alerts.filter((a) => !read.has(a.id) && a.status !== "resolved").length;

  return { alerts, loading, read, unreadCount, markRead, markAllRead, fresh, dismissFresh, refresh: poll };
}
