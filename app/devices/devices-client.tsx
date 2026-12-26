"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Copy,
  Cpu,
  Gauge,
  Plus,
  Radio,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { PageHeader } from "../components/page-header";
import { EmptyState } from "../components/empty-state";
import type { DeviceCommand, FirmwareRelease, IoTDevice, TelemetryItem } from "@/lib/types";
import { uploadFirmwareAction } from "./actions";

// All device calls go through the authenticated proxy - the session cookie is
// httpOnly, so the browser never holds a token and the server attaches it.
async function proxy(path: string, method = "GET", body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`/api/backend${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    window.location.href = "/signin?expired=1";
    throw new Error("Session expired");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { detail?: string }).detail ?? "Request failed");
  }
  return data;
}
import { relativeTime } from "../flagging/flagging-shared";

const DEVICE_TYPE_LABEL: Record<string, string> = {
  esp32: "Dispenser unit",
  flow_meter: "Flow meter",
  camera: "Camera",
  gateway: "Gateway",
};

const COMMAND_LABEL: Record<string, string> = {
  camera_capture: "Camera capture",
  flow_meter_calibrate: "Flow calibration",
  firmware_update: "Firmware update",
};

const COMMAND_STATUS_BADGE: Record<string, string> = {
  pending:   "bg-[#FFFBEB] text-[#F59E0B]",
  delivered: "bg-[#EFF6FF] text-[#3B82F6]",
  complete:  "bg-[#F0FDF4] text-[#22C55E]",
  failed:    "bg-[#FEF2F2] text-[#EF4444]",
};

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function fmtBytes(n: number): string {
  if (n >= 1_048_576) return `${(n / 1_048_576).toFixed(1)} MB`;
  return `${Math.round(n / 1024)} KB`;
}

// ── Register device modal — shows the key exactly once ───────────────────────

function RegisterDeviceModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ device_id: string; device_key: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = (formData: FormData) => {
    setError(null);
    startTransition(async () => {
      try {
        const res = (await proxy("/iot/devices/register", "POST", {
          device_id: String(formData.get("device_id") ?? "").trim(),
          device_type: String(formData.get("device_type") ?? "esp32"),
          nozzle_id: String(formData.get("nozzle_id") ?? "").trim() || undefined,
          station_id: String(formData.get("station_id") ?? "").trim() || undefined,
          firmware_version: String(formData.get("firmware_version") ?? "1.0.0").trim(),
        })) as { device_id: string; device_key: string };
        setCreated({ device_id: res.device_id, device_key: res.device_key });
        onSaved();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Registration failed");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="bg-white rounded-2xl w-[440px] max-h-[90vh] overflow-y-auto p-6"
        style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
      >
        {!created ? (
          <>
            <p className="text-[16px] font-semibold text-[#1C2536]">Register device</p>
            {error && <p className="text-[13px] text-[#EF4444] mt-2">{error}</p>}
            <form
              action={submit}
              className="flex flex-col gap-4 mt-4"
            >
              {[
                { name: "device_id", label: "Device id", placeholder: "FG-ESP32-0007", required: true },
                { name: "nozzle_id", label: "Nozzle id (optional)", placeholder: "NOZ-01", required: false },
                { name: "station_id", label: "Station id (optional)", placeholder: "ST-KHI-01", required: false },
                { name: "firmware_version", label: "Firmware version", placeholder: "1.0.0", required: true },
              ].map((f) => (
                <div key={f.name}>
                  <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
                    {f.label}
                  </label>
                  <input
                    name={f.name}
                    required={f.required}
                    placeholder={f.placeholder}
                    className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6] placeholder:text-[#919EAB]"
                  />
                </div>
              ))}
              <div>
                <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
                  Device type
                </label>
                <select
                  name="device_type"
                  className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6]"
                >
                  <option value="esp32">Dispenser unit</option>
                  <option value="camera">Camera</option>
                  <option value="flow_meter">Flow meter</option>
                  <option value="gateway">Gateway</option>
                </select>
              </div>
              <div className="flex gap-3 mt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
                >
                  {isPending ? "Registering…" : "Register"}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p className="text-[16px] font-semibold text-[#1C2536]">Device registered</p>
            <p className="text-[13px] text-[#637381] mt-1 leading-relaxed">
              Copy the device key now. It is shown once and cannot be recovered from the server.
            </p>
            <div className="mt-4 p-4 rounded-lg bg-[#F4F6F8] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#919EAB] uppercase tracking-[0.4px] font-medium">Device id</span>
                <span className="text-[14px] font-mono font-semibold text-[#1C2536]">{created.device_id}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#919EAB] uppercase tracking-[0.4px] font-medium">Device key</span>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-mono font-semibold text-[#00B4A6] break-all">{created.device_key}</span>
                  <button
                    onClick={() => {
                      void navigator.clipboard.writeText(created.device_key);
                      setCopied(true);
                    }}
                    className="p-1 rounded-md hover:bg-white text-[#637381] transition-colors shrink-0"
                    aria-label="Copy device key"
                  >
                    <Copy size={14} strokeWidth={1.5} />
                  </button>
                </div>
              </div>
              {copied && <span className="text-[12px] text-[#22C55E] font-medium">Copied</span>}
            </div>
            <button
              onClick={onClose}
              className="w-full mt-5 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors"
            >
              Done
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Calibration modal ────────────────────────────────────────────────────────

function CalibrateModal({
  device,
  onClose,
}: {
  device: IoTDevice;
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [factor, setFactor] = useState("7.5");
  const [offset, setOffset] = useState("0");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = () => {
    const parsedFactor = Number(factor);
    const parsedOffset = Number(offset);
    if (!Number.isFinite(parsedFactor) || parsedFactor <= 0) {
      setError("Calibration factor must be a positive number (pulses per litre).");
      return;
    }
    startTransition(async () => {
      try {
        await proxy(`/iot/devices/${encodeURIComponent(device.device_id)}/calibrate`, "PUT", {
          calibration_factor: parsedFactor,
          offset: Number.isFinite(parsedOffset) ? parsedOffset : 0,
        });
        setDone(true);
        setTimeout(onClose, 1600);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Calibration failed");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="bg-white rounded-2xl w-[420px] p-6"
        style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
      >
        <p className="text-[16px] font-semibold text-[#1C2536]">Calibrate flow meter</p>
        <p className="text-[13px] text-[#637381] mt-1">
          {device.device_id} · pulses per litre
        </p>
        {done ? (
          <p className="text-[13px] text-[#22C55E] font-medium mt-4">
            Calibration command queued. The device confirms on its next poll.
          </p>
        ) : (
          <>
            {error && <p className="text-[13px] text-[#EF4444] mt-2">{error}</p>}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div>
                <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
                  Pulses per litre
                </label>
                <input
                  value={factor}
                  onChange={(e) => setFactor(e.target.value)}
                  inputMode="decimal"
                  className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6]"
                />
              </div>
              <div>
                <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
                  Offset (litres)
                </label>
                <input
                  value={offset}
                  onChange={(e) => setOffset(e.target.value)}
                  inputMode="decimal"
                  className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6]"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
              >
                {isPending ? "Sending…" : "Queue calibration"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Firmware push modal ──────────────────────────────────────────────────────

function FirmwarePushModal({
  device,
  firmware,
  onClose,
}: {
  device: IoTDevice;
  firmware: FirmwareRelease[];
  onClose: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [version, setVersion] = useState(firmware[0]?.version ?? "");
  const [force, setForce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = () => {
    if (!version) {
      setError("Pick a firmware version.");
      return;
    }
    startTransition(async () => {
      try {
        await proxy(`/iot/devices/${encodeURIComponent(device.device_id)}/firmware/update`, "POST", {
          firmware_version: version,
          force,
        });
        setDone(true);
        setTimeout(onClose, 1600);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Firmware push failed");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="bg-white rounded-2xl w-[420px] p-6"
        style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
      >
        <p className="text-[16px] font-semibold text-[#1C2536]">Push firmware</p>
        <p className="text-[13px] text-[#637381] mt-1">
          {device.device_id} is on version {device.firmware_version}
        </p>
        {done ? (
          <p className="text-[13px] text-[#22C55E] font-medium mt-4">
            Update queued. The device downloads and installs on its next poll.
          </p>
        ) : (
          <>
            {error && <p className="text-[13px] text-[#EF4444] mt-2">{error}</p>}
            <div className="mt-4">
              <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
                Target version
              </label>
              <select
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6]"
              >
                {firmware.map((f) => (
                  <option key={f.id} value={f.version}>
                    {f.version} {f.is_mandatory ? "(mandatory)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 mt-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={force}
                onChange={(e) => setForce(e.target.checked)}
                className="w-4 h-4 accent-[#00B4A6]"
              />
              <span className="text-[13px] text-[#1C2536]">
                Force install even if the device already runs this version
              </span>
            </label>
            <div className="flex gap-3 mt-5">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
              >
                {isPending ? "Sending…" : "Queue update"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Firmware upload form ─────────────────────────────────────────────────────

function FirmwareUploadCard({ onUploaded }: { onUploaded: () => void }) {
  const [isPending, startTransition] = useTransition();
  const [version, setVersion] = useState("");
  const [notes, setNotes] = useState("");
  const [mandatory, setMandatory] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = () => {
    if (!version.trim() || !file) {
      setError("A version label and a binary file are both required.");
      return;
    }
    setError(null);
    const formData = new FormData();
    formData.set("version", version.trim());
    formData.set("release_notes", notes.trim());
    formData.set("is_mandatory", mandatory ? "true" : "false");
    formData.set("file", file);
    startTransition(async () => {
      const res = await uploadFirmwareAction(formData);
      if (res.error) {
        setError(res.error);
        return;
      }
      setSaved(true);
      setVersion("");
      setNotes("");
      setFile(null);
      onUploaded();
      setTimeout(() => setSaved(false), 2500);
    });
  };

  return (
    <div
      className="bg-white rounded-xl p-6"
      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-lg bg-[#E6F7F6] flex items-center justify-center">
          <Upload size={18} strokeWidth={1.5} color="#00B4A6" />
        </div>
        <div>
          <p className="text-[14px] font-semibold text-[#1C2536]">Publish firmware</p>
          <p className="text-[13px] text-[#637381]">
            Uploaded binaries are stored on Cloudinary and delivered over the air
          </p>
        </div>
      </div>

      {error && <p className="text-[13px] text-[#EF4444] mb-3">{error}</p>}

      <div className="grid grid-cols-3 gap-4 items-end">
        <div>
          <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
            Version
          </label>
          <input
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            placeholder="1.5.0"
            className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6] placeholder:text-[#919EAB]"
          />
        </div>
        <div>
          <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
            Release notes
          </label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What changed"
            className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6] placeholder:text-[#919EAB]"
          />
        </div>
        <div>
          <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
            Binary
          </label>
          <input
            type="file"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-[13px] text-[#637381] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#F4F6F8] file:text-[#637381] file:text-[13px] file:font-medium hover:file:bg-[#E5E7EB] file:cursor-pointer file:transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center justify-between mt-4">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={mandatory}
            onChange={(e) => setMandatory(e.target.checked)}
            className="w-4 h-4 accent-[#00B4A6]"
          />
          <span className="text-[13px] text-[#1C2536]">Mark as mandatory</span>
        </label>
        <div className="flex items-center gap-3">
          {saved && <span className="text-[13px] font-medium text-[#22C55E]">Published</span>}
          <button
            onClick={submit}
            disabled={isPending}
            className="px-4 py-2 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
          >
            {isPending ? "Uploading…" : "Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Command history drawer ───────────────────────────────────────────────────

function CommandHistoryDrawer({
  device,
  commands,
  onClose,
}: {
  device: IoTDevice;
  commands: DeviceCommand[];
  onClose: () => void;
}) {
  const list = commands.filter((c) => c.device_id === device.device_id);
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        className="relative bg-white h-full w-[400px] flex flex-col"
        style={{ boxShadow: "-4px 0 24px rgba(0,0,0,0.10)", transition: "transform 200ms ease" }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div>
            <p className="text-[14px] font-semibold text-[#1C2536]">Command history</p>
            <p className="text-[12px] text-[#919EAB] font-mono">{device.device_id}</p>
          </div>
          <button onClick={onClose} className="text-[#919EAB] hover:text-[#637381] text-lg leading-none">×</button>
        </div>
        <div className="flex flex-col gap-3 p-6 overflow-y-auto">
          {list.length === 0 ? (
            <p className="text-[13px] text-[#919EAB]">No commands queued for this device yet.</p>
          ) : (
            list.map((c) => (
              <div key={c.id} className="p-4 rounded-lg border border-[#E5E7EB]">
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-medium text-[#1C2536]">
                    {COMMAND_LABEL[c.command] ?? c.command}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${COMMAND_STATUS_BADGE[c.status] ?? ""}`}>
                    {c.status}
                  </span>
                </div>
                <p className="text-[12px] text-[#919EAB] mt-1">
                  Queued {relativeTime(c.created_at)}
                  {c.acked_at ? ` · acked ${relativeTime(c.acked_at)}` : ""}
                </p>
                {c.error && <p className="text-[12px] text-[#EF4444] mt-1">{c.error}</p>}
                {c.command === "flow_meter_calibrate" && (
                  <p className="text-[12px] text-[#637381] mt-1 font-mono">
                    factor {String((c.payload as Record<string, unknown>)?.calibration_factor ?? "—")} · offset {String((c.payload as Record<string, unknown>)?.offset ?? "—")}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main client ──────────────────────────────────────────────────────────────

export function DevicesClient({
  initialDevices,
  firmware,
  initialCommands,
  telemetry,
}: {
  initialDevices: IoTDevice[];
  firmware: FirmwareRelease[];
  initialCommands: DeviceCommand[];
  telemetry: TelemetryItem[];
}) {
  const router = useRouter();
  const [devices, setDevices] = useState(initialDevices);
  const [commands, setCommands] = useState(initialCommands);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<IoTDevice | null>(null);
  const [calibrating, setCalibrating] = useState<IoTDevice | null>(null);
  const [pushing, setPushing] = useState<IoTDevice | null>(null);
  const [showRegister, setShowRegister] = useState(false);
  const [showHistory, setShowHistory] = useState<IoTDevice | null>(null);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [telemetryFeed, setTelemetryFeed] = useState(telemetry);

  useEffect(() => {
    setDevices(initialDevices);
    setCommands(initialCommands);
  }, [initialDevices, initialCommands]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/backend/iot/devices");
      if (res.ok) {
        setDevices(await res.json());
        router.refresh();
      }
    } finally {
      setRefreshing(false);
    }
  };

  const triggerCamera = async (deviceId: string) => {
    try {
      await proxy(`/iot/devices/${encodeURIComponent(deviceId)}/camera/trigger`, "POST", {
        reason: "manual",
      });
      router.refresh();
    } catch {
      // command queue write failures surface via refresh state
    }
  };

  const onlineCount = devices.filter((d) => (d.computed_status ?? d.status) === "online").length;
  const pendingCount = commands.filter((c) => c.status === "pending" || c.status === "delivered").length;

  const telemetryForSelected = useMemo(
    () => (selected ? telemetryFeed.filter((t) => t.device_id === selected.device_id).slice(0, 8) : []),
    [selected, telemetryFeed]
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-end justify-between">
        <PageHeader
          title="IoT Devices"
          subtitle="Dispenser units, cameras, calibration and over the air updates"
        />
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-[12px] text-[#919EAB]">
            <span className={`w-1.5 h-1.5 rounded-full ${refreshing ? "bg-[#F59E0B]" : "bg-[#22C55E]"} animate-pulse`} />
            {onlineCount} of {devices.length} online
          </div>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[13px] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} strokeWidth={1.5} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            onClick={() => setShowRegister(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors"
          >
            <Plus size={16} strokeWidth={2} /> Register device
          </button>
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex gap-3 flex-wrap">
        {[
          { label: "Devices", value: devices.length, style: "bg-[#F4F6F8] text-[#1C2536]" },
          { label: "Online", value: onlineCount, style: "bg-[#F0FDF4] text-[#22C55E]" },
          { label: "Commands in flight", value: pendingCount, style: "bg-[#FFFBEB] text-[#F59E0B]" },
          { label: "Firmware releases", value: firmware.length, style: "bg-[#F4F6F8] text-[#1C2536]" },
        ].map((c) => (
          <div key={c.label} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold ${c.style}`}>
            <span>{c.value}</span>
            <span className="font-medium opacity-70">{c.label}</span>
          </div>
        ))}
      </div>

      {/* Device table */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#E5E7EB]">
                {["Device", "Type", "Nozzle", "Firmware", "IP", "Last ping", "Status", "Actions"].map((h) => (
                  <th
                    key={h}
                    className="px-5 py-3 text-left text-[12px] font-semibold text-[#637381] uppercase tracking-[0.4px] whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {devices.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      variant="generic"
                      title="No devices registered"
                      subtitle="Register the ESP32 controller to bring a pump online"
                    />
                  </td>
                </tr>
              ) : (
                devices.map((d) => {
                  const online = (d.computed_status ?? d.status) === "online";
                  return (
                    <tr
                      key={d.id}
                      onClick={() => setSelected(d)}
                      className={`border-b border-[#E5E7EB] last:border-0 cursor-pointer hover:bg-[#F4F6F8] transition-colors ${
                        selected?.id === d.id ? "bg-[#E6F7F6]" : ""
                      }`}
                    >
                      <td className="px-5 py-3">
                        <p className="text-[14px] font-medium text-[#00B4A6] font-mono">{d.device_id}</p>
                        <p className="text-[12px] text-[#919EAB]">added {shortDate(d.created_at)}</p>
                      </td>
                      <td className="px-5 py-3 text-[14px] text-[#1C2536]">
                        {DEVICE_TYPE_LABEL[d.device_type] ?? d.device_type}
                      </td>
                      <td className="px-5 py-3 text-[14px] text-[#1C2536] font-mono">{d.nozzle_id ?? "—"}</td>
                      <td className="px-5 py-3 text-[14px] text-[#1C2536] font-mono">{d.firmware_version}</td>
                      <td className="px-5 py-3 text-[14px] text-[#637381] font-mono">{d.ip_address ?? "—"}</td>
                      <td className="px-5 py-3 text-[14px] text-[#637381] whitespace-nowrap">
                        {d.last_ping ? relativeTime(d.last_ping) : "never"}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${
                          online ? "bg-[#F0FDF4] text-[#22C55E]" : "bg-[#F4F6F8] text-[#637381]"
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${online ? "bg-[#22C55E]" : "bg-[#919EAB]"}`} />
                          {online ? "Online" : "Offline"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {d.device_type === "camera" ? (
                            <button
                              onClick={() => void triggerCamera(d.device_id)}
                              title="Trigger camera capture"
                              className="p-2 rounded-lg border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
                            >
                              <Camera size={14} strokeWidth={1.5} />
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => setCalibrating(d)}
                                title="Calibrate flow meter"
                                className="p-2 rounded-lg border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
                              >
                                <Gauge size={14} strokeWidth={1.5} />
                              </button>
                              <button
                                onClick={() => setPushing(d)}
                                title="Push firmware"
                                className="p-2 rounded-lg border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
                              >
                                <Cpu size={14} strokeWidth={1.5} />
                              </button>
                              <button
                                onClick={() => void triggerCamera(d.device_id)}
                                title="Trigger camera capture"
                                className="p-2 rounded-lg border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
                              >
                                <Camera size={14} strokeWidth={1.5} />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => setShowHistory(d)}
                            title="Command history"
                            className="p-2 rounded-lg border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
                          >
                            <Radio size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Firmware */}
      <div className="flex flex-col gap-6">
        <FirmwareUploadCard onUploaded={() => router.refresh()} />
        <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <div className="px-5 py-4 border-b border-[#E5E7EB]">
            <p className="text-[14px] font-semibold text-[#1C2536]">Published releases</p>
          </div>
          {firmware.length === 0 ? (
            <EmptyState
              variant="generic"
              title="No firmware published"
              subtitle="Upload a binary above and push it to devices over the air"
            />
          ) : (
            <table className="w-full">
              <tbody>
                {firmware.map((f) => (
                  <tr key={f.id} className="border-b border-[#E5E7EB] last:border-0 hover:bg-[#F4F6F8] transition-colors">
                    <td className="px-5 py-3 text-[14px] font-semibold text-[#1C2536] font-mono">{f.version}</td>
                    <td className="px-5 py-3 text-[13px] text-[#637381]">{f.release_notes ?? "—"}</td>
                    <td className="px-5 py-3 text-[13px] text-[#637381]">{fmtBytes(f.file_size_bytes)}</td>
                    <td className="px-5 py-3 text-[13px] text-[#637381]">{shortDate(f.created_at)}</td>
                    <td className="px-5 py-3">
                      {f.is_mandatory ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#FEF2F2] text-[#EF4444]">
                          Mandatory
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#F4F6F8] text-[#637381]">
                          Optional
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Telemetry preview */}
      <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
          <p className="text-[14px] font-semibold text-[#1C2536]">Recent telemetry</p>
          <button
            onClick={async () => {
              const data = await proxy("/iot/telemetry");
              setTelemetryFeed(((data as { items?: TelemetryItem[] }).items) ?? []);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-[13px] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6] transition-colors"
          >
            <RefreshCw size={13} strokeWidth={1.5} /> Load latest
          </button>
        </div>
        {telemetryFeed.length === 0 ? (
          <EmptyState
            variant="generic"
            title="No telemetry received yet"
            subtitle="Flow readings appear here once devices start reporting"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E5E7EB]">
                  {["Device", "Nozzle", "Flow", "Session total", "Signal", "Received"].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[12px] font-semibold text-[#637381] uppercase tracking-[0.4px]">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {telemetryFeed.slice(0, 10).map((t) => (
                  <tr key={t.id} className="border-b border-[#E5E7EB] last:border-0 hover:bg-[#F4F6F8] transition-colors">
                    <td className="px-5 py-3 text-[13px] font-mono text-[#00B4A6]">{t.device_id}</td>
                    <td className="px-5 py-3 text-[13px] text-[#1C2536] font-mono">{t.nozzle_id ?? "—"}</td>
                    <td className="px-5 py-3 text-[13px] text-[#1C2536] tabular-nums">
                      {t.flow_rate != null ? `${t.flow_rate.toFixed(1)} L/min` : "—"}
                    </td>
                    <td className="px-5 py-3 text-[13px] text-[#1C2536] tabular-nums">
                      {t.total_dispensed != null ? `${t.total_dispensed.toFixed(2)} L` : "—"}
                    </td>
                    <td className="px-5 py-3 text-[13px] text-[#637381] tabular-nums">
                      {t.signal_strength != null ? `${t.signal_strength} dBm` : "—"}
                    </td>
                    <td className="px-5 py-3 text-[13px] text-[#637381]">{relativeTime(t.received_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {showRegister && (
        <RegisterDeviceModal
          onClose={() => setShowRegister(false)}
          onSaved={() => router.refresh()}
        />
      )}
      {calibrating && <CalibrateModal device={calibrating} onClose={() => setCalibrating(null)} />}
      {pushing && <FirmwarePushModal device={pushing} firmware={firmware} onClose={() => setPushing(null)} />}
      {showHistory && (
        <CommandHistoryDrawer device={showHistory} commands={commands} onClose={() => setShowHistory(null)} />
      )}
      {selected && !showHistory && (
        <div
          className="fixed inset-0 z-40 bg-black/25 flex justify-end"
          onClick={() => setSelected(null)}
        >
          <div
            className="relative bg-white h-full w-[380px] flex flex-col"
            style={{ boxShadow: "-4px 0 24px rgba(0,0,0,0.10)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
              <div>
                <p className="text-[14px] font-semibold text-[#1C2536] font-mono">{selected.device_id}</p>
                <p className="text-[12px] text-[#919EAB]">
                  {DEVICE_TYPE_LABEL[selected.device_type] ?? selected.device_type}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="text-[#919EAB] hover:text-[#637381] text-lg leading-none">×</button>
            </div>
            <div className="flex flex-col gap-4 p-6">
              {[
                { label: "Firmware", value: selected.firmware_version },
                { label: "Nozzle", value: selected.nozzle_id ?? "—" },
                { label: "Station", value: selected.station_id ?? "—" },
                { label: "IP address", value: selected.ip_address ?? "—" },
                {
                  label: "Last ping",
                  value: selected.last_ping ? relativeTime(selected.last_ping) : "never",
                },
                {
                  label: "Connectivity",
                  value: (selected.computed_status ?? selected.status) === "online" ? "Online" : "Offline",
                },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-0.5">{label}</p>
                  <p className="text-[14px] text-[#1C2536]">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
