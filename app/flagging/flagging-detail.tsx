"use client";

import { useState, useTransition } from "react";
import { Check, X, AlertTriangle } from "lucide-react";
import { dismissFlagAction, updateBlacklistAction } from "@/app/actions/flagging";
import type {
  BlacklistEntryFull,
  FlagRecord,
  FlagEntityType,
} from "@/lib/types";
import {
  ENTITY_META,
  FLAG_STATUS_STYLES,
  LEVEL_STYLES,
  RESTRICTION_LABELS,
  SEVERITY_BADGE,
  TRIGGER_LABELS,
  displayName,
  relativeTime,
  shortDate,
} from "./flagging-shared";

// ── Right slide-in panel for a selected entity ───────────────────────────────

export function FlaggingDetailPanel({
  entityType,
  entityId,
  entry,
  flags,
  onClose,
  onDataChanged,
}: {
  entityType: FlagEntityType;
  entityId: string;
  entry: BlacklistEntryFull | null;
  flags: FlagRecord[];
  onClose: () => void;
  onDataChanged: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [levelDraft, setLevelDraft] = useState<number>(entry?.level ?? 1);
  const [dismissTarget, setDismissTarget] = useState<string | null>(null);
  const [dismissNote, setDismissNote] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = ENTITY_META[entityType];
  const Icon = meta.icon;
  const activeFlags = flags.filter((f) => f.status === "active");
  const dismissedFlags = flags.filter((f) => f.status === "dismissed");
  const levelInfo = entry ? LEVEL_STYLES[entry.level] : null;

  const run = (fn: () => Promise<unknown>, after?: () => void) =>
    startTransition(async () => {
      const res = await fn() as { error?: string };
      if (res?.error) {
        setError(res.error);
        return;
      }
      setError(null);
      after?.();
      onDataChanged();
    });

  const handleLevelChange = () => {
    if (!entry || levelDraft === entry.level) return;
    run(
      () => updateBlacklistAction(entry.id, { level: levelDraft, note: "Level adjusted from the flagging console" }),
      () => setLevelDraft(levelDraft)
    );
  };

  const setStatus = (status: string, note?: string) => {
    if (!entry) return;
    run(() => updateBlacklistAction(entry.id, { status, note }));
  };

  const handleDismiss = () => {
    if (!dismissTarget) return;
    run(
      () => dismissFlagAction(dismissTarget, dismissNote),
      () => {
        setDismissTarget(null);
        setDismissNote("");
      }
    );
  };

  return (
    <div className="w-[360px] shrink-0 border-l border-[#E5E7EB] bg-white flex flex-col">
      {/* Header */}
      <div className="flex items-start justify-between px-6 py-4 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#F4F6F8] flex items-center justify-center shrink-0">
            <Icon size={20} strokeWidth={1.5} color="#1A2744" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#1C2536] truncate">
              {displayName(entityType, entityId, entry?.entity_name ?? flags[0]?.entity_name ?? null)}
            </p>
            <p className="text-[12px] text-[#919EAB]">{meta.label}</p>
          </div>
        </div>
        <button onClick={onClose} className="text-[#919EAB] hover:text-[#637381] text-lg leading-none ml-2">×</button>
      </div>

      <div className="flex flex-col gap-5 p-6 flex-1 overflow-y-auto">
        {error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] text-[#EF4444] text-[13px]">
            <AlertTriangle size={14} strokeWidth={1.5} /> {error}
          </div>
        )}

        {/* Level / standing */}
        {entry && entry.status !== "removed" ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${levelInfo?.style}`}>
                {levelInfo?.label}
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${
                entry.status === "active" ? "bg-[#FEF2F2] text-[#EF4444]" : "bg-[#FFFBEB] text-[#F59E0B]"
              }`}>
                {entry.status.replace("_", " ")}
              </span>
            </div>
            <div className="flex gap-2 text-[13px] text-[#637381]">
              <span><span className="font-semibold text-[#1C2536]">{entry.flags_count}</span> flags</span>
              <span>·</span>
              <span>window {entry.window_days} days</span>
              <span>·</span>
              <span>since {shortDate(entry.created_at)}</span>
            </div>
            {entry.reason && (
              <p className="text-[13px] text-[#637381] leading-relaxed">{entry.reason}</p>
            )}
          </div>
        ) : (
          <div className="px-3 py-2.5 rounded-lg bg-[#F0FDF4] text-[#22C55E] text-[13px] font-medium">
            {entry ? "Removed from the blacklist. Flags stay on record." : "Not on the blacklist. Watch only."}
          </div>
        )}

        {/* Restrictions */}
        {entry && entry.status !== "removed" && entry.restrictions && (
          <div>
            <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-2">
              Active restrictions
            </p>
            <div className="flex flex-col gap-1.5">
              {Object.entries(entry.restrictions)
                .filter(([, on]) => on)
                .map(([key]) => (
                  <div key={key} className="flex items-start gap-2">
                    <span className="mt-0.5 w-4 h-4 rounded-full bg-[#FEF2F2] flex items-center justify-center shrink-0">
                      <Check size={10} strokeWidth={2.5} color="#EF4444" />
                    </span>
                    <span className="text-[13px] text-[#1C2536]">
                      {RESTRICTION_LABELS[key] ?? key.replace(/_/g, " ")}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Level controls */}
        {entry && entry.status !== "removed" && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5">
                Change level
              </p>
              <select
                value={levelDraft}
                onChange={(e) => setLevelDraft(Number(e.target.value))}
                className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6] transition-shadow"
              >
                <option value={1}>Level 1 Yellow</option>
                <option value={2}>Level 2 Orange</option>
                <option value={3}>Level 3 Red</option>
              </select>
            </div>
            <button
              onClick={handleLevelChange}
              disabled={isPending || levelDraft === entry.level}
              className="px-3 py-2 rounded-lg bg-[#E6F7F6] text-[#00B4A6] text-[13px] font-semibold hover:bg-[#D2F0EE] transition-colors disabled:opacity-50"
            >
              {isPending ? "Saving…" : "Apply"}
            </button>
          </div>
        )}

        {/* Flag timeline */}
        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-2">
            Flag history ({activeFlags.length} active{dismissedFlags.length ? `, ${dismissedFlags.length} dismissed` : ""})
          </p>
          {flags.length === 0 ? (
            <p className="text-[13px] text-[#919EAB]">No flags recorded for this entity.</p>
          ) : (
            <div className="flex flex-col">
              {flags.map((flag, index) => (
                <div key={flag.id} className="flex gap-3 relative">
                  <div className="flex flex-col items-center">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                      flag.status === "active" ? "bg-[#EF4444]" : "bg-[#D1D5DB]"
                    }`} />
                    {index < flags.length - 1 && (
                      <span className="w-px flex-1 bg-[#E5E7EB] my-1" />
                    )}
                  </div>
                  <div className="pb-4 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${SEVERITY_BADGE[flag.severity]}`}>
                        {TRIGGER_LABELS[flag.trigger_type] ?? flag.trigger_type.replace(/_/g, " ")}
                      </span>
                      <span className="text-[11px] text-[#919EAB]">{relativeTime(flag.created_at)}</span>
                    </div>
                    <p className="text-[13px] text-[#637381] leading-relaxed mt-1">{flag.description}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      {flag.discrepancy_percent != null && (
                        <span className="text-[11px] font-medium text-[#EF4444]">
                          {flag.discrepancy_percent} percent over report
                        </span>
                      )}
                      {flag.status === "active" && (
                        <button
                          onClick={() => setDismissTarget(flag.id)}
                          className="text-[11px] font-medium text-[#00B4A6] hover:underline"
                        >
                          Dismiss
                        </button>
                      )}
                      {flag.status === "dismissed" && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${FLAG_STATUS_STYLES.dismissed}`}>
                          Dismissed
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      {entry && entry.status !== "removed" && (
        <div className="flex gap-3 p-6 border-t border-[#E5E7EB]">
          <button
            onClick={() => setStatus("under_review", "Placed under review from the flagging console")}
            disabled={isPending || entry.status === "under_review"}
            className="flex-1 py-2.5 rounded-lg bg-[#FFFBEB] text-[#F59E0B] text-[13px] font-semibold hover:bg-[#FEF3C7] transition-colors disabled:opacity-50"
          >
            Under Review
          </button>
          <button
            onClick={() => setConfirmRemove(true)}
            disabled={isPending}
            className="flex-1 py-2.5 rounded-lg bg-[#FEF2F2] text-[#EF4444] text-[13px] font-semibold hover:bg-[#FEE2E2] transition-colors disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      )}

      {/* Dismiss note modal */}
      {dismissTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div
            className="bg-white rounded-2xl w-[400px] p-6"
            style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
          >
            <p className="text-[16px] font-semibold text-[#1C2536]">Dismiss this flag?</p>
            <p className="text-[13px] text-[#637381] mt-1">
              Dismissed flags stop counting toward escalation. Give a short reason for the record.
            </p>
            <textarea
              value={dismissNote}
              onChange={(e) => setDismissNote(e.target.value)}
              rows={3}
              placeholder="Reason for dismissing"
              className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 mt-4 text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6] resize-none placeholder:text-[#919EAB]"
            />
            {error && <p className="text-[12px] text-[#EF4444] mt-2">{error}</p>}
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => { setDismissTarget(null); setDismissNote(""); }}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDismiss}
                disabled={isPending || dismissNote.trim().length < 4}
                className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Dismiss Flag"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove confirmation */}
      {confirmRemove && entry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div
            className="bg-white rounded-2xl w-[420px] p-6"
            style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#FEF2F2] flex items-center justify-center shrink-0">
                <X size={18} strokeWidth={2} color="#EF4444" />
              </div>
              <p className="text-[16px] font-semibold text-[#1C2536]">Remove from blacklist?</p>
            </div>
            <p className="text-[13px] text-[#637381] mt-3 leading-relaxed">
              {displayName(entityType, entityId, entry.entity_name)} will regain full access and every
              restriction lifts immediately. Existing flags stay on record, so a new flag can place this
              entity back on the blacklist.
            </p>
            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setConfirmRemove(false)}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => run(
                  () => updateBlacklistAction(entry.id, { status: "removed", note: "Removed from the flagging console" }),
                  () => setConfirmRemove(false)
                )}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-lg bg-[#EF4444] text-white text-[13px] font-semibold hover:bg-[#DC2626] transition-colors disabled:opacity-50"
              >
                {isPending ? "Removing…" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
