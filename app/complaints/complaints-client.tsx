"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, FileWarning, X } from "lucide-react";
import { PageHeader } from "../components/page-header";
import { EmptyState } from "../components/empty-state";
import { updateComplaintAction } from "@/app/actions/complaints";
import type { Complaint, ComplaintStats, ComplaintStatus } from "@/lib/types";
import { relativeTime } from "../flagging/flagging-shared";

const STATUS_BADGE: Record<ComplaintStatus, string> = {
  open:        "bg-[#FEF2F2] text-[#EF4444]",
  in_progress: "bg-[#FFFBEB] text-[#F59E0B]",
  resolved:    "bg-[#F0FDF4] text-[#22C55E]",
  closed:      "bg-[#F4F6F8] text-[#637381]",
};

const STATUS_LABEL: Record<ComplaintStatus, string> = {
  open:        "Open",
  in_progress: "In progress",
  resolved:    "Resolved",
  closed:      "Closed",
};

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

// ── Detail slide-in ──────────────────────────────────────────────────────────

function ComplaintDetail({
  complaint,
  onClose,
  onUpdated,
}: {
  complaint: Complaint;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [note, setNote] = useState(complaint.resolution_note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [flagInfo, setFlagInfo] = useState<string | null>(null);

  const run = (payload: { status?: string; resolution_note?: string; outcome?: string }) =>
    startTransition(async () => {
      const res = await updateComplaintAction(complaint.id, payload);
      if ("error" in res && res.error) {
        setError(res.error);
        return;
      }
      setError(null);
      if (res.flagging?.escalated) {
        setFlagInfo(
          `Customer flagged. Blacklist level moved to ${res.flagging.level}.`
        );
      } else if (res.flagging) {
        setFlagInfo("Customer flag recorded against this claim.");
      }
      onUpdated();
    });

  return (
    <div className="w-[360px] shrink-0 border-l border-[#E5E7EB] bg-white flex flex-col">
      <div className="flex items-start justify-between px-6 py-4 border-b border-[#E5E7EB]">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-[#1C2536] truncate">{complaint.subject}</p>
          <p className="text-[12px] text-[#919EAB]">
            {complaint.user_name ?? complaint.user_id} · {shortDate(complaint.created_at)}
          </p>
        </div>
        <button onClick={onClose} className="text-[#919EAB] hover:text-[#637381] text-lg leading-none ml-2">×</button>
      </div>

      <div className="flex flex-col gap-5 p-6 flex-1 overflow-y-auto">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${STATUS_BADGE[complaint.status]}`}>
            {STATUS_LABEL[complaint.status]}
          </span>
          {complaint.requires_evidence && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#FFFBEB] text-[#F59E0B]">
              <FileWarning size={12} strokeWidth={1.5} /> Evidence required
            </span>
          )}
          {complaint.outcome && (
            <span className={`px-2.5 py-0.5 rounded-full text-[12px] font-semibold capitalize ${
              complaint.outcome === "valid" ? "bg-[#F0FDF4] text-[#22C55E]" : "bg-[#FEF2F2] text-[#EF4444]"
            }`}>
              Claim {complaint.outcome}
            </span>
          )}
        </div>

        {error && <p className="text-[13px] text-[#EF4444]">{error}</p>}
        {flagInfo && (
          <div className="px-3 py-2.5 rounded-lg bg-[#FFFBEB] text-[#F59E0B] text-[13px] font-medium">
            {flagInfo}
          </div>
        )}

        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-0.5">Customer</p>
          <p className="text-[14px] text-[#1C2536]">{complaint.user_name ?? "Unknown customer"}</p>
          {complaint.user_email && (
            <p className="text-[13px] text-[#637381]">{complaint.user_email}</p>
          )}
        </div>

        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-0.5">What they reported</p>
          {complaint.category_label && (
            <span className="inline-block mb-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#EFF6FF] text-[#3B82F6]">
              {complaint.category_label}
            </span>
          )}
          <p className="text-[13px] text-[#637381] leading-relaxed whitespace-pre-line">{complaint.description}</p>
        </div>

        {(complaint.transaction_id || complaint.station_id) && (
          <div>
            <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-0.5">Linked fill-up</p>
            {complaint.transaction_id && (
              <p className="text-[13px] text-[#1C2536] font-mono break-all">TXN {complaint.transaction_id}</p>
            )}
            <p className="text-[12px] text-[#637381]">
              {complaint.station_id ? `Station ${complaint.station_id}` : ""}
              {complaint.nozzle_id ? ` · Nozzle ${complaint.nozzle_id}` : ""}
            </p>
          </div>
        )}

        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5">Evidence photo</p>
          {complaint.evidence_url ? (
            <a href={complaint.evidence_url} target="_blank" rel="noreferrer" className="block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={complaint.evidence_url} alt="Complaint evidence" className="w-full rounded-lg border border-[#E5E7EB] object-cover max-h-56" />
              <span className="text-[12px] text-[#00B4A6] font-medium">Open full size</span>
            </a>
          ) : (
            <p className="text-[13px] text-[#919EAB]">No photo attached</p>
          )}
        </div>

        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5">Resolution note</p>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            placeholder="What the investigation found"
            className="w-full border border-[#E5E7EB] rounded-lg px-3 py-2 text-[14px] outline-none focus:ring-2 focus:ring-[#00B4A6] resize-none placeholder:text-[#919EAB]"
          />
        </div>

        <div>
          <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-2">Set status</p>
          <div className="grid grid-cols-2 gap-2">
            {(["open", "in_progress", "resolved", "closed"] as ComplaintStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => run({ status: s, resolution_note: note || undefined })}
                disabled={isPending || complaint.status === s}
                className={`py-2 rounded-lg text-[13px] font-semibold transition-colors disabled:opacity-50 ${
                  complaint.status === s
                    ? "bg-[#E6F7F6] text-[#00B4A6]"
                    : "border border-[#E5E7EB] text-[#637381] hover:border-[#00B4A6] hover:text-[#00B4A6]"
                }`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>

        {complaint.status !== "resolved" && complaint.status !== "closed" && (
          <div>
            <p className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-2">Judge the claim</p>
            <p className="text-[12px] text-[#919EAB] mb-2 leading-relaxed">
              An invalid claim also flags the customer for the blacklisting engine.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => run({ status: "resolved", outcome: "valid", resolution_note: note || undefined })}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-lg bg-[#F0FDF4] text-[#22C55E] text-[13px] font-semibold hover:bg-[#DCFCE7] transition-colors disabled:opacity-50"
              >
                <Check size={14} strokeWidth={2} className="inline mr-1 -mt-0.5" />
                Valid claim
              </button>
              <button
                onClick={() => run({ status: "resolved", outcome: "invalid", resolution_note: note || undefined })}
                disabled={isPending}
                className="flex-1 py-2.5 rounded-lg bg-[#FEF2F2] text-[#EF4444] text-[13px] font-semibold hover:bg-[#FEE2E2] transition-colors disabled:opacity-50"
              >
                <X size={14} strokeWidth={2} className="inline mr-1 -mt-0.5" />
                Invalid claim
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main client ──────────────────────────────────────────────────────────────

export function ComplaintsClient({
  initialComplaints,
  initialStats,
}: {
  initialComplaints: Complaint[];
  initialStats: ComplaintStats | null;
}) {
  const router = useRouter();
  const [complaints, setComplaints] = useState(initialComplaints);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setComplaints(initialComplaints);
  }, [initialComplaints]);

  const filtered = useMemo(
    () => complaints.filter((c) => statusFilter === "all" || c.status === statusFilter),
    [complaints, statusFilter]
  );

  const selected = complaints.find((c) => c.id === selectedId) ?? null;
  const counts = initialStats ?? {
    total: complaints.length,
    open: complaints.filter((c) => c.status === "open").length,
    in_progress: complaints.filter((c) => c.status === "in_progress").length,
    resolved: complaints.filter((c) => c.status === "resolved").length,
    closed: complaints.filter((c) => c.status === "closed").length,
  };

  return (
    <div className="flex gap-0 h-full -mx-8 -my-8">
      <div className="flex-1 flex flex-col gap-8 px-8 py-8 min-w-0">
        <PageHeader
          title="Complaint Dashboard"
          subtitle="Customer disputes, investigations and outcomes"
        />

        {/* Summary chips */}
        <div className="flex gap-3 flex-wrap">
          {([
            ["all", "Total", counts.total, "bg-[#F4F6F8] text-[#1C2536]"],
            ["open", "Open", counts.open, "bg-[#FEF2F2] text-[#EF4444]"],
            ["in_progress", "In progress", counts.in_progress, "bg-[#FFFBEB] text-[#F59E0B]"],
            ["resolved", "Resolved", counts.resolved, "bg-[#F0FDF4] text-[#22C55E]"],
            ["closed", "Closed", counts.closed, "bg-[#F4F6F8] text-[#637381]"],
          ] as const).map(([key, label, value, style]) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key as ComplaintStatus | "all")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold transition-opacity ${
                style
              } ${statusFilter !== key && key !== "all" ? "opacity-60 hover:opacity-100" : ""} ${
                statusFilter === key || (key === "all" && statusFilter === "all") ? "ring-2 ring-[#00B4A6]" : ""
              }`}
            >
              <span>{value}</span>
              <span className="font-medium opacity-70">{label}</span>
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#E5E7EB]">
                  {["Complaint", "Customer", "Status", "Outcome", "Evidence", "Filed", "Updated"].map((h) => (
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
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        variant="generic"
                        title="No complaints in this view"
                        subtitle="Customer disputes land here the moment they are filed"
                      />
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`border-b border-[#E5E7EB] last:border-0 cursor-pointer hover:bg-[#F4F6F8] transition-colors ${
                        selectedId === c.id ? "bg-[#E6F7F6]" : ""
                      } ${c.status === "open" ? "border-l-2 border-l-[#EF4444]" : ""}`}
                    >
                      <td className="px-5 py-3">
                        <p className="text-[14px] font-medium text-[#1C2536] max-w-[240px] truncate">{c.subject}</p>
                        <p className="text-[12px] text-[#919EAB] max-w-[240px] truncate">{c.description}</p>
                      </td>
                      <td className="px-5 py-3 text-[14px] text-[#1C2536]">
                        {c.user_name ?? <span className="text-[#919EAB] font-mono text-[12px]">{c.user_id.slice(0, 10)}</span>}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${STATUS_BADGE[c.status]}`}>
                          {STATUS_LABEL[c.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        {c.outcome ? (
                          <span className={`text-[13px] font-semibold capitalize ${c.outcome === "valid" ? "text-[#22C55E]" : "text-[#EF4444]"}`}>
                            {c.outcome}
                          </span>
                        ) : (
                          <span className="text-[#919EAB]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        {c.evidence_url ? (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0FDF4] text-[#22C55E]">
                            Attached
                          </span>
                        ) : c.requires_evidence ? (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFFBEB] text-[#F59E0B]">
                            Required
                          </span>
                        ) : (
                          <span className="text-[#919EAB]">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-[14px] text-[#637381] whitespace-nowrap">{relativeTime(c.created_at)}</td>
                      <td className="px-5 py-3 text-[14px] text-[#637381] whitespace-nowrap">
                        {c.updated_at ? relativeTime(c.updated_at) : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selected && (
        <ComplaintDetail
          complaint={selected}
          onClose={() => setSelectedId(null)}
          onUpdated={() => router.refresh()}
        />
      )}
    </div>
  );
}
