// ── Auth ──────────────────────────────────────────────────────────────────────

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  uid: string;
  role: string;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  uid: string;
  role: string;
  email: string;
  fullName: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export interface DashboardOverview {
  active_sessions: number;
  revenue_today_pkr: number;
  transactions_today: number;
  open_fraud_alerts: number;
  avg_litres_per_transaction: number;
  generated_at: string;
}

// ── Transactions ──────────────────────────────────────────────────────────────

export interface Transaction {
  id: string;
  session_id: string;
  nozzle_id: string;
  user_id: string | null;
  fuel_type: string;
  litres_dispensed: number;
  price_per_litre: number;
  total_amount: number;
  payment_method: string;
  status: string;
  employee_id: string | null;
  station_id: string | null;
  created_at: string;
}

export interface PaginatedResponse<T> {
  total: number;
  items: T[];
}

// ── Employees ─────────────────────────────────────────────────────────────────

export interface Employee {
  uid: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: string;
  avatar_url: string | null;
  is_active: boolean;
  created_at: string;
  blacklist?: BlacklistSummary | null;
}

// ── Fraud ─────────────────────────────────────────────────────────────────────

export type FraudSeverity = "low" | "medium" | "high" | "critical";
export type FraudStatus   = "open" | "investigating" | "reviewed" | "resolved" | "false_positive" | "escalated";

export interface FraudAlert {
  id: string;
  alert_type: string;
  severity: FraudSeverity;
  status: FraudStatus;
  nozzle_id: string | null;
  transaction_id: string | null;
  description: string;
  evidence: Record<string, unknown>;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}

// ── Nozzles ───────────────────────────────────────────────────────────────────

export type NozzleStatus = "idle" | "active" | "tampered" | "offline";

export interface Nozzle {
  id: string;
  nozzle_id: string;
  station_id: string;
  status: NozzleStatus;
  ble_uuid: string;
  ble_device_name: string;
  hardware_serial: string;
  fuel_type: string;
  tamper_detected: boolean;
  created_at: string;
}

// ── Reports ───────────────────────────────────────────────────────────────────

export interface ChartDayData {
  count: number;
  revenue: number;
  litres: number;
}

export interface ChartTransactionsResponse {
  period: string;
  data: Record<string, ChartDayData>;
}

export interface ChartFraudResponse {
  period: string;
  by_type: Record<string, number>;
  by_severity: Record<string, number>;
}

export interface NozzlePerf {
  transaction_count: number;
  total_revenue: number;
  total_litres: number;
}

export interface NozzleReportResponse {
  period: string;
  nozzles: Record<string, NozzlePerf>;
}

// ── Flagging & Blacklisting ──────────────────────────────────────────────────

export type FlagEntityType = "employee" | "station" | "customer" | "payment_method";
export type FlagSource     = "automatic" | "manual" | "dispute";
export type FlagStatus     = "active" | "dismissed";
export type BlacklistStatusType = "active" | "under_review" | "removed";

export interface FlagRecord {
  id: string;
  entity_type: FlagEntityType;
  entity_id: string;
  entity_name: string | null;
  source: FlagSource;
  trigger_type: string;
  severity: FraudSeverity;
  description: string;
  status: FlagStatus;
  transaction_id: string | null;
  nozzle_id: string | null;
  station_id: string | null;
  discrepancy_percent: number | null;
  created_by: string | null;
  created_at: string;
  dismissed_by: string | null;
  dismissed_at: string | null;
  dismissal_note: string | null;
}

export interface BlacklistEntryFull {
  id: string;
  entity_type: FlagEntityType;
  entity_id: string;
  entity_name: string | null;
  level: number;
  status: BlacklistStatusType;
  reason: string | null;
  restrictions: Record<string, boolean> | null;
  flags_count: number;
  window_days: number;
  auto_escalated: boolean;
  flagged_by: string | null;
  created_at: string;
  updated_at: string;
  removed_by: string | null;
  removed_at: string | null;
  removal_note: string | null;
}

