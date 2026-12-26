"use client";

import { useMemo, useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Fuel, IndianRupee, Droplets, Receipt, TrendingUp } from "lucide-react";
import { PageHeader } from "../components/page-header";
import { KPICard } from "../components/kpi-card";
import { EmptyState } from "../components/empty-state";
import type {
  AdminAnalytics,
  ChartFraudResponse,
  ChartTransactionsResponse,
  ComparativeResponse,
} from "@/lib/types";

const CHART_COLORS = ["#00B4A6", "#1A2744", "#F59E0B", "#3B82F6", "#919EAB"];
const FUEL_COLORS: Record<string, string> = {
  petrol: "#00B4A6",
  diesel: "#1A2744",
  premium: "#F59E0B",
  cng: "#3B82F6",
  lpg: "#919EAB",
};

const TYPE_LABEL: Record<string, string> = {
  flow_discrepancy: "Flow discrepancy",
  tamper_detected: "Tamper detected",
  price_mismatch: "Price mismatch",
  unusual_volume: "Unusual volume",
  blacklisted_user: "Blacklisted user",
  blacklist_escalation: "Blacklist escalation",
  pattern_anomaly: "Pattern anomaly",
  duplicate_session: "Duplicate session",
  manual_flag: "Manual flag",
};

const PAYMENT_LABEL: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  wallet: "Wallet",
  qr_pay: "QR Pay",
};

function toPoints(data: Record<string, { count: number; revenue: number; litres: number }>) {
  return Object.entries(data)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      day: new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      revenue: Math.round(v.revenue),
      transactions: v.count,
    }));
}

const compactPKR = (v: number) =>
  v >= 1_000_000 ? `PKR ${(v / 1_000_000).toFixed(1)}M` : v >= 1_000 ? `PKR ${(v / 1_000).toFixed(0)}K` : `PKR ${v}`;

const tooltipStyle = { boxShadow: "0 4px 6px rgba(0,0,0,0.07), 0 2px 4px rgba(0,0,0,0.05)" };

