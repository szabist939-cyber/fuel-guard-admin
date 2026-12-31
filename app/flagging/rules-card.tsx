"use client";

import { useState, useTransition } from "react";
import { Check, SlidersHorizontal } from "lucide-react";
import { saveRulesAction } from "@/app/actions/flagging";
import type { FlaggingRules } from "@/lib/types";

const NUMBER_FIELDS: Array<{ key: keyof FlaggingRules; label: string; suffix: string; hint: string }> = [
  { key: "discrepancy_threshold_percent", label: "Discrepancy threshold", suffix: "%",  hint: "Over report above this percentage flags the entity" },
  { key: "discrepancy_tolerance_litres",  label: "Meter tolerance",     suffix: "L",  hint: "Differences up to this are measuring error, never fraud" },
  { key: "flag_window_days",              label: "Flag window",          suffix: "d",  hint: "Flags older than this stop counting" },
  { key: "employee_flags_to_blacklist",   label: "Attendant flags to blacklist", suffix: "", hint: "Active flags in the window that trigger blacklisting" },
  { key: "station_flags_to_blacklist",    label: "Station flags to blacklist",   suffix: "", hint: "Stations carry a slightly higher bar" },
  { key: "customer_flags_to_blacklist",   label: "Customer flags to blacklist",  suffix: "", hint: "Invalid claims within the window" },
  { key: "payment_flags_to_flag",         label: "Payment disputes to flag",     suffix: "", hint: "Disputes and chargebacks per payment method" },
  { key: "level_2_flags",                 label: "Level 2 at", suffix: " flags", hint: "Orange level for repeat offenders" },
  { key: "level_3_flags",                 label: "Level 3 at", suffix: " flags", hint: "Red level, the suspension tier" },
];

// ── Escalation rules editor ──────────────────────────────────────────────────

export function RulesCard({ rules }: { rules: FlaggingRules }) {
  const [draft, setDraft] = useState<FlaggingRules>(rules);
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof FlaggingRules, value: number | boolean) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const dirty = JSON.stringify(draft) !== JSON.stringify(rules);

  const save = () =>
    startTransition(async () => {
      const res = await saveRulesAction({
        discrepancy_threshold_percent: Number(draft.discrepancy_threshold_percent),
        discrepancy_tolerance_litres: Number(draft.discrepancy_tolerance_litres ?? 0.05),
        flag_window_days: Number(draft.flag_window_days),
        employee_flags_to_blacklist: Number(draft.employee_flags_to_blacklist),
        station_flags_to_blacklist: Number(draft.station_flags_to_blacklist),
        customer_flags_to_blacklist: Number(draft.customer_flags_to_blacklist),
        payment_flags_to_flag: Number(draft.payment_flags_to_flag),
        level_2_flags: Number(draft.level_2_flags),
        level_3_flags: Number(draft.level_3_flags),
        auto_blacklist_enabled: draft.auto_blacklist_enabled,
        reduced_visibility_enabled: draft.reduced_visibility_enabled,
      }) as { error?: string };
      if (res?.error) {
        setError(res.error);
        return;
      }
      setError(null);
      setSaved(true);
    });

  return (
    <div
      className="bg-white rounded-xl p-6"
      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F7F6] flex items-center justify-center">
            <SlidersHorizontal size={20} strokeWidth={1.5} color="#00B4A6" />
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#1C2536] tracking-[-0.2px]">Escalation Rules</p>
            <p className="text-[13px] text-[#637381] mt-0.5">
              Every threshold the engine checks, stored in the database rather than code
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {saved && !dirty && (
            <span className="flex items-center gap-1 text-[13px] font-medium text-[#22C55E]">
              <Check size={14} strokeWidth={2.5} /> Saved
            </span>
          )}
          <button
            onClick={save}
            disabled={isPending || !dirty}
            className="px-4 py-2 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isPending ? "Saving…" : "Save Rules"}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-[13px] text-[#EF4444] mt-4">{error}</p>
      )}

      <div className="grid grid-cols-4 gap-4 mt-6">
        {NUMBER_FIELDS.map((field) => (
          <div key={String(field.key)}>
            <label className="text-[12px] font-medium text-[#919EAB] uppercase tracking-[0.4px] mb-1.5 block">
              {field.label}
            </label>
            <div className="relative">
              <input
                type="number"
                min={field.key === "discrepancy_threshold_percent" ? 0.5 : field.key === "discrepancy_tolerance_litres" ? 0 : 1}
                step={field.key === "discrepancy_threshold_percent" ? 0.5 : field.key === "discrepancy_tolerance_litres" ? 0.01 : 1}
                value={String(draft[field.key] ?? (field.key === "discrepancy_tolerance_litres" ? 0.05 : ""))}
                onChange={(e) => set(field.key, Number(e.target.value))}
                className={`w-full border border-[#E5E7EB] rounded-lg pl-3 ${field.suffix ? "pr-9" : "pr-3"} py-2 bg-white text-[14px] text-[#1C2536] outline-none focus:ring-2 focus:ring-[#00B4A6] transition-shadow`}
              />
              {field.suffix && (
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-[#919EAB]">
                  {field.suffix}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#919EAB] mt-1 leading-snug">{field.hint}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-8 mt-6 pt-5 border-t border-[#E5E7EB]">
        {([
          ["auto_blacklist_enabled", "Automatic blacklisting", "Crossing a threshold moves the entity onto the blacklist without a manual step"],
          ["reduced_visibility_enabled", "Reduced station visibility", "Blacklisted stations sink to the bottom of finder and route results"],
        ] as const).map(([key, label, hint]) => (
          <label key={key} className="flex items-start gap-3 cursor-pointer select-none flex-1">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(draft[key])}
              onClick={() => set(key, !draft[key])}
              className={`mt-0.5 w-9 h-5 rounded-full relative transition-colors shrink-0 ${
                draft[key] ? "bg-[#00B4A6]" : "bg-[#E5E7EB]"
              }`}
            >
              <span
                className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform"
                style={{ transform: draft[key] ? "translateX(16px)" : "translateX(0)" }}
              />
            </button>
            <span>
              <span className="block text-[14px] font-medium text-[#1C2536]">{label}</span>
              <span className="block text-[12px] text-[#637381] mt-0.5">{hint}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