export interface FlaggingRules {
  discrepancy_threshold_percent: number;
  discrepancy_tolerance_litres?: number;
  flag_window_days: number;
  employee_flags_to_blacklist: number;
  station_flags_to_blacklist: number;
  customer_flags_to_blacklist: number;
  payment_flags_to_flag: number;
  level_2_flags: number;
  level_3_flags: number;
  auto_blacklist_enabled: boolean;
  reduced_visibility_enabled: boolean;
}

export interface FlaggingStats {
  total_active_flags: number;
  flags_last_30d: number;
  dismissals_total: number;
  escalations_last_30d: number;
  active_blacklist: Record<string, number>;
  by_level: Record<string, number>;
  by_trigger: Record<string, number>;
  by_entity_type: Record<string, number>;
}

export interface EntityHistory {
  entity_type: FlagEntityType;
  entity_id: string;
  entity_name: string | null;
  flags: FlagRecord[];
  flags_in_window: number;
  blacklist: BlacklistEntryFull | null;
}

// ── API Error ─────────────────────────────────────────────────────────────────

export interface ApiError {
  detail: string;
}

// ── Complaints ────────────────────────────────────────────────────────────────

export type ComplaintStatus = "open" | "in_progress" | "resolved" | "closed";
export type ComplaintOutcome = "valid" | "invalid" | null;

export interface Complaint {
  id: string;
  user_id: string;
  user_name: string | null;
  user_email: string | null;
  subject: string;
  description: string;
  status: ComplaintStatus;
  outcome: ComplaintOutcome;
  resolution_note: string | null;
  requires_evidence: boolean;
  category?: string | null;
  category_label?: string | null;
  transaction_id?: string | null;
  station_id?: string | null;
  nozzle_id?: string | null;
  evidence_url?: string | null;
  source?: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ComplaintStats {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
}

// ── Analytics ────────────────────────────────────────────────────────────────

export interface AdminAnalytics {
  period: string;
  total_transactions: number;
  total_revenue_pkr: number;
  total_litres_dispensed: number;
  revenue_by_fuel_type: Record<string, number>;
  transactions_by_payment: Record<string, number>;
  open_fraud_alerts: number;
  active_nozzles_now: number;
}

export interface ComparativePeriod {
  total: number;
  count: number;
}

export interface ComparativeResponse {
  metric: string;
  current: ComparativePeriod;
  previous: ComparativePeriod;
  change_percent: number;
}

// ── Employee performance (from /reports/employees) ────────────────────────────

export interface EmployeePerformance {
  transaction_count: number;
  total_revenue: number;
  total_litres: number;
  full_name?: string;
  email?: string;
  phone?: string;
}

// Employee blacklist enrichment (attached by /admin/employees)
export interface BlacklistSummary {
  level: number;
  status: string;
  flags_count: number;
}

// ── IoT devices & firmware ───────────────────────────────────────────────────

export interface IoTDevice {
  id: string;
  device_id: string;
  device_type: string;
  nozzle_id: string | null;
  station_id: string | null;
  firmware_version: string;
  ip_address: string | null;
  status: string;
  computed_status?: string;
  last_ping: string | null;
  created_at: string;
}

export interface DeviceCommand {
  id: string;
  device_id: string;
  command: string;
  payload: Record<string, unknown>;
  status: string;
  error?: string | null;
  progress?: number | null;
  created_at: string;
  delivered_at?: string | null;
  acked_at?: string | null;
}

export interface FirmwareRelease {
  id: string;
  version: string;
  release_notes: string | null;
  is_mandatory: boolean;
  file_size_bytes: number;
  download_url: string;
  created_at: string;
}

export interface TelemetryItem {
  id: string;
  device_id: string;
  nozzle_id?: string | null;
  flow_rate?: number | null;
  total_dispensed?: number | null;
  tamper_detected?: boolean;
  temperature?: number | null;
  signal_strength?: number | null;
  received_at: string;
}
