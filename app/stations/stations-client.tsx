"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Fuel,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Star,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "../components/page-header";
import { EmptyState } from "../components/empty-state";
import {
  FUEL_LABEL,
  FUEL_TYPES,
  backend,
  cardStyle,
  dangerBtn,
  ghostBtn,
  inputCls,
  labelCls,
  primaryBtn,
} from "@/lib/client-api";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Station {
  id: string;
  name: string;
  address: string;
  city: string;
  latitude: number;
  longitude: number;
  contact_phone?: string | null;
  fuel_types_available: string[];
  operating_hours?: string | null;
  is_active: boolean;
  avg_rating?: number | null;
  rating_count?: number;
  fraud_risk?: { is_blacklisted?: boolean; level?: number | null } | null;
}

interface Nozzle {
  id: string;
  name: string;
  station_id: string;
  fuel_type: string;
  status: string;
  is_active: boolean;
  tamper_detected: boolean;
  assigned_employee_id?: string | null;
  max_flow_rate: number;
  flow_meter_scale?: number;
  dispenser_scale?: number;
  last_seen?: string | null;
}

interface Employee {
  uid: string;
  full_name: string;
  is_active: boolean;
}

interface QrResult {
  title: string;
  subtitle: string;
  qr_data: string;
  qr_image_base64: string;
  expires_at?: string;
}

const STATUS_BADGE: Record<string, string> = {
  idle: "bg-[#F0FDF4] text-[#22C55E]",
  dispensing: "bg-[#EFF6FF] text-[#3B82F6]",
  offline: "bg-[#F4F6F8] text-[#637381]",
  tampered: "bg-[#FEF2F2] text-[#EF4444]",
  maintenance: "bg-[#FFFBEB] text-[#F59E0B]",
};

// ── Small building blocks ────────────────────────────────────────────────────

