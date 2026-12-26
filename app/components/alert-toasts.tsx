"use client";

import { useEffect } from "react";
import { ShieldAlert, X } from "lucide-react";
import type { LiveAlert } from "../hooks/use-live-alerts";

// Real-time pop-ups for high / critical alerts that arrive while the admin is
// on any page. Each toast dismisses itself after 10 s.

function Toast({ alert, onDismiss }: { alert: LiveAlert; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const t = setTimeout(() => onDismiss(alert.id), 10_000);
    return () => clearTimeout(t);
  }, [alert.id, onDismiss]);

  const title = alert.alert_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <div
      role="alert"
      className="w-[360px] bg-white rounded-xl border border-[#FECACA] flex gap-3 p-4"
      style={{ boxShadow: "0 8px 32px rgba(0,0,0,0.12)" }}
    >
      <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] flex items-center justify-center shrink-0">
        <ShieldAlert size={18} strokeWidth={1.5} color="#EF4444" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold text-[#1C2536] truncate">{title}</p>
          <span className="text-[10px] font-semibold uppercase bg-[#FEF2F2] text-[#EF4444] px-1.5 py-0.5 rounded-full">
            {alert.severity}
          </span>
        </div>
        <p className="text-[12px] text-[#637381] mt-0.5 line-clamp-2">
          {alert.nozzle_id ? `Nozzle ${alert.nozzle_id} — ` : ""}
          {alert.description}
        </p>
        <a
          href={alert.source === "tamper" ? "/nozzles" : "/fraud"}
          className="text-[12px] font-semibold text-[#00B4A6] hover:underline mt-1 inline-block"
        >
          Review now
        </a>
      </div>
      <button
        onClick={() => onDismiss(alert.id)}
        className="p-1 h-fit rounded-md hover:bg-[#F4F6F8] text-[#919EAB]"
        aria-label="Dismiss alert"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export function AlertToasts({ alerts, onDismiss }: { alerts: LiveAlert[]; onDismiss: (id: string) => void }) {
  if (!alerts.length) return null;
  return (
    <div className="fixed bottom-6 right-6 z-[60] flex flex-col gap-3">
      {alerts.map((a) => (
        <Toast key={a.id} alert={a} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
