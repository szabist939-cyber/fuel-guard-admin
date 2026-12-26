import { getComplaints, getComplaintStats } from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { ComplaintsClient } from "./complaints-client";
import type { Complaint, ComplaintStats } from "@/lib/types";

export default async function ComplaintsPage() {
  const session = await requireSessionOrRedirect();

  let complaints: Complaint[] = [];
  let stats: ComplaintStats | null = null;

  try {
    complaints = await getComplaints(session.accessToken, { limit: 100 });
  } catch {
    complaints = [];
  }
  try {
    stats = await getComplaintStats(session.accessToken);
  } catch {
    stats = null;
  }

  return <ComplaintsClient initialComplaints={complaints} initialStats={stats} />;
}
