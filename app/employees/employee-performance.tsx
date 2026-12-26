"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import type { Employee, EmployeePerformance } from "@/lib/types";
import { LEVEL_STYLES } from "../flagging/flagging-shared";

type SortKey = "revenue" | "transactions" | "litres" | "name";

// ── Per-attendant performance table fed by the reports engine ────────────────

export function EmployeePerformanceTable({
  performance,
  employees,
}: {
  performance: Record<string, EmployeePerformance>;
  employees: Employee[];
}) {
  const [sortKey, setSortKey] = useState<SortKey>("revenue");

  const rows = useMemo(() => {
    const blacklistByUid = new Map(
      employees
        .filter((e) => e.blacklist)
        .map((e) => [e.uid, e.blacklist!])
    );
    const list = Object.entries(performance).map(([uid, perf]) => {
      const emp = employees.find((e) => e.uid === uid);
      return {
        uid,
        name: perf.full_name ?? emp?.full_name ?? uid.slice(0, 10),
        transactions: perf.transaction_count,
        revenue: perf.total_revenue,
        litres: perf.total_litres,
        blacklist: blacklistByUid.get(uid) ?? null,
      };
    });
    // Include blacklisted attendants with no transactions this period
    for (const e of employees) {
      if (e.blacklist && !list.some((r) => r.uid === e.uid)) {
        list.push({
          uid: e.uid, name: e.full_name, transactions: 0, revenue: 0,
          litres: 0, blacklist: e.blacklist,
        });
      }
    }
    list.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name);
      return (b[sortKey] as number) - (a[sortKey] as number);
    });
    return list;
  }, [performance, employees, sortKey]);

  if (rows.length === 0) {
    return null;
  }

  const headers: Array<{ key: SortKey | null; label: string }> = [
    { key: "name", label: "Attendant" },
    { key: "transactions", label: "Transactions" },
    { key: "revenue", label: "Revenue" },
    { key: "litres", label: "Litres" },
    { key: null, label: "Blacklist" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[18px] font-semibold text-[#1C2536] tracking-[-0.2px]">Performance This Month</p>
          <p className="text-[13px] text-[#637381] mt-0.5">Dispensing activity per attendant</p>
        </div>
      </div>
      <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08)" }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[#E5E7EB]">
                {headers.map((h) => (
                  <th
                    key={h.label}
                    className="px-5 py-3 text-left text-[12px] font-semibold text-[#637381] uppercase tracking-[0.4px] whitespace-nowrap"
                  >
                    {h.key ? (
                      <button
                        onClick={() => setSortKey(h.key!)}
                        className={`flex items-center gap-1 uppercase tracking-[0.4px] hover:text-[#00B4A6] transition-colors ${
                          sortKey === h.key ? "text-[#00B4A6]" : ""
                        }`}
                      >
                        {h.label}
                        <ArrowUpDown size={11} strokeWidth={1.5} />
                      </button>
                    ) : (
                      h.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.uid} className="border-b border-[#E5E7EB] last:border-0 hover:bg-[#F4F6F8] transition-colors">
                  <td className="px-5 py-3">
                    <p className="text-[14px] font-medium text-[#1C2536]">{r.name}</p>
                    <p className="text-[12px] text-[#919EAB] font-mono">{r.uid.slice(0, 12)}</p>
                  </td>
                  <td className="px-5 py-3 text-[14px] font-medium text-[#1C2536] tabular-nums">{r.transactions}</td>
                  <td className="px-5 py-3 text-[14px] text-[#1C2536] tabular-nums">
                    PKR {r.revenue.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-[14px] text-[#1C2536] tabular-nums">{r.litres.toFixed(1)} L</td>
                  <td className="px-5 py-3">
                    {r.blacklist && r.blacklist.status !== "removed" ? (
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold ${LEVEL_STYLES[r.blacklist.level].style}`}>
                        {LEVEL_STYLES[r.blacklist.level].label}
                      </span>
                    ) : (
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[12px] font-semibold bg-[#F0FDF4] text-[#22C55E]">
                        Clear
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
