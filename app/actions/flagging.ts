"use server";

import { revalidatePath } from "next/cache";
import {
  apiAddBlacklist,
  apiDismissFlag,
  apiManualFlag,
  apiRecordDispute,
  apiSaveRules,
  apiUpdateBlacklist,
} from "@/lib/api";
import { redirectIfAuthError, requireSession } from "@/lib/auth";

export async function dismissFlagAction(flagId: string, note: string) {
  const session = await requireSession();
  try {
    await apiDismissFlag(session.accessToken, flagId, note);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to dismiss flag" };
  }
}

export async function manualFlagAction(payload: {
  entity_type: string;
  entity_id?: string;
  trigger_type?: string;
  description: string;
  severity?: string;
  transaction_id?: string;
}) {
  const session = await requireSession();
  try {
    await apiManualFlag(session.accessToken, payload);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to record flag" };
  }
}

export async function recordDisputeAction(payload: {
  transaction_id: string;
  reason: string;
  is_chargeback?: boolean;
}) {
  const session = await requireSession();
  try {
    await apiRecordDispute(session.accessToken, payload);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to record dispute" };
  }
}

export async function addBlacklistAction(payload: {
  entity_type: string;
  entity_id: string;
  level: number;
  reason: string;
}) {
  const session = await requireSession();
  try {
    await apiAddBlacklist(session.accessToken, payload);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to blacklist entity" };
  }
}

export async function updateBlacklistAction(
  entryId: string,
  payload: { level?: number; status?: string; note?: string }
) {
  const session = await requireSession();
  try {
    await apiUpdateBlacklist(session.accessToken, entryId, payload);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to update blacklist entry" };
  }
}

export async function saveRulesAction(payload: {
  discrepancy_threshold_percent: number;
  discrepancy_tolerance_litres: number;
  flag_window_days: number;
  employee_flags_to_blacklist: number;
  station_flags_to_blacklist: number;
  customer_flags_to_blacklist: number;
  payment_flags_to_flag: number;
  level_2_flags: number;
  level_3_flags: number;
  auto_blacklist_enabled: boolean;
  reduced_visibility_enabled: boolean;
}) {
  const session = await requireSession();
  try {
    await apiSaveRules(session.accessToken, payload);
    revalidatePath("/flagging");
    return { success: true };
  } catch (err) {
    redirectIfAuthError(err instanceof Error ? err.message : undefined);
    return { error: err instanceof Error ? err.message : "Failed to save rules" };
  }
}
