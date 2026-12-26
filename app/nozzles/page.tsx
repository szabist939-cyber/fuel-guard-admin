import { getNozzleMonitoring } from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { NozzlesClient } from "./nozzles-client";
import type { NozzleMonitorItem } from "@/lib/api";

// Nozzle status changes rapidly — no cache, always fresh on each request
export default async function NozzlesPage() {
  const session = await requireSessionOrRedirect();

  let nozzles: NozzleMonitorItem[] = [];

  try {
    const data = await getNozzleMonitoring(session.accessToken);
    nozzles = data.items;
  } catch {
    // Client component renders empty state
  }

  return <NozzlesClient initialNozzles={nozzles} />;
}
