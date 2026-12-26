"use client";

import { Users, Fuel, CreditCard, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { FlagEntityType } from "@/lib/types";

// ── Shared lookups for the flagging surfaces ─────────────────────────────────

export const LEVEL_STYLES: Record<number, { label: string; style: string }> = {
  1: { label: "Level 1 Yellow", style: "bg-[#FFFBEB] text-[#F59E0B]" },
  2: { label: "Level 2 Orange", style: "bg-[#FFF7ED] text-[#F97316]" },
  3: { label: "Level 3 Red",    style: "bg-[#FEF2F2] text-[#EF4444]" },
};

export const BLACKLIST_STATUS_STYLES: Record<string, string> = {
  active:       "bg-[#FEF2F2] text-[#EF4444]",
  under_review: "bg-[#FFFBEB] text-[#F59E0B]",
  removed:      "bg-[#F4F6F8] text-[#637381]",
};

export const FLAG_STATUS_STYLES: Record<string, string> = {
  active:    "bg-[#FEF2F2] text-[#EF4444]",
  dismissed: "bg-[#F4F6F8] text-[#637381]",
};

export const RESTRICTION_LABELS: Record<string, string> = {
  supervisor_approval_required:      "Supervisor approval for every transaction",
  additional_monitoring:             "Additional monitoring on each fueling",
  daily_performance_review:          "Daily performance review",
  supervised_hours_only:             "Works during supervised hours only",
  manual_transaction_verification:   "All transactions manually verified",
  restricted_nozzle_access:          "Restricted access to certain pumps",
  suspended_pending_investigation:   "Suspended from work pending investigation",
  management_investigation:          "Investigation by station management",
  warning_badge:                     "High fraud risk badge shown in the app",
  reduced_visibility:                "Reduced visibility in the station finder",
  excluded_from_recommendations:     "Excluded from system recommendations",
  customer_visit_warning:            "Customers warned before visiting",
  manual_dispute_review:             "Every dispute reviewed manually",
  evidence_required_for_complaints:  "Evidence required with complaints",
  verification_deposit_required:     "Verification deposit may be requested",
  manual_review_transactions:        "Transactions reviewed manually",
  chargeback_watchlist:              "Placed on the chargeback watchlist",
  flag_new_transactions:             "New transactions flagged automatically",
};

export const TRIGGER_LABELS: Record<string, string> = {
  flow_discrepancy:           "Flow discrepancy",
  tamper_detected:            "Tamper detected",
  under_dispensing_pattern:   "Under dispensing pattern",
  invalid_claim:              "Invalid claim",
  disputed_valid_transaction: "Disputed a valid transaction",
  chargeback_pattern:         "Chargeback pattern",
  price_mismatch:             "Price mismatch",
  manual_review:              "Manual review",
};

export const ENTITY_META: Record<
  FlagEntityType,
  { label: string; plural: string; icon: LucideIcon }
> = {
  employee:       { label: "Attendant",       plural: "Attendants",       icon: Users },
  station:        { label: "Station",         plural: "Stations",         icon: Fuel },
  customer:       { label: "Customer",        plural: "Customers",        icon: User },
  payment_method: { label: "Payment Method",  plural: "Payment Methods",  icon: CreditCard },
};

export const SEVERITY_BADGE: Record<string, string> = {
  low:      "bg-[#F4F6F8] text-[#637381]",
  medium:   "bg-[#FFFBEB] text-[#F59E0B]",
  high:     "bg-[#FFFBEB] text-[#F59E0B]",
  critical: "bg-[#FEF2F2] text-[#EF4444]",
};

export const SOURCE_BADGE: Record<string, string> = {
  automatic: "bg-[#EFF6FF] text-[#3B82F6]",
  manual:    "bg-[#F4F6F8] text-[#637381]",
  dispute:   "bg-[#FFFBEB] text-[#F59E0B]",
};

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)   return "Just now";
  if (mins < 60)  return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30)  return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export function displayName(type: string, id: string, name: string | null): string {
  if (name) return name;
  if (type === "payment_method") return id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return id.slice(0, 12).toUpperCase();
}
