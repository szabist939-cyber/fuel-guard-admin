import {
  getBlacklist,
  getFlaggingRules,
  getFlaggingStats,
  getFlags,
} from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { FlaggingClient } from "./flagging-client";
import type {
  BlacklistEntryFull,
  FlagRecord,
  FlaggingRules,
  FlaggingStats,
} from "@/lib/types";

export default async function FlaggingPage() {
  const session = await requireSessionOrRedirect();

  let stats: FlaggingStats | null = null;
  let flags: FlagRecord[] = [];
  let blacklist: BlacklistEntryFull[] = [];
  let rules: FlaggingRules | null = null;

  try {
    stats = await getFlaggingStats(session.accessToken);
  } catch {
    stats = null;
  }
  try {
    const data = await getFlags(session.accessToken, { limit: 200 });
    flags = data.items;
  } catch {
    flags = [];
  }
  try {
    blacklist = await getBlacklist(session.accessToken, {});
  } catch {
    blacklist = [];
  }
  try {
    rules = await getFlaggingRules(session.accessToken);
  } catch {
    rules = null;
  }

  return (
    <FlaggingClient
      initialFlags={flags}
      initialBlacklist={blacklist}
      stats={stats}
      initialRules={rules}
    />
  );
}