export function AnalyticsClient({
  analytics,
  weekly,
  monthly,
  fraudByType,
  insights,
}: {
  analytics: AdminAnalytics | null;
  weekly: ChartTransactionsResponse["data"] | null;
  monthly: ChartTransactionsResponse["data"] | null;
  fraudByType: ChartFraudResponse["by_type"];
  insights: ComparativeResponse[];
}) {
  const [range, setRange] = useState<"7d" | "30d">("30d");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const series = useMemo(
    () => toPoints((range === "7d" ? weekly : monthly) ?? {}),
    [range, weekly, monthly]
  );

  const fuelData = useMemo(
    () => Object.entries(analytics?.revenue_by_fuel_type ?? {})
      .map(([fuel, revenue]) => ({ fuel, revenue: Math.round(revenue) }))
      .sort((a, b) => b.revenue - a.revenue),
    [analytics]
  );

  const paymentData = useMemo(
    () => Object.entries(analytics?.transactions_by_payment ?? {})
      .map(([method, count]) => ({ method, count }))
      .sort((a, b) => b.count - a.count),
    [analytics]
  );

  const fraudData = useMemo(
    () => Object.entries(fraudByType)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6),
    [fraudByType]
  );

  const fmtPct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Business Analytics"
        subtitle="Revenue, volume and fraud insights for the current month"
      />

      {/* KPI row */}
      <div className="grid grid-cols-4 gap-6">
        <KPICard
          icon={IndianRupee}
          value={compactPKR(analytics?.total_revenue_pkr ?? 0)}
          label="Revenue MTD"
          sublabel="Gross dispensed value"
        />
        <KPICard
          icon={Receipt}
          value={String(analytics?.total_transactions ?? 0)}
          label="Transactions"
          sublabel="Since the start of the month"
        />
        <KPICard
          icon={Droplets}
          value={`${(analytics?.total_litres_dispensed ?? 0).toFixed(0)} L`}
          label="Litres dispensed"
          sublabel="All fuel types combined"
        />
        <KPICard
          icon={Fuel}
          value={String(analytics?.active_nozzles_now ?? 0)}
          label="Nozzles dispensing"
          sublabel={`${analytics?.open_fraud_alerts ?? 0} fraud alerts open`}
          alert={(analytics?.open_fraud_alerts ?? 0) > 0}
        />
      </div>

      {/* Insights strip */}
      {insights.length > 0 && (
        <div className="grid grid-cols-3 gap-6">
          {insights.map((ins) => {
            const up = ins.change_percent >= 0;
            const Icon = up ? ArrowUpRight : ArrowDownRight;
            const label =
              ins.metric === "revenue" ? "Revenue" : ins.metric === "litres" ? "Volume" : "Transactions";
            const detail =
              ins.metric === "revenue"
                ? `${compactPKR(ins.current.total)} vs ${compactPKR(ins.previous.total)}`
                : ins.metric === "litres"
                ? `${ins.current.total.toFixed(0)} L vs ${ins.previous.total.toFixed(0)} L`
                : `${ins.current.count} vs ${ins.previous.count}`;
            return (
              <div
                key={ins.metric}
                className="bg-white rounded-xl p-5 flex items-center gap-4"
                style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  up ? "bg-[#F0FDF4]" : "bg-[#FEF2F2]"
                }`}>
                  <TrendingUp size={18} strokeWidth={1.5} color={up ? "#22C55E" : "#EF4444"} />
                </div>
                <div className="min-w-0">
                  <p className="text-[12px] text-[#919EAB] uppercase tracking-[0.6px] font-medium">{label} vs last month</p>
                  <p className="text-[16px] font-bold text-[#1C2536] mt-0.5 flex items-center gap-1.5">
                    {fmtPct(ins.change_percent)}
                    <Icon size={14} strokeWidth={2} color={up ? "#22C55E" : "#EF4444"} />
                  </p>
                  <p className="text-[12px] text-[#637381] mt-0.5">{detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Volume chart with range toggle */}
      <div
        className="bg-white rounded-xl p-6"
        style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1C2536]">Revenue Trend</h2>
            <p className="text-[13px] text-[#637381]">Daily gross revenue</p>
          </div>
          <div className="flex gap-1 p-1 bg-[#F4F6F8] rounded-lg">
            {(["7d", "30d"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1 text-[12px] font-semibold rounded-md transition-colors ${
                  range === r ? "bg-white text-[#1C2536] shadow-sm" : "text-[#637381] hover:text-[#1C2536]"
                }`}
              >
                {r === "7d" ? "7 Days" : "30 Days"}
              </button>
            ))}
          </div>
        </div>
        <div style={{ height: 240 }}>
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 4, right: 4, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="0" stroke="#F0F0F0" horizontal vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#919EAB", fontFamily: "Inter" }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={compactPKR} tick={{ fontSize: 12, fill: "#919EAB", fontFamily: "Inter" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [compactPKR(Number(value ?? 0)), "Revenue"] as [string, string]}
                />
                <Bar dataKey="revenue" fill="#00B4A6" radius={[4, 4, 0, 0]} maxBarSize={28} animationDuration={400} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Two-up: fuel mix + payment mix */}
      <div className="grid grid-cols-2 gap-6">
        <div
          className="bg-white rounded-xl p-6"
          style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
        >
          <h2 className="text-[14px] font-semibold text-[#1C2536]">Revenue by Fuel Type</h2>
          <p className="text-[13px] text-[#637381] mb-4">Current month, PKR</p>
          <div style={{ height: 240 }}>
            {mounted && fuelData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fuelData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="0" stroke="#F0F0F0" horizontal={false} vertical />
                  <XAxis type="number" tickFormatter={compactPKR} tick={{ fontSize: 12, fill: "#919EAB", fontFamily: "Inter" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="fuel" width={64} tick={{ fontSize: 12, fill: "#637381", fontFamily: "Inter" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(value) => [compactPKR(Number(value ?? 0)), "Revenue"] as [string, string]} />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]} maxBarSize={22}>
                    {fuelData.map((d) => (
                      <Cell key={d.fuel} fill={FUEL_COLORS[d.fuel] ?? "#00B4A6"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div
          className="bg-white rounded-xl p-6"
          style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
        >
          <h2 className="text-[14px] font-semibold text-[#1C2536]">Payment Mix</h2>
          <p className="text-[13px] text-[#637381] mb-4">Transactions by method</p>
          <div style={{ height: 240 }}>
            {mounted && paymentData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    dataKey="count"
                    nameKey="method"
                    innerRadius={56}
                    outerRadius={88}
                    paddingAngle={3}
                    stroke="#FFFFFF"
                    strokeWidth={3}
                    animationDuration={400}
                  >
                    {paymentData.map((d, i) => (
                      <Cell key={d.method} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value, name) => [`${Number(value ?? 0)} txns`, PAYMENT_LABEL[String(name)] ?? String(name)] as [string, string]}
                  />
                  <Legend
                    formatter={(value: string) => (
                      <span className="text-[12px] text-[#637381]">{PAYMENT_LABEL[value] ?? value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Fraud by type */}
      <div
        className="bg-white rounded-xl p-6"
        style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" }}
      >
        <h2 className="text-[14px] font-semibold text-[#1C2536]">Fraud Signals by Type</h2>
        <p className="text-[13px] text-[#637381] mb-4">What the detection engine is catching</p>
        {fraudData.length === 0 ? (
          <EmptyState variant="fraud" />
        ) : (
          <div className="flex flex-col gap-3">
            {fraudData.map((d) => {
              const max = fraudData[0].count || 1;
              return (
                <div key={d.type} className="flex items-center gap-3">
                  <span className="text-[13px] text-[#1C2536] w-40 shrink-0">
                    {TYPE_LABEL[d.type] ?? d.type.replace(/_/g, " ")}
                  </span>
                  <div className="flex-1 h-2.5 bg-[#F4F6F8] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#EF4444] rounded-full transition-all duration-500"
                      style={{ width: `${(d.count / max) * 100}%` }}
                    />
                  </div>
                  <span className="text-[13px] font-semibold text-[#1C2536] w-8 text-right tabular-nums">{d.count}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
