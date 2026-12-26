"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { usePolledData } from "../hooks/use-polled-data";
import { PageHeader } from "../components/page-header";
import { NozzleCard } from "../components/nozzle-card";
import { EmptyState } from "../components/empty-state";

// Shape returned by GET /admin/nozzle-monitoring (backend vocabulary:
// idle | dispensing | offline | tampered — the mock layer says active).
interface NozzleMonitorItem {
  id: string;
  nozzle_id?: string;
  station_id: string;
  status: string;
  fuel_type: string;
  current_flow_rate: number | null;
  litres_today: number;
  transactions_today: number;
  revenue_today_pkr: number;
  last_seen: string | null;
  tamper_detected?: boolean;
}

type Filter = "all" | "live" | "idle" | "flagged";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all",     label: "All"     },
  { key: "live",    label: "Live"    },
  { key: "idle",    label: "Idle"    },
  { key: "flagged", label: "Flagged" },
];

function cardStatus(status: string): "live" | "idle" | "tampered" {
  if (status === "tampered") return "tampered";
  if (status === "dispensing" || status === "active") return "live";
  return "idle";
}

const POLL_INTERVAL = 10_000;

export function NozzlesClient({ initialNozzles }: { initialNozzles: NozzleMonitorItem[] }) {
  const [filter,  setFilter] = useState<Filter>("all");
  const [station, setStation] = useState<string>("all");

  const { data, lastUpdated, refreshing, refresh } = usePolledData<{
    total: number;
    items: NozzleMonitorItem[];
  }>(
    "/admin/nozzle-monitoring?limit=500",
    POLL_INTERVAL,
    (raw) => raw as { total: number; items: NozzleMonitorItem[] }
  );
  const nozzles = data?.items ?? initialNozzles;

  const stations = useMemo(
    () => Array.from(new Set(nozzles.map((n) => n.station_id).filter(Boolean))),
    [nozzles]
  );

  const filtered = nozzles
    .filter((n) => station === "all" || n.station_id === station)
    .filter((n) => {
      const s = cardStatus(n.status);
      if (filter === "all")     return true;
      if (filter === "live")    return s === "live";
      if (filter === "idle")    return s === "idle";
      if (filter === "flagged") return s === "tampered";
      return true;
    });

  // Network totals across everything currently visible
  const totals = useMemo(
    () => ({
      litres: filtered.reduce((sum, n) => sum + (n.litres_today ?? 0), 0),
      revenue: filtered.reduce((sum, n) => sum + (n.revenue_today_pkr ?? 0), 0),
      live: filtered.filter((n) => cardStatus(n.status) === "live").length,
    }),
    [filtered]
  );

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-end justify-between">
        <PageHeader
          title="Live Nozzle Monitor"
          subtitle="Real-time status of all dispensing nozzles"
        />

        <div className="flex items-center gap-3">
          {/* Last updated + manual refresh */}
          <div className="flex items-center gap-2 text-[12px] text-[#919EAB]">
            <span className={`w-1.5 h-1.5 rounded-full ${refreshing ? "bg-[#F59E0B]" : "bg-[#22C55E]"} animate-pulse`} />
            Updated {lastUpdated ? fmtTime(lastUpdated) : "…"}
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[13px] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} strokeWidth={1.5} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>

          {/* Station filter */}
          {stations.length > 1 && (
            <select
              value={station}
              onChange={(e) => setStation(e.target.value)}
              className="border border-[#E5E7EB] rounded-lg px-3 py-1.5 bg-white text-[13px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6]"
            >
              <option value="all">All stations</option>
              {stations.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}

          {/* Filter tabs */}
          <div className="flex gap-1 p-1 bg-[#F4F6F8] rounded-lg">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`px-4 py-1.5 text-[12px] font-semibold rounded-md transition-colors ${
                  filter === f.key
                    ? "bg-white text-[#1C2536] shadow-sm"
                    : "text-[#637381] hover:text-[#1C2536]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Network summary strip */}
      <div className="flex gap-3">
        {[
          { label: "Live now",   value: String(totals.live),  style: "bg-[#F0FDF4] text-[#22C55E]" },
          { label: "Litres today",    value: `${totals.litres.toFixed(1)} L`,     style: "bg-[#F4F6F8] text-[#1C2536]" },
          { label: "Revenue today",   value: `PKR ${totals.revenue.toLocaleString()}`, style: "bg-[#F4F6F8] text-[#1C2536]" },
        ].map((c) => (
          <div key={c.label} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold ${c.style}`}>
            <span>{c.value}</span>
            <span className="font-medium opacity-70">{c.label}</span>
          </div>
        ))}
      </div>

      {filtered.length === 0 ? (
        nozzles.length === 0
          ? <EmptyState variant="nozzles" />
          : (
            <div className="flex flex-col items-center justify-center py-20 gap-2 text-center">
              <p className="text-[14px] font-medium text-[#637381]">No nozzles match this filter</p>
              <p className="text-[12px] text-[#919EAB]">Try selecting a different status</p>
            </div>
          )
      ) : (
        <div className="grid grid-cols-3 gap-6">
          {filtered.map((n) => (
            <NozzleCard
              key={n.id}
              id={n.nozzle_id || n.id.slice(0, 5)}
              status={cardStatus(n.status)}
              litres={n.litres_today ?? 0}
              pkr={n.revenue_today_pkr ?? 0}
              flowRate={n.current_flow_rate ?? null}
              transactions={n.transactions_today ?? 0}
              fuelType={n.fuel_type ?? "petrol"}
              stationId={n.station_id}
              lastSeen={n.last_seen ?? undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
