"use client";

import { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Activity, Ban, ShieldAlert, TrendingUp, Plus } from "lucide-react";
import { KPICard } from "../components/kpi-card";
import { PageHeader } from "../components/page-header";
import { EmptyState } from "../components/empty-state";
import type {
  BlacklistEntryFull,
  FlagEntityType,
  FlagRecord,
  FlaggingRules,
  FlaggingStats,
} from "@/lib/types";
import {
  BLACKLIST_STATUS_STYLES,
  ENTITY_META,
  FLAG_STATUS_STYLES,
  LEVEL_STYLES,
  SEVERITY_BADGE,
  SOURCE_BADGE,
  TRIGGER_LABELS,
  displayName,
  relativeTime,
  shortDate,
} from "./flagging-shared";
import { FlaggingDetailPanel } from "./flagging-detail";
import { ManualFlagModal } from "./manual-flag-modal";
import { RulesCard } from "./rules-card";

const TYPE_FILTERS: Array<{ key: FlagEntityType | "all"; label: string }> = [
  { key: "all",             label: "All" },
  { key: "employee",        label: "Attendants" },
  { key: "station",         label: "Stations" },
  { key: "customer",        label: "Customers" },
  { key: "payment_method",  label: "Payment Methods" },
];

// ── Main flagging console ────────────────────────────────────────────────────

