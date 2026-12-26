"use server";

import { revalidatePath } from "next/cache";
import { apiUpdateComplaint } from "@/lib/api";
import { redirectIfAuthError, requireSession } from "@/lib/auth";

export async function updateComplaintAction(
  complaintId: string,
  payload: { status?: string; resolution_note?: string; outcome?: string }
) {
  const session = await requireSession();
  try {
    const res = await apiUpdateComplaint(session.accessToken, complaintId, payload) as {
      message?: string;
      flagging?: { escalated?: boolean; level?: number } | null;
    };
    revalidatePath("/complaints");
    return { success: true as const, flagging: res.flagging ?? null };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to update complaint" };
  }
}
