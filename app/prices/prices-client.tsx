"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, History, RefreshCw, X } from "lucide-react";
import { PageHeader } from "../components/page-header";
import {
  FUEL_LABEL,
  FUEL_TYPES,
  backend,
  cardStyle,
  ghostBtn,
  inputCls,
  primaryBtn,
} from "@/lib/client-api";

interface Station {
  id: string;
  name: string;
  city: string;
  fuel_types_available: string[];
}

interface PriceDoc {
  id: string;
  station_id: string | null;
  fuel_type: string;
  price_per_litre: number;
  effective_from?: string;
  created_at?: string;
  is_sample?: boolean;
  updated_by?: string;
}

interface HistoryDoc extends PriceDoc {
  archived_at?: string;
}

const stamp = (p: PriceDoc) => new Date(p.effective_from ?? p.created_at ?? 0).getTime();

// Price documents exist under two id shapes, so keep the newest per pair —
// the same rule the backend uses when it bills a session.
function newestByKey(prices: PriceDoc[]) {
  const map = new Map<string, PriceDoc>();
  for (const p of prices) {
    const key = `${p.station_id ?? "global"}|${p.fuel_type}`;
    const cur = map.get(key);
    if (!cur || stamp(p) > stamp(cur)) map.set(key, p);
  }
  return map;
}

function PriceCell({ current, onSave }: {
  current?: PriceDoc; onSave: (value: number) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(current?.price_per_litre ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setValue(String(current?.price_per_litre ?? "")), [current?.price_per_litre]);

  const save = async () => {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0 || n > 5000) return setError("Enter a price between 1 and 5000");
    setSaving(true);
    setError(null);
    try {
      await onSave(Math.round(n * 100) / 100);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button onClick={() => setEditing(true)} className="text-left w-full rounded-lg px-2 py-1.5 hover:bg-[#F4F6F8] transition-colors group">
        {current ? (
          <>
            <span className="text-[14px] font-semibold text-[#1C2536]">PKR {current.price_per_litre.toFixed(2)}</span>
            {current.is_sample && <span className="ml-1.5 text-[10px] font-semibold bg-[#FFFBEB] text-[#B45309] px-1.5 py-0.5 rounded">sample</span>}
            <span className="block text-[11px] text-[#919EAB]">
              {current.effective_from ? new Date(current.effective_from).toLocaleDateString() : "—"}
              <span className="opacity-0 group-hover:opacity-100 text-[#00B4A6] ml-1">· edit</span>
            </span>
          </>
        ) : (
          <span className="text-[13px] text-[#00B4A6] font-medium">+ Set price</span>
        )}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <input autoFocus className={`${inputCls} !w-24 !py-1.5`} type="number" step="0.01" min="1" value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void save(); if (e.key === "Escape") setEditing(false); }} />
        <button onClick={() => void save()} disabled={saving} className="p-1.5 rounded-md bg-[#00B4A6] text-white" aria-label="Save price"><Check size={14} /></button>
        <button onClick={() => setEditing(false)} className="p-1.5 rounded-md hover:bg-[#F4F6F8] text-[#637381]" aria-label="Cancel"><X size={14} /></button>
      </div>
      {error && <span className="text-[11px] text-[#EF4444]">{error}</span>}
    </div>
  );
}

