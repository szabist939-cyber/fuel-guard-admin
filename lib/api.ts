import { cache } from "react";
import type {
  AdminAnalytics,
  DeviceCommand,
  BlacklistEntryFull,
  ChartFraudResponse,
  ChartTransactionsResponse,
  Complaint,
  ComplaintStats,
  ComparativeResponse,
  DashboardOverview,
  Employee,
  EntityHistory,
  EmployeePerformance,
  FlagRecord,
  FlaggingRules,
  FlaggingStats,
  FraudAlert,
  FirmwareRelease,
  IoTDevice,
  Nozzle,
  NozzleReportResponse,
  PaginatedResponse,
  TokenResponse,
  TelemetryItem,
  Transaction,
  UserProfile,
} from "./types";

const BASE = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "";

// ── Base fetcher ──────────────────────────────────────────────────────────────

async function apiFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    const detail = Array.isArray(body.detail)
      ? body.detail.map((d: { msg?: string }) => d.msg ?? "Invalid value").join("; ")
      : body.detail;
    const error = new Error(detail ?? `API error ${res.status}`) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  // DELETE endpoints answer 204 with no body.
  if (res.status === 204) return {} as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : {}) as T;
}

// ── Auth (no token required) ──────────────────────────────────────────────────

export async function apiLogin(
  email: string,
  password: string
): Promise<TokenResponse> {
  const res = await fetch(`${BASE}/api/v1/auth/login-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    // 404 means the deployment predates the password endpoint — the caller
    // treats that as "backend not upgraded" rather than a bad credential.
    const err = new Error(body.detail ?? "Login failed") as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  return res.json();
}

// ── Current user profile ──────────────────────────────────────────────────────

export const getUserProfile = cache(
  async (token: string): Promise<UserProfile> =>
    apiFetch<UserProfile>("/users/me", token)
);

// ── Dashboard ─────────────────────────────────────────────────────────────────
// React.cache memoises within a single render pass — identical calls in the
// same request share one network round-trip instead of making duplicate fetches.

export const getDashboardOverview = cache(
  async (token: string): Promise<DashboardOverview> =>
    apiFetch<DashboardOverview>("/admin/overview", token)
);

// ── Transactions ──────────────────────────────────────────────────────────────

export const getTransactions = cache(
  async (
    token: string,
    params: { limit?: number; offset?: number; status?: string } = {}
  ): Promise<PaginatedResponse<Transaction>> => {
    const qs = new URLSearchParams();
    if (params.limit)  qs.set("limit",  String(params.limit));
    if (params.offset) qs.set("offset", String(params.offset));
    if (params.status) qs.set("status", params.status);
    const query = qs.toString() ? `?${qs}` : "";
    return apiFetch<PaginatedResponse<Transaction>>(`/transactions${query}`, token);
  }
);

// ── Employees ─────────────────────────────────────────────────────────────────

export const getEmployees = cache(
  async (
    token: string,
    isActive = true
  ): Promise<PaginatedResponse<Employee>> =>
    apiFetch<PaginatedResponse<Employee>>(
      `/admin/employees?is_active=${isActive}`,
      token
    )
);

// ── Fraud Alerts ──────────────────────────────────────────────────────────────

export const getFraudAlerts = cache(
  async (
    token: string,
    params: { status?: string; severity?: string; limit?: number } = {}
  ): Promise<PaginatedResponse<FraudAlert>> => {
    const qs = new URLSearchParams();
    if (params.status)   qs.set("status",   params.status);
    if (params.severity) qs.set("severity", params.severity);
    if (params.limit)    qs.set("limit",    String(params.limit));
    const query = qs.toString() ? `?${qs}` : "";
    return apiFetch<PaginatedResponse<FraudAlert>>(`/fraud/alerts${query}`, token);
  }
);

// ── Nozzles ───────────────────────────────────────────────────────────────────

export const getNozzles = cache(
  async (token: string): Promise<Nozzle[]> =>
    apiFetch<Nozzle[]>("/nozzles", token)
);

// ── Reports ───────────────────────────────────────────────────────────────────

export const getChartTransactions = cache(
  async (token: string, period = "weekly"): Promise<ChartTransactionsResponse> =>
    apiFetch<ChartTransactionsResponse>(`/reports/charts/transactions?period=${period}`, token)
);

export const getChartFraud = cache(
  async (token: string, period = "monthly"): Promise<ChartFraudResponse> =>
    apiFetch<ChartFraudResponse>(`/reports/charts/fraud?period=${period}`, token)
);

export const getNozzleReport = cache(
  async (token: string, period = "monthly"): Promise<NozzleReportResponse> =>
    apiFetch<NozzleReportResponse>(`/reports/nozzles?period=${period}`, token)
);

// ── Mutations (called from Server Actions — no cache wrapper needed) ───────────

export async function apiAddEmployee(
  token: string,
  payload: { email: string; password: string; full_name: string; phone?: string }
) {
  return apiFetch("/admin/employees", token, {
    method: "POST",
    body: JSON.stringify({ ...payload, role: "employee" }),
  });
}

export async function apiUpdateEmployee(
  token: string,
  uid: string,
  payload: { full_name?: string; phone?: string; is_active?: boolean }
) {
  return apiFetch(`/admin/employees/${uid}`, token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function apiResolveFraudAlert(
  token: string,
  alertId: string,
  notes: string
) {
  return apiFetch(`/fraud/alerts/${alertId}/resolve`, token, {
    method: "POST",
    body: JSON.stringify({ notes }),
  });
}

export async function apiEscalateFraudAlert(token: string, alertId: string) {
  return apiFetch(`/fraud/alerts/${alertId}/escalate`, token, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// ── Flagging & Blacklisting ──────────────────────────────────────────────────

export const getFlaggingStats = cache(
  async (token: string): Promise<FlaggingStats> =>
    apiFetch<FlaggingStats>("/flagging/stats", token)
);

export const getFlags = cache(
  async (
    token: string,
    params: { entity_type?: string; status?: string; limit?: number } = {}
  ): Promise<PaginatedResponse<FlagRecord>> => {
    const qs = new URLSearchParams();
    if (params.entity_type) qs.set("entity_type", params.entity_type);
    if (params.status)     qs.set("status", params.status);
    if (params.limit)      qs.set("limit", String(params.limit));
    const query = qs.toString() ? `?${qs}` : "";
    return apiFetch<PaginatedResponse<FlagRecord>>(`/flagging/flags${query}`, token);
  }
);

export const getBlacklist = cache(
  async (
    token: string,
    params: { entity_type?: string; status?: string } = {}
  ): Promise<BlacklistEntryFull[]> => {
    const qs = new URLSearchParams();
    if (params.entity_type) qs.set("entity_type", params.entity_type);
    if (params.status)      qs.set("status", params.status);
    const query = qs.toString() ? `?${qs}` : "";
    return apiFetch<BlacklistEntryFull[]>(`/flagging/blacklist${query}`, token);
  }
);

export const getFlaggingRules = cache(
  async (token: string): Promise<FlaggingRules> =>
    apiFetch<FlaggingRules>("/flagging/rules", token)
);

export const getEntityHistory = cache(
  async (token: string, entityType: string, entityId: string): Promise<EntityHistory> =>
    apiFetch<EntityHistory>(`/flagging/entities/${entityType}/${entityId}/history`, token)
);

export async function apiDismissFlag(token: string, flagId: string, note: string) {
  return apiFetch(`/flagging/flags/${flagId}/dismiss`, token, {
    method: "PATCH",
    body: JSON.stringify({ note }),
  });
}

export async function apiManualFlag(
  token: string,
  payload: {
    entity_type: string;
    entity_id?: string;
    trigger_type?: string;
    description: string;
    severity?: string;
    transaction_id?: string;
  }
) {
  return apiFetch("/flagging/flags", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiRecordDispute(
  token: string,
  payload: { transaction_id: string; reason: string; is_chargeback?: boolean }
) {
  return apiFetch("/flagging/disputes", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiAddBlacklist(
  token: string,
  payload: { entity_type: string; entity_id: string; level: number; reason: string }
) {
  return apiFetch("/flagging/blacklist", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiUpdateBlacklist(
  token: string,
  entryId: string,
  payload: { level?: number; status?: string; note?: string }
) {
  return apiFetch(`/flagging/blacklist/${entryId}`, token, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function apiSaveRules(token: string, payload: Partial<FlaggingRules>) {
  return apiFetch("/flagging/rules", token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

// ── Authenticated proxy (used by /api/backend route handlers) ─────────────────

export async function apiProxy(
  path: string,
  token: string,
  method = "GET",
  body?: unknown
): Promise<unknown> {
  return apiFetch(
    path,
    token,
    body !== undefined
      ? { method, body: JSON.stringify(body) }
      : { method }
  );
}

// ── Server cache observability ───────────────────────────────────────────────

export interface CacheStats {
  entries: number;
  inflight: number;
  hits: number;
  misses: number;
  hit_rate: number;
}

export const getCacheStats = cache(
  async (token: string): Promise<CacheStats> =>
    apiFetch<CacheStats>("/admin/cache-stats", token)
);

// ── Nozzle monitoring (rich per-nozzle stats for the live monitor) ────────────

export interface NozzleMonitorItem {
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

export const getNozzleMonitoring = cache(
  async (token: string): Promise<{ total: number; items: NozzleMonitorItem[] }> =>
    apiFetch<{ total: number; items: NozzleMonitorItem[] }>(
      "/admin/nozzle-monitoring?limit=500",
      token
    )
);

// ── Complaints ────────────────────────────────────────────────────────────────

export const getComplaints = cache(
  async (
    token: string,
    params: { status?: string; limit?: number } = {}
  ): Promise<Complaint[]> => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.limit)  qs.set("limit", String(params.limit));
    const query = qs.toString() ? `?${qs}` : "";
    return apiFetch<Complaint[]>(`/admin/complaints${query}`, token);
  }
);

export const getComplaintStats = cache(
  async (token: string): Promise<ComplaintStats> =>
    apiFetch<ComplaintStats>("/admin/complaint-stats", token)
);

export async function apiUpdateComplaint(
  token: string,
  complaintId: string,
  payload: { status?: string; resolution_note?: string; outcome?: string }
) {
  const qs = new URLSearchParams();
  if (payload.status)           qs.set("status", payload.status);
  if (payload.resolution_note)  qs.set("resolution_note", payload.resolution_note);
  if (payload.outcome)          qs.set("outcome", payload.outcome);
  return apiFetch(`/admin/complaints/${complaintId}?${qs.toString()}`, token, {
    method: "PATCH",
    body: JSON.stringify({}),
  });
}

// ── Analytics ────────────────────────────────────────────────────────────────

export const getAdminAnalytics = cache(
  async (token: string): Promise<AdminAnalytics> =>
    apiFetch<AdminAnalytics>("/admin/analytics", token)
);

export const getComparative = cache(
  async (token: string, metric: "revenue" | "litres" | "transactions"): Promise<ComparativeResponse> =>
    apiFetch<ComparativeResponse>(`/reports/comparative?metric=${metric}`, token)
);

// ── Employee performance report ───────────────────────────────────────────────

export const getEmployeePerformance = cache(
  async (
    token: string,
    period = "monthly"
  ): Promise<{ period: string; employees: Record<string, EmployeePerformance> }> =>
    apiFetch(`/reports/employees?period=${period}`, token)
);

// ── IoT devices & firmware ───────────────────────────────────────────────────

export const getDevices = cache(
  async (token: string): Promise<IoTDevice[]> =>
    apiFetch<IoTDevice[]>("/iot/devices", token)
);

export const getFirmwareList = cache(
  async (token: string): Promise<FirmwareRelease[]> =>
    apiFetch<FirmwareRelease[]>("/iot/firmware", token)
);

export const getCommandHistory = cache(
  async (token: string, deviceId?: string): Promise<{ total: number; items: DeviceCommand[] }> =>
    apiFetch<{ total: number; items: DeviceCommand[] }>(
      deviceId ? `/iot/commands?device_id=${encodeURIComponent(deviceId)}` : "/iot/commands?limit=100",
      token
    )
);

export const getTelemetryFeed = cache(
  async (token: string, deviceId?: string): Promise<{ total: number; items: TelemetryItem[] }> =>
    apiFetch<{ total: number; items: TelemetryItem[] }>(
      deviceId ? `/iot/telemetry?device_id=${encodeURIComponent(deviceId)}` : "/iot/telemetry",
      token
    )
);

export async function apiRegisterDevice(
  token: string,
  payload: { device_id: string; device_type: string; nozzle_id?: string; station_id?: string; firmware_version: string }
) {
  return apiFetch<{
    id: string;
    device_id: string;
    device_key: string;
    message: string;
  }>("/iot/devices/register", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiTriggerCamera(token: string, deviceId: string, reason = "manual") {
  return apiFetch(`/iot/devices/${deviceId}/camera/trigger`, token, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

export async function apiCalibrateDevice(
  token: string,
  deviceId: string,
  payload: { calibration_factor: number; offset?: number }
) {
  return apiFetch(`/iot/devices/${deviceId}/calibrate`, token, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function apiPushFirmware(
  token: string,
  deviceId: string,
  payload: { firmware_version: string; force: boolean }
) {
  return apiFetch(`/iot/devices/${deviceId}/firmware/update`, token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiUploadFirmware(
  token: string,
  file: File,
  meta: { version: string; release_notes?: string; is_mandatory?: boolean }
) {
  const form = new FormData();
  form.append("file", file);
  const qs = new URLSearchParams({ version: meta.version });
  if (meta.release_notes) qs.set("release_notes", meta.release_notes);
  if (meta.is_mandatory) qs.set("is_mandatory", "true");

  const res = await fetch(`${BASE}/api/v1/iot/firmware/upload?${qs.toString()}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail ?? "Firmware upload failed");
  }
  return res.json();
}
