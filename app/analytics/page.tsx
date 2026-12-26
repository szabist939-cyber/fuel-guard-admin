import {
  getAdminAnalytics,
  getChartFraud,
  getChartTransactions,
  getComparative,
} from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { AnalyticsClient } from "./analytics-client";
import type {
  AdminAnalytics,
  ChartTransactionsResponse,
  ComparativeResponse,
  FraudAlert,
} from "@/lib/types";

export default async function AnalyticsPage() {
  const session = await requireSessionOrRedirect();

  let analytics: AdminAnalytics | null = null;
  let weekly: ChartTransactionsResponse | null = null;
  let monthly: ChartTransactionsResponse | null = null;
  let fraudByType: Record<string, number> = {};
  let insights: ComparativeResponse[] = [];

  const results = await Promise.allSettled([
    getAdminAnalytics(session.accessToken),
    getChartTransactions(session.accessToken, "weekly"),
    getChartTransactions(session.accessToken, "monthly"),
    getChartFraud(session.accessToken, "monthly"),
    getComparative(session.accessToken, "revenue"),
    getComparative(session.accessToken, "litres"),
    getComparative(session.accessToken, "transactions"),
  ]);

  const [a, w, m, f, r, l, t] = results;
  if (a.status === "fulfilled") analytics = a.value;
  if (w.status === "fulfilled") weekly = w.value;
  if (m.status === "fulfilled") monthly = m.value;
  if (f.status === "fulfilled") fraudByType = f.value.by_type;
  for (const res of [r, l, t]) {
    if (res.status === "fulfilled") insights.push(res.value);
  }

  return (
    <AnalyticsClient
      analytics={analytics}
      weekly={weekly?.data ?? null}
      monthly={monthly?.data ?? null}
      fraudByType={fraudByType}
      insights={insights}
    />
  );
}