export function PricesClient() {
  const [stations, setStations] = useState<Station[]>([]);
  const [prices, setPrices] = useState<PriceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [history, setHistory] = useState<{ station: Station; items: HistoryDoc[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [st, pr] = await Promise.all([
        backend<Station[]>("/stations?is_active=true"),
        backend<PriceDoc[]>("/transactions/prices/current"),
      ]);
      setStations(st.sort((a, b) => a.name.localeCompare(b.name)));
      setPrices(pr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load prices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const newest = useMemo(() => newestByKey(prices), [prices]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? stations.filter((s) => `${s.name} ${s.city}`.toLowerCase().includes(q)) : stations;
  }, [stations, query]);

  const flash = (m: string) => { setNotice(m); setTimeout(() => setNotice(null), 3000); };

  const saveStationPrice = async (station: Station, fuel: string, value: number) => {
    await backend(
      `/prices/${encodeURIComponent(station.id)}/update?fuel_type=${fuel}&price_per_litre=${value}`, "POST",
    );
    flash(`${FUEL_LABEL[fuel]} at ${station.name} is now PKR ${value.toFixed(2)}`);
    await load();
  };

  const saveGlobalPrice = async (fuel: string, value: number) => {
    await backend("/transactions/prices/current", "PUT", { fuel_type: fuel, price_per_litre: value, station_id: null });
    flash(`Default ${FUEL_LABEL[fuel]} price is now PKR ${value.toFixed(2)}`);
    await load();
  };

  const openHistory = async (station: Station) => {
    try {
      const items = await backend<HistoryDoc[]>(`/prices/${encodeURIComponent(station.id)}/history`);
      setHistory({ station, items });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not load history");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <PageHeader title="Fuel Prices" subtitle="The price set here is what customers are billed — the app never chooses its own price" />
        <button className={ghostBtn} onClick={() => void load()}><RefreshCw size={14} /> Refresh</button>
      </div>

      {notice && <div className="px-4 py-3 rounded-lg bg-[#F0FDF4] text-[#15803D] text-[13px] font-medium">{notice}</div>}
      {error && <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-[13px]">{error}</div>}

      {/* Global defaults */}
      <div className="bg-white rounded-xl p-6" style={cardStyle}>
        <h3 className="text-[15px] font-semibold text-[#1C2536]">Default prices</h3>
        <p className="text-[12px] text-[#919EAB] mb-4">Used when a station has no price of its own for that fuel.</p>
        <div className="grid grid-cols-5 gap-4">
          {FUEL_TYPES.map((f) => (
            <div key={f} className="rounded-lg border border-[#E5E7EB] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.6px] text-[#919EAB] mb-1">{FUEL_LABEL[f]}</p>
              <PriceCell current={newest.get(`global|${f}`)} onSave={(v) => saveGlobalPrice(f, v)} />
            </div>
          ))}
        </div>
      </div>

      {/* Per-station table */}
      <div className="bg-white rounded-xl" style={cardStyle}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB] gap-4">
          <div>
            <h3 className="text-[15px] font-semibold text-[#1C2536]">Station prices</h3>
            <p className="text-[12px] text-[#919EAB]">Click a price to change it. Changes apply to new sessions; every change is archived in price history.</p>
          </div>
          <input className={`${inputCls} !w-64`} placeholder="Search stations…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {loading && !stations.length ? (
          <p className="p-10 text-center text-[13px] text-[#919EAB]">Loading prices…</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-[12px] font-semibold uppercase tracking-[0.4px] text-[#637381] border-b border-[#E5E7EB]">
                  <th className="px-6 py-3">Station</th>
                  {FUEL_TYPES.map((f) => <th key={f} className="px-3 py-3">{FUEL_LABEL[f]}</th>)}
                  <th className="px-6 py-3 text-right">History</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id} className="border-b border-[#F1F3F5] last:border-0 align-top">
                    <td className="px-6 py-3">
                      <p className="text-[14px] font-semibold text-[#1C2536]">{s.name}</p>
                      <p className="text-[12px] text-[#919EAB]">{s.city}</p>
                    </td>
                    {FUEL_TYPES.map((f) => (
                      <td key={f} className="px-3 py-2 min-w-[130px]">
                        {s.fuel_types_available.includes(f) || newest.has(`${s.id}|${f}`) ? (
                          <PriceCell current={newest.get(`${s.id}|${f}`)} onSave={(v) => saveStationPrice(s, f, v)} />
                        ) : (
                          <span className="text-[12px] text-[#C4CDD5] px-2">Not sold</span>
                        )}
                      </td>
                    ))}
                    <td className="px-6 py-3 text-right">
                      <button className={ghostBtn} onClick={() => void openHistory(s)}><History size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {history && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(28,37,54,0.35)" }}>
          <div className="bg-white rounded-xl w-full max-w-[520px] max-h-[80vh] overflow-y-auto" style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.12)" }}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
              <h3 className="text-[16px] font-semibold text-[#1C2536]">Price history — {history.station.name}</h3>
              <button onClick={() => setHistory(null)} className="p-1.5 rounded-lg hover:bg-[#F4F6F8] text-[#637381]" aria-label="Close"><X size={18} /></button>
            </div>
            <div className="px-6 py-4">
              {!history.items.length ? (
                <p className="text-[13px] text-[#919EAB] text-center py-6">No earlier prices recorded</p>
              ) : (
                <table className="w-full text-[13px]">
                  <thead><tr className="text-left text-[11px] uppercase text-[#637381]"><th className="py-2">Fuel</th><th>Price</th><th>Effective from</th></tr></thead>
                  <tbody>
                    {history.items.map((h, i) => (
                      <tr key={h.id ?? i} className="border-t border-[#F1F3F5]">
                        <td className="py-2">{FUEL_LABEL[h.fuel_type] ?? h.fuel_type}</td>
                        <td className="font-semibold">PKR {Number(h.price_per_litre).toFixed(2)}</td>
                        <td className="text-[#637381]">{h.effective_from ? new Date(h.effective_from).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="flex justify-end pt-4"><button className={primaryBtn} onClick={() => setHistory(null)}>Close</button></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