export function FlaggingClient({
  initialFlags,
  initialBlacklist,
  stats,
  initialRules,
}: {
  initialFlags: FlagRecord[];
  initialBlacklist: BlacklistEntryFull[];
  stats: FlaggingStats | null;
  initialRules: FlaggingRules | null;
}) {
  const router = useRouter();
  const [flags, setFlags] = useState(initialFlags);
  const [blacklist, setBlacklist] = useState(initialBlacklist);
  const [typeFilter, setTypeFilter] = useState<FlagEntityType | "all">("all");
  const [levelFilter, setLevelFilter] = useState<number | "all">("all");
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [selected, setSelected] = useState<{ type: FlagEntityType; id: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Server actions call revalidatePath, router.refresh() re-renders this
  // server component and hands the fresh data back through props.
  useEffect(() => {
    setFlags(initialFlags);
    setBlacklist(initialBlacklist);
  }, [initialFlags, initialBlacklist]);

  const refresh = () => router.refresh();

  const filteredBlacklist = useMemo(
    () =>
      blacklist.filter(
        (b) =>
          (typeFilter === "all" || b.entity_type === typeFilter) &&
          (levelFilter === "all" || b.level === levelFilter) &&
          (statusFilter === "all" || b.status === statusFilter)
      ),
    [blacklist, typeFilter, levelFilter, statusFilter]
  );

  const filteredFlags = useMemo(
    () =>
      flags.filter((f) => typeFilter === "all" || f.entity_type === typeFilter),
    [flags, typeFilter]
  );

  const selectedEntry = selected
    ? blacklist.find((b) => b.entity_type === selected.type && b.entity_id === selected.id) ?? null
    : null;
  const selectedFlags = selected
    ? flags.filter((f) => f.entity_type === selected.type && f.entity_id === selected.id)
    : [];

  const blacklistCount = stats
    ? Object.values(stats.active_blacklist).reduce((a, b) => a + b, 0)
    : initialBlacklist.filter((b) => b.status === "active").length;
  const level3 = stats?.by_level?.level_3
    ?? initialBlacklist.filter((b) => b.status === "active" && b.level === 3).length;

  return (
    <div className="flex gap-0 h-full -mx-8 -my-8">
      <div className="flex-1 flex flex-col gap-8 px-8 py-8 min-w-0">
        <div className="flex items-start justify-between">
          <PageHeader
            title="Flagging & Blacklisting"
            subtitle="Repeat fraud offenders escalate automatically, honest entities stay clean"
          />
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors shrink-0"
          >
            <Plus size={16} strokeWidth={2} /> Record Flag
          </button>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-4 gap-6">
          <KPICard
            icon={Activity}
            value={String(stats?.total_active_flags ?? flags.filter((f) => f.status === "active").length)}
            label="Active Flags"
            sublabel={`${stats?.flags_last_30d ?? "—"} recorded in the last 30 days`}
          />
          <KPICard
            icon={Ban}
            value={String(blacklistCount)}
            label="On Blacklist"
            sublabel="Attendants, stations, customers and payment methods"
          />
          <KPICard
            icon={ShieldAlert}
            value={String(level3)}
            label="Level 3 Critical"
            sublabel="Suspended pending investigation"
            alert={Number(level3) > 0}
          />
          <KPICard
            icon={TrendingUp}
            value={String(stats?.escalations_last_30d ?? "—")}
            label="Escalations 30d"
            sublabel="New blacklist entries and level upgrades"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 flex-wrap">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTypeFilter(t.key)}
              className={`px-4 py-2 rounded-lg text-[13px] font-semibold transition-colors ${
                typeFilter === t.key
                  ? "bg-[#E6F7F6] text-[#00B4A6]"
                  : "bg-white text-[#637381] border border-[#E5E7EB] hover:border-[#00B4A6] hover:text-[#00B4A6]"
              }`}
            >
              {t.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-3">
            <select
              value={String(levelFilter)}
              onChange={(e) => setLevelFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
              className="border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6]"
            >
              <option value="all">All levels</option>
              <option value="1">Level 1 Yellow</option>
              <option value="2">Level 2 Orange</option>
              <option value="3">Level 3 Red</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6]"
            >
              <option value="active">Active</option>
              <option value="under_review">Under review</option>
              <option value="removed">Removed</option>
              <option value="all">All statuses</option>
            </select>
          </div>
        </div>

        {/* Blacklist table */}
        <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E5E7EB]">
                  {["Entity", "Type", "Level", "Flags", "Reason", "Since", "Status"].map((h) => (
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
                {filteredBlacklist.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        variant="generic"
                        title="No blacklist entries here"
                        subtitle="Entities appear once their flags cross the escalation threshold"
                      />
                    </td>
                  </tr>
                ) : (
                  filteredBlacklist.map((entry) => {
                    const Icon = ENTITY_META[entry.entity_type].icon;
                    const isSelected =
                      selected?.type === entry.entity_type && selected?.id === entry.entity_id;
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => setSelected({ type: entry.entity_type, id: entry.entity_id })}
                        className={`border-b border-[#E5E7EB] last:border-0 cursor-pointer hover:bg-[#F4F6F8] transition-colors ${
                          isSelected ? "bg-[#E6F7F6]" : ""
                        } ${entry.level === 3 && entry.status === "active" ? "border-l-2 border-l-[#EF4444]" : ""}`}
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-[#F4F6F8] flex items-center justify-center shrink-0">
                              <Icon size={16} strokeWidth={1.5} color="#1A2744" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[14px] font-medium text-[#1C2536] truncate max-w-[220px]">
                                {displayName(entry.entity_type, entry.entity_id, entry.entity_name)}
                              </p>
                              <p className="text-[12px] text-[#919EAB] font-mono truncate max-w-[220px]">
                                {entry.entity_id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-[14px] text-[#1C2536]">
                          {ENTITY_META[entry.entity_type].label}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${LEVEL_STYLES[entry.level].style}`}>
                            {LEVEL_STYLES[entry.level].label}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-[14px] font-medium text-[#1C2536]">
                          {entry.flags_count}
                          <span className="text-[12px] text-[#919EAB] font-normal"> / {entry.window_days}d</span>
                        </td>
                        <td className="px-5 py-3 text-[13px] text-[#637381] max-w-[280px]">
                          <span className="line-clamp-2">{entry.reason ?? "—"}</span>
                        </td>
                        <td className="px-5 py-3 text-[14px] text-[#637381] font-mono whitespace-nowrap">
                          {shortDate(entry.created_at)}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${BLACKLIST_STATUS_STYLES[entry.status]}`}>
                            {entry.status.replace("_", " ")}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent flags table */}
        <div>
          <p className="text-[18px] font-semibold text-[#1C2536] tracking-[-0.2px] mb-4">Recent Flags</p>
          <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full">
                <thead className="sticky top-0 bg-white z-10 border-b border-[#E5E7EB]">
                  <tr>
                    {["Flag", "Entity", "Trigger", "Source", "Discrepancy", "Severity", "Recorded", "Status"].map((h) => (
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
                  {filteredFlags.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <EmptyState
                          variant="generic"
                          title="No flags recorded"
                          subtitle="Flags appear here the moment the engine detects a pattern"
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredFlags.map((flag) => {
                      const Icon = ENTITY_META[flag.entity_type].icon;
                      return (
                        <tr
                          key={flag.id}
                          onClick={() => setSelected({ type: flag.entity_type, id: flag.entity_id })}
                          className={`border-b border-[#E5E7EB] last:border-0 cursor-pointer hover:bg-[#F4F6F8] transition-colors ${
                            selected?.id === flag.entity_id ? "bg-[#E6F7F6]" : ""
                          }`}
                        >
                          <td className="px-5 py-3 text-[14px] font-medium text-[#00B4A6] font-mono">
                            {flag.id.slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-2">
                              <Icon size={14} strokeWidth={1.5} color="#637381" />
                              <span className="text-[14px] font-medium text-[#1C2536]">
                                {displayName(flag.entity_type, flag.entity_id, flag.entity_name)}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-[14px] text-[#1C2536]">
                            {TRIGGER_LABELS[flag.trigger_type] ?? flag.trigger_type.replace(/_/g, " ")}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${SOURCE_BADGE[flag.source]}`}>
                              {flag.source}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-[14px] font-mono text-[#EF4444]">
                            {flag.discrepancy_percent != null ? `+${flag.discrepancy_percent}%` : "—"}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${SEVERITY_BADGE[flag.severity]}`}>
                              {flag.severity}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-[14px] text-[#637381] whitespace-nowrap">
                            {relativeTime(flag.created_at)}
                          </td>
                          <td className="px-5 py-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${FLAG_STATUS_STYLES[flag.status]}`}>
                              {flag.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Rules editor */}
        {initialRules && <RulesCard rules={initialRules} />}
      </div>

      {/* Detail panel */}
      {selected && (
        <FlaggingDetailPanel
          entityType={selected.type}
          entityId={selected.id}
          entry={selectedEntry}
          flags={selectedFlags}
          onClose={() => setSelected(null)}
          onDataChanged={refresh}
        />
      )}

      {modalOpen && (
        <ManualFlagModal onClose={() => setModalOpen(false)} onSaved={refresh} />
      )}
    </div>
  );
}