function Modal({ title, onClose, children, width = 520 }: {
  title: string; onClose: () => void; children: React.ReactNode; width?: number;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(28,37,54,0.35)" }}>
      <div className="bg-white rounded-xl w-full max-h-[90vh] overflow-y-auto" style={{ maxWidth: width, boxShadow: "0 8px 32px rgba(0,0,0,0.12)" }}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h3 className="text-[16px] font-semibold text-[#1C2536]">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F4F6F8] text-[#637381]" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

function Stars({ value, count }: { value?: number | null; count?: number }) {
  if (!count) return <span className="text-[12px] text-[#919EAB]">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-[#637381]">
      <Star size={13} fill="#F59E0B" color="#F59E0B" />
      <span className="font-semibold text-[#1C2536]">{(value ?? 0).toFixed(1)}</span>
      <span>({count})</span>
    </span>
  );
}

// ── Station form ─────────────────────────────────────────────────────────────

function StationForm({ initial, onSaved, onClose }: {
  initial: Station | null; onSaved: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    address: initial?.address ?? "",
    city: initial?.city ?? "Islamabad",
    latitude: String(initial?.latitude ?? ""),
    longitude: String(initial?.longitude ?? ""),
    contact_phone: initial?.contact_phone ?? "",
    operating_hours: initial?.operating_hours ?? "24 Hours",
    fuel_types_available: initial?.fuel_types_available ?? ["petrol", "diesel"],
    is_active: initial?.is_active ?? true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof typeof form, v: unknown) => setForm((f) => ({ ...f, [k]: v }));
  const toggleFuel = (f: string) =>
    set("fuel_types_available", form.fuel_types_available.includes(f)
      ? form.fuel_types_available.filter((x) => x !== f)
      : [...form.fuel_types_available, f]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(form.latitude), lng = Number(form.longitude);
    if (!form.name.trim() || !form.address.trim()) return setError("Name and address are required");
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
      return setError("Enter a valid latitude and longitude");
    setSaving(true);
    setError(null);
    const body = {
      ...form,
      latitude: lat,
      longitude: lng,
      contact_phone: form.contact_phone || null,
      operating_hours: form.operating_hours || null,
    };
    try {
      if (initial) await backend(`/stations/${initial.id}`, "PUT", body);
      else {
        const { is_active: _ignored, ...create } = body;
        void _ignored;
        await backend("/stations", "POST", create);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save station");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? "Edit station" : "Add station"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div><label className={labelCls}>Station name</label>
          <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="PSO Blue Area" /></div>
        <div><label className={labelCls}>Address</label>
          <input className={inputCls} value={form.address} onChange={(e) => set("address", e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>City</label>
            <input className={inputCls} value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
          <div><label className={labelCls}>Contact phone</label>
            <input className={inputCls} value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} /></div>
          <div><label className={labelCls}>Latitude</label>
            <input className={inputCls} value={form.latitude} onChange={(e) => set("latitude", e.target.value)} placeholder="33.7106" /></div>
          <div><label className={labelCls}>Longitude</label>
            <input className={inputCls} value={form.longitude} onChange={(e) => set("longitude", e.target.value)} placeholder="73.0551" /></div>
        </div>
        <div><label className={labelCls}>Operating hours</label>
          <input className={inputCls} value={form.operating_hours} onChange={(e) => set("operating_hours", e.target.value)} /></div>
        <div>
          <label className={labelCls}>Fuel types sold</label>
          <div className="flex flex-wrap gap-2">
            {FUEL_TYPES.map((f) => (
              <button type="button" key={f} onClick={() => toggleFuel(f)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors ${
                  form.fuel_types_available.includes(f)
                    ? "bg-[#E6F7F6] border-[#00B4A6] text-[#00897E]"
                    : "bg-white border-[#E5E7EB] text-[#637381]"}`}>
                {FUEL_LABEL[f]}
              </button>
            ))}
          </div>
        </div>
        {initial && (
          <label className="flex items-center gap-2 text-[13px] text-[#1C2536]">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} />
            Station is active (visible in the customer app)
          </label>
        )}
        {error && <p className="text-[13px] text-[#EF4444]">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={ghostBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryBtn} disabled={saving}>{saving ? "Saving…" : "Save station"}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── Nozzle form ──────────────────────────────────────────────────────────────

function NozzleForm({ station, initial, employees, onSaved, onClose }: {
  station: Station; initial: Nozzle | null; employees: Employee[]; onSaved: () => void; onClose: () => void;
}) {
  const [form, setForm] = useState({
    nozzle_id: "",
    name: initial?.name ?? "",
    fuel_type: initial?.fuel_type ?? station.fuel_types_available[0] ?? "petrol",
    max_flow_rate: String(initial?.max_flow_rate ?? 60),
    assigned_employee_id: initial?.assigned_employee_id ?? "",
    status: initial?.status ?? "idle",
    flow_meter_scale: String(initial?.flow_meter_scale ?? 1),
    dispenser_scale: String(initial?.dispenser_scale ?? 1),
  });
  // Test pour helper: what the app showed vs. what was really poured.
  const [pour, setPour] = useState({ shown: "", actual: "" });
  const pourScale = (current: string) => {
    const shown = Number(pour.shown), actual = Number(pour.actual), cur = Number(current) || 1;
    if (!(shown > 0) || !(actual > 0)) return null;
    // The shown value already includes the current scale, so adjust relative to it.
    return Number((cur * (actual / shown)).toPrecision(6));
  };
  const applyPour = (k: "flow_meter_scale" | "dispenser_scale") => {
    const next = pourScale(form[k]);
    if (next === null) return setError("Enter the litres the app showed and the litres actually poured");
    if (next > 1000) return setError("That ratio is out of range; check the two numbers");
    setError(null);
    set(k, String(next));
  };
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Give the nozzle a name, e.g. Pump 1 — Petrol");
    setSaving(true);
    setError(null);
    try {
      const common = {
        name: form.name.trim(),
        fuel_type: form.fuel_type,
        max_flow_rate: Number(form.max_flow_rate) || 60,
        assigned_employee_id: form.assigned_employee_id || null,
        flow_meter_scale: Number(form.flow_meter_scale) || 1,
        dispenser_scale: Number(form.dispenser_scale) || 1,
      };
      if (initial) {
        await backend(`/nozzles/${initial.id}`, "PUT", { ...common, status: form.status });
      } else {
        await backend("/nozzles", "POST", {
          ...common,
          station_id: station.id,
          nozzle_id: form.nozzle_id.trim() || undefined,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save nozzle");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? `Edit ${initial.name}` : `Add nozzle to ${station.name}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {!initial && (
          <div>
            <label className={labelCls}>Nozzle ID (optional)</label>
            <input className={inputCls} value={form.nozzle_id} onChange={(e) => set("nozzle_id", e.target.value)} placeholder="NZ001 — must match the ID flashed on the device" />
            <p className="text-[11px] text-[#919EAB] mt-1">Leave empty to generate one. Letters, numbers, - and _ only.</p>
          </div>
        )}
        <div><label className={labelCls}>Name</label>
          <input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Pump 1 — Petrol" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Fuel type</label>
            <select className={inputCls} value={form.fuel_type} onChange={(e) => set("fuel_type", e.target.value)}>
              {FUEL_TYPES.map((f) => <option key={f} value={f}>{FUEL_LABEL[f]}</option>)}
            </select></div>
          <div><label className={labelCls}>Max flow rate (L/min)</label>
            <input className={inputCls} type="number" min={1} value={form.max_flow_rate} onChange={(e) => set("max_flow_rate", e.target.value)} /></div>
        </div>
        <div><label className={labelCls}>Assigned attendant</label>
          <select className={inputCls} value={form.assigned_employee_id} onChange={(e) => set("assigned_employee_id", e.target.value)}>
            <option value="">— None —</option>
            {employees.filter((e) => e.is_active).map((e) => <option key={e.uid} value={e.uid}>{e.full_name}</option>)}
          </select></div>
        <fieldset className="rounded-xl border border-[#E5E7EB] p-3 flex flex-col gap-3">
          <legend className="px-1 text-[12px] font-semibold text-[#1C2536]">Meter calibration</legend>
          <p className="text-[11px] text-[#637381] -mt-1">
            Every reading from the pump&apos;s meters is multiplied by these values. Leave them at 1 for a
            correctly calibrated device.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>Flow meter scale</label>
              <input className={inputCls} type="number" step="any" min={0.000001} max={1000} value={form.flow_meter_scale} onChange={(e) => set("flow_meter_scale", e.target.value)} /></div>
            <div><label className={labelCls}>Dispenser scale</label>
              <input className={inputCls} type="number" step="any" min={0.000001} max={1000} value={form.dispenser_scale} onChange={(e) => set("dispenser_scale", e.target.value)} /></div>
          </div>
          <div className="rounded-lg bg-[#F4F6F8] p-3 flex flex-col gap-2">
            <p className="text-[12px] font-medium text-[#1C2536]">Calibrate from a test pour</p>
            <p className="text-[11px] text-[#637381]">Pour a known amount (e.g. a 1.5 L bottle), then enter what the app showed.</p>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} type="number" step="any" min={0} placeholder="App showed (L)" value={pour.shown} onChange={(e) => setPour((p) => ({ ...p, shown: e.target.value }))} />
              <input className={inputCls} type="number" step="any" min={0} placeholder="Actually poured (L)" value={pour.actual} onChange={(e) => setPour((p) => ({ ...p, actual: e.target.value }))} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ghostBtn} onClick={() => applyPour("flow_meter_scale")}>Apply to flow meter</button>
              <button type="button" className={ghostBtn} onClick={() => applyPour("dispenser_scale")}>Apply to dispenser</button>
            </div>
          </div>
        </fieldset>
        {initial && (
          <div><label className={labelCls}>Status</label>
            <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value)}>
              {["idle", "offline", "maintenance", "tampered"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select></div>
        )}
        {error && <p className="text-[13px] text-[#EF4444]">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={ghostBtn} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryBtn} disabled={saving}>{saving ? "Saving…" : "Save nozzle"}</button>
        </div>
      </form>
    </Modal>
  );
}

// ── QR modal ─────────────────────────────────────────────────────────────────

function QrModal({ qr, onClose }: { qr: QrResult; onClose: () => void }) {
  const src = `data:image/png;base64,${qr.qr_image_base64}`;
  const print = () => {
    const w = window.open("", "_blank", "width=480,height=640");
    if (!w) return;
    w.document.write(`<!doctype html><html><head><title>${qr.title}</title>
      <style>body{font-family:Inter,Arial,sans-serif;text-align:center;padding:32px;color:#1C2536}
      img{width:320px;height:320px}h1{font-size:22px;margin:8px 0}p{color:#637381;font-size:14px;margin:4px 0}
      .brand{color:#00B4A6;font-weight:700;letter-spacing:.5px}</style></head><body>
      <p class="brand">FUELGUARD VERIFIED PUMP</p><h1>${qr.title}</h1><p>${qr.subtitle}</p>
      <img src="${src}" alt="QR"/><p>Scan with the FuelGuard app to verify your fill-up</p>
      <p style="font-size:11px">${qr.qr_data}</p>
      <script>window.onload=()=>{window.print()}</script></body></html>`);
    w.document.close();
  };
  return (
    <Modal title={qr.title} onClose={onClose} width={420}>
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-[13px] text-[#637381]">{qr.subtitle}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`QR code ${qr.qr_data}`} className="w-64 h-64 rounded-lg border border-[#E5E7EB]" />
        <code className="text-[12px] bg-[#F4F6F8] px-2 py-1 rounded">{qr.qr_data}</code>
        {qr.expires_at && (
          <p className="text-[12px] text-[#F59E0B]">One-time code — expires {new Date(qr.expires_at).toLocaleTimeString()}</p>
        )}
        <div className="flex gap-2 pt-2">
          <a className={ghostBtn} href={src} download={`${qr.qr_data.split("/").pop()}.png`}><Download size={14} /> Download PNG</a>
          <button className={primaryBtn} onClick={print}><Printer size={14} /> Print</button>
        </div>
      </div>
    </Modal>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export function StationsClient() {
  const [stations, setStations] = useState<Station[]>([]);
  const [nozzles, setNozzles] = useState<Nozzle[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [stationForm, setStationForm] = useState<{ open: boolean; station: Station | null }>({ open: false, station: null });
  const [nozzleForm, setNozzleForm] = useState<{ open: boolean; nozzle: Nozzle | null }>({ open: false, nozzle: null });
  const [qr, setQr] = useState<QrResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, inactive, nz] = await Promise.all([
        backend<Station[]>("/stations?is_active=true"),
        backend<Station[]>("/stations?is_active=false"),
        backend<Nozzle[]>("/nozzles"),
      ]);
      const all = [...active, ...inactive].sort((a, b) => a.name.localeCompare(b.name));
      setStations(all);
      setNozzles(nz);
      setSelectedId((cur) => cur && all.some((s) => s.id === cur) ? cur : all[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load stations");
    } finally {
      setLoading(false);
    }
    backend<{ items: Employee[] }>("/admin/employees?is_active=true")
      .then((r) => setEmployees(r.items ?? []))
      .catch(() => setEmployees([]));
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? stations.filter((s) => `${s.name} ${s.city} ${s.address}`.toLowerCase().includes(q)) : stations;
  }, [stations, query]);

  const selected = stations.find((s) => s.id === selectedId) ?? null;
  const stationNozzles = nozzles.filter((n) => n.station_id === selectedId);
  const employeeName = (uid?: string | null) => employees.find((e) => e.uid === uid)?.full_name ?? (uid ? "Unknown" : "—");

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  const deleteStation = async (s: Station) => {
    const count = nozzles.filter((n) => n.station_id === s.id).length;
    if (!confirm(`Delete ${s.name}?${count ? ` Its ${count} nozzle(s) will stop working.` : ""}`)) return;
    setBusy(s.id);
    try {
      await backend(`/stations/${s.id}`, "DELETE");
      flash("Station deleted");
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(null);
    }
  };

  const deleteNozzle = async (n: Nozzle) => {
    if (!confirm(`Delete nozzle ${n.name} (${n.id})?`)) return;
    setBusy(n.id);
    try {
      await backend(`/nozzles/${n.id}`, "DELETE");
      flash("Nozzle deleted");
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(null);
    }
  };

  const showPumpQr = async (n: Nozzle) => {
    setBusy(`qr_${n.id}`);
    try {
      const r = await backend<{ qr_data: string; qr_image_base64: string }>(`/nozzles/${n.id}/qr`);
      setQr({ ...r, title: n.name, subtitle: `${selected?.name ?? ""} · ${FUEL_LABEL[n.fuel_type] ?? n.fuel_type} · ${n.id}` });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not generate QR");
    } finally {
      setBusy(null);
    }
  };

  const showSessionQr = async (n: Nozzle) => {
    setBusy(`sq_${n.id}`);
    try {
      const r = await backend<{ qr_data: string; qr_image_base64: string; expires_at: string }>(
        "/sessions/generate-qr", "POST", { nozzle_id: n.id, expires_in_seconds: 300 },
      );
      setQr({ ...r, title: `${n.name} — one-time session`, subtitle: "Customer scans this to claim one fuelling session" });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not generate session QR");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <PageHeader title="Stations, Nozzles & QR Codes" subtitle="Register stations and pumps, assign attendants, and print the QR codes customers scan" />
        <div className="flex gap-2">
          <button className={ghostBtn} onClick={() => void load()}><RefreshCw size={14} /> Refresh</button>
          <button className={primaryBtn} onClick={() => setStationForm({ open: true, station: null })}><Plus size={14} /> Add station</button>
        </div>
      </div>

      {notice && <div className="px-4 py-3 rounded-lg bg-[#F0FDF4] text-[#15803D] text-[13px] font-medium">{notice}</div>}
      {error && <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-[13px]">{error}</div>}

      {loading && !stations.length ? (
        <div className="bg-white rounded-xl p-10 text-center text-[13px] text-[#919EAB]" style={cardStyle}>Loading stations…</div>
      ) : !stations.length ? (
        <div className="bg-white rounded-xl" style={cardStyle}>
          <EmptyState variant="nozzles" title="No stations yet" subtitle="Add your first station, then register its nozzles and print their QR codes." />
        </div>
      ) : (
        <div className="grid grid-cols-[320px_1fr] gap-6 items-start">
          {/* Station list */}
          <div className="bg-white rounded-xl overflow-hidden" style={cardStyle}>
            <div className="p-3 border-b border-[#E5E7EB]">
              <input className={inputCls} placeholder="Search stations…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="max-h-[640px] overflow-y-auto">
              {filtered.map((s) => {
                const count = nozzles.filter((n) => n.station_id === s.id).length;
                return (
                  <button key={s.id} onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left px-4 py-3 border-b border-[#F1F3F5] last:border-0 transition-colors ${
                      s.id === selectedId ? "bg-[#E6F7F6]" : "hover:bg-[#F9FAFB]"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#1C2536] truncate">{s.name}</p>
                      {!s.is_active && <span className="text-[10px] font-semibold bg-[#F4F6F8] text-[#637381] px-1.5 py-0.5 rounded">Inactive</span>}
                      {s.fraud_risk?.is_blacklisted && <span className="text-[10px] font-semibold bg-[#FEF2F2] text-[#EF4444] px-1.5 py-0.5 rounded">Flagged</span>}
                    </div>
                    <p className="text-[12px] text-[#919EAB] truncate">{s.city} · {count} nozzle{count === 1 ? "" : "s"}</p>
                    <div className="mt-1"><Stars value={s.avg_rating} count={s.rating_count} /></div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected station */}
          {selected && (
            <div className="flex flex-col gap-6">
              <div className="bg-white rounded-xl p-6" style={cardStyle}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-[18px] font-semibold text-[#1C2536]">{selected.name}</h3>
                    <p className="text-[13px] text-[#637381] mt-1 flex items-center gap-1"><MapPin size={13} /> {selected.address}, {selected.city}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-3 text-[12px] text-[#637381]">
                      <Stars value={selected.avg_rating} count={selected.rating_count} />
                      <span>· {selected.operating_hours || "Hours not set"}</span>
                      {selected.contact_phone && <span>· {selected.contact_phone}</span>}
                      <span>· {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {selected.fuel_types_available.map((f) => (
                        <span key={f} className="text-[11px] font-semibold bg-[#F4F6F8] text-[#1A2744] px-2 py-0.5 rounded-full">{FUEL_LABEL[f] ?? f}</span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button className={ghostBtn} onClick={() => setStationForm({ open: true, station: selected })}><Pencil size={14} /> Edit</button>
                    <button className={dangerBtn} disabled={busy === selected.id} onClick={() => void deleteStation(selected)}><Trash2 size={14} /> Delete</button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl" style={cardStyle}>
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#1C2536]">Nozzles</h3>
                    <p className="text-[12px] text-[#919EAB]">Print the pump QR once and stick it on the dispenser. One-time QR codes expire after 5 minutes.</p>
                  </div>
                  <button className={primaryBtn} onClick={() => setNozzleForm({ open: true, nozzle: null })}><Plus size={14} /> Add nozzle</button>
                </div>
                {!stationNozzles.length ? (
                  <EmptyState variant="nozzles" title="No nozzles at this station" subtitle="Add a nozzle to generate its QR code." />
                ) : (
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-[12px] font-semibold uppercase tracking-[0.4px] text-[#637381] border-b border-[#E5E7EB]">
                        <th className="px-6 py-3">Nozzle</th><th className="px-3 py-3">Fuel</th><th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3">Attendant</th><th className="px-6 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stationNozzles.map((n) => (
                        <tr key={n.id} className="border-b border-[#F1F3F5] last:border-0 text-[14px] text-[#1C2536]">
                          <td className="px-6 py-3">
                            <p className="font-semibold flex items-center gap-1.5"><Fuel size={14} className="text-[#00B4A6]" /> {n.name}</p>
                            <p className="text-[12px] text-[#919EAB] font-mono">{n.id}</p>
                          </td>
                          <td className="px-3 py-3">{FUEL_LABEL[n.fuel_type] ?? n.fuel_type}</td>
                          <td className="px-3 py-3">
                            <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-md capitalize ${STATUS_BADGE[n.tamper_detected ? "tampered" : n.status] ?? STATUS_BADGE.offline}`}>
                              {n.tamper_detected ? "tampered" : n.status}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-[13px] text-[#637381]">{employeeName(n.assigned_employee_id)}</td>
                          <td className="px-6 py-3">
                            <div className="flex justify-end gap-1.5">
                              <button className={ghostBtn} title="Printable pump QR" disabled={busy === `qr_${n.id}`} onClick={() => void showPumpQr(n)}><QrCode size={14} /> Pump QR</button>
                              <button className={ghostBtn} title="One-time session QR" disabled={busy === `sq_${n.id}`} onClick={() => void showSessionQr(n)}><Timer size={14} /></button>
                              <button className={ghostBtn} title="Edit" onClick={() => setNozzleForm({ open: true, nozzle: n })}><Pencil size={14} /></button>
                              <button className={dangerBtn} title="Delete" disabled={busy === n.id} onClick={() => void deleteNozzle(n)}><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {stationForm.open && (
        <StationForm initial={stationForm.station}
          onClose={() => setStationForm({ open: false, station: null })}
          onSaved={() => { setStationForm({ open: false, station: null }); flash("Station saved"); void load(); }} />
      )}
      {nozzleForm.open && selected && (
        <NozzleForm station={selected} initial={nozzleForm.nozzle} employees={employees}
          onClose={() => setNozzleForm({ open: false, nozzle: null })}
          onSaved={() => { setNozzleForm({ open: false, nozzle: null }); flash("Nozzle saved"); void load(); }} />
      )}
      {qr && <QrModal qr={qr} onClose={() => setQr(null)} />}
    </div>
  );
}
