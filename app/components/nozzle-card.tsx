"use client";

type NozzleStatus = "live" | "idle" | "tampered";

interface NozzleCardProps {
  id: string;
  status: NozzleStatus;
  litres: number;
  pkr: number;
  flowRate: number | null;
  transactions: number;
  fuelType: string;
  stationId: string;
  lastSeen?: string;
}

const STATUS_CONFIG: Record<NozzleStatus, { label: string; dotColor: string; headerAccent: string }> = {
  live: { label: "LIVE", dotColor: "#22C55E", headerAccent: "" },
  idle: { label: "IDLE", dotColor: "#919EAB", headerAccent: "" },
  tampered: { label: "TAMPERED", dotColor: "#EF4444", headerAccent: "border-t-2 border-[#EF4444]" },
};

export function NozzleCard({
  id,
  status,
  litres,
  pkr,
  flowRate,
  transactions,
  fuelType,
  stationId,
  lastSeen,
}: NozzleCardProps) {
  const cfg = STATUS_CONFIG[status];

  const seen = lastSeen
    ? new Date(lastSeen).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className={`bg-white rounded-xl overflow-hidden ${cfg.headerAccent}`} style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E7EB]">
        <div className="min-w-0">
          <span className="text-[14px] font-semibold text-[#1C2536]">Nozzle {id}</span>
          <span className="text-[12px] text-[#919EAB] ml-2 capitalize">{fuelType}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full pulse-dot" style={{ background: cfg.dotColor }} />
          <span className={`text-[11px] font-semibold tracking-[0.6px] uppercase ${status === "tampered" ? "text-[#EF4444]" : status === "live" ? "text-[#22C55E]" : "text-[#919EAB]"}`}>
            {cfg.label}
          </span>
        </div>
      </div>

      {/* Readings */}
      <div className="px-5 py-4 flex flex-col gap-4">
        <div>
          <p className="text-[28px] font-bold text-[#00B4A6] tracking-[-0.5px] leading-none tabular-nums">
            {litres.toFixed(1)} L
          </p>
          <p className="text-[15px] font-medium text-[#1C2536] mt-1">PKR {pkr.toLocaleString()}</p>
        </div>

        {/* Live stats row */}
        <div className="flex gap-4 py-3 border-t border-b border-[#E5E7EB]">
          <div className="flex-1">
            <p className="text-[11px] text-[#919EAB] uppercase tracking-[0.6px] font-medium mb-0.5">Flow</p>
            <p className={`text-[14px] font-semibold tabular-nums ${status === "live" ? "text-[#00B4A6]" : "text-[#1C2536]"}`}>
              {flowRate != null ? `${flowRate.toFixed(1)} L/min` : "—"}
            </p>
          </div>
          <div className="flex-1">
            <p className="text-[11px] text-[#919EAB] uppercase tracking-[0.6px] font-medium mb-0.5">Txns today</p>
            <p className="text-[14px] font-semibold text-[#1C2536] tabular-nums">{transactions}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between">
          {status === "tampered" ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-[#FEF2F2] text-[#EF4444] px-3 py-1 rounded-[6px]">
              ✕ Tamper flag active
            </span>
          ) : status === "live" ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold bg-[#F0FDF4] text-[#22C55E] px-3 py-1 rounded-[6px]">
              ✓ Dispensing now
            </span>
          ) : (
            <span className="text-[12px] text-[#919EAB]">Waiting for activity</span>
          )}
          {seen && <span className="text-[12px] text-[#919EAB]">Seen {seen}</span>}
        </div>
      </div>
      <div className="px-5 py-2 border-t border-[#E5E7EB] bg-[#F9FAFB]">
        <span className="text-[11px] text-[#919EAB] font-mono">{stationId}</span>
      </div>
    </div>
  );
}
