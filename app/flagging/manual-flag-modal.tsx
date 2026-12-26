"use client";

import { useState, useTransition } from "react";
import { AlertTriangle } from "lucide-react";
import { manualFlagAction, recordDisputeAction } from "@/app/actions/flagging";
import { ENTITY_META, TRIGGER_LABELS } from "./flagging-shared";

const TRIGGER_OPTIONS = [
  "manual_review",
  "flow_discrepancy",
  "tamper_detected",
  "under_dispensing_pattern",
  "price_mismatch",
] as const;

// ── Manual flag / dispute recording modal ────────────────────────────────────

export function ManualFlagModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const [tab, setTab] = useState<"flag" | "dispute">("flag");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // flag form
  const [entityType, setEntityType] = useState<string>("employee");
  const [entityId, setEntityId] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [trigger, setTrigger] = useState<string>("manual_review");
  const [severity, setSeverity] = useState<string>("medium");
  const [description, setDescription] = useState("");

  // dispute form
  const [disputeTx, setDisputeTx] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [isChargeback, setIsChargeback] = useState(false);

  const submitFlag = () =>
    startTransition(async () => {
      const res = await manualFlagAction({
        entity_type: entityType,
        entity_id: entityId.trim() || undefined,
        transaction_id: transactionId.trim() || undefined,
        trigger_type: trigger,
        severity,
        description: description.trim(),
      }) as { error?: string };
      if (res?.error) {
        setError(res.error);
        return;
      }
      onSaved();
      onClose();
    });

  const submitDispute = () =>
    startTransition(async () => {
      const res = await recordDisputeAction({
        transaction_id: disputeTx.trim(),
        reason: disputeReason.trim(),
        is_chargeback: isChargeback,
      }) as { error?: string };
      if (res?.error) {
        setError(res.error);
        return;
      }
      onSaved();
      onClose();
    });

  const inputClass =
    "w-full border border-[#E5E7EB] rounded-lg px-3 py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6] transition-shadow placeholder:text-[#919EAB]";
  const labelClass =
    "text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        className="bg-white rounded-2xl w-[480px] max-h-[90vh] overflow-y-auto p-6"
        style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}
      >
        <p className="text-[16px] font-semibold text-[#1C2536]">
          {tab === "flag" ? "Record a flag" : "Record a dispute"}
        </p>

        {/* Tabs */}
        <div className="flex gap-1 mt-4 p-1 bg-[#F4F6F8] rounded-lg">
          {([["flag", "Flag an entity"], ["dispute", "Dispute or chargeback"]] as const).map(
            ([key, label]) => (
              <button
                key={key}
                onClick={() => { setTab(key); setError(null); }}
                className={`flex-1 py-1.5 rounded-md text-[13px] font-medium transition-colors ${
                  tab === key ? "bg-white text-[#1C2536]" : "text-[#637381] hover:text-[#1C2536]"
                }`}
              >
                {label}
              </button>
            )
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#FEF2F2] text-[#EF4444] text-[13px] mt-4">
            <AlertTriangle size={14} strokeWidth={1.5} /> {error}
          </div>
        )}

        {tab === "flag" ? (
          <div className="flex flex-col gap-4 mt-4">
            <div>
              <label className={labelClass}>Entity type</label>
              <select value={entityType} onChange={(e) => setEntityType(e.target.value)} className={inputClass}>
                {(Object.keys(ENTITY_META) as Array<keyof typeof ENTITY_META>).map((key) => (
                  <option key={key} value={key}>{ENTITY_META[key].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Entity id</label>
              <input
                value={entityId}
                onChange={(e) => setEntityId(e.target.value)}
                placeholder={entityType === "payment_method" ? "card, cash, wallet, qr_pay" : "user or station id"}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Linked transaction (optional)</label>
              <input
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="Picks up entity and station details from the transaction"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>Trigger</label>
                <select value={trigger} onChange={(e) => setTrigger(e.target.value)} className={inputClass}>
                  {TRIGGER_OPTIONS.map((t) => (
                    <option key={t} value={t}>{TRIGGER_LABELS[t] ?? t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Severity</label>
                <select value={severity} onChange={(e) => setSeverity(e.target.value)} className={inputClass}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>What happened</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Short factual summary for the audit trail"
                className={`${inputClass} resize-none`}
              />
            </div>
            <div className="flex gap-3 mt-1">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={submitFlag}
                disabled={isPending || description.trim().length < 4 || (!entityId.trim() && !transactionId.trim())}
                className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Record Flag"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 mt-4">
            <div>
              <label className={labelClass}>Transaction id</label>
              <input
                value={disputeTx}
                onChange={(e) => setDisputeTx(e.target.value)}
                placeholder="The disputed transaction"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Reason</label>
              <textarea
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                rows={3}
                placeholder="What the dispute or chargeback claims"
                className={`${inputClass} resize-none`}
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isChargeback}
                onChange={(e) => setIsChargeback(e.target.checked)}
                className="w-4 h-4 accent-[#00B4A6]"
              />
              <span className="text-[13px] text-[#1C2536]">
                This is a bank chargeback, not a plain dispute
              </span>
            </label>
            <p className="text-[12px] text-[#919EAB] leading-relaxed">
              Recording a dispute flags both the customer behind the transaction and the payment method
              used, and marks the transaction as disputed.
            </p>
            <div className="flex gap-3 mt-1">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg border border-[#E5E7EB] text-[#637381] text-[13px] font-semibold hover:bg-[#F4F6F8] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={submitDispute}
                disabled={isPending || !disputeTx.trim() || disputeReason.trim().length < 4}
                className="flex-1 py-2.5 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Record Dispute"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
