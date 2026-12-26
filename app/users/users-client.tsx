"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, ShieldCheck, UserX, UserCheck } from "lucide-react";
import { PageHeader } from "../components/page-header";
import { EmptyState } from "../components/empty-state";
import { backend, cardStyle, ghostBtn, inputCls } from "@/lib/client-api";

interface AppUser {
  uid: string;
  email: string;
  full_name?: string | null;
  phone?: string | null;
  role: string;
  is_active?: boolean;
  email_verified?: boolean;
  created_at?: string;
}

const ROLES = ["customer", "driver", "employee", "admin", "super_admin"] as const;
const ROLE_LABEL: Record<string, string> = {
  customer: "Customer",
  driver: "Driver",
  employee: "Attendant",
  admin: "Admin",
  super_admin: "Super admin",
};
const ROLE_BADGE: Record<string, string> = {
  customer: "bg-[#EFF6FF] text-[#3B82F6]",
  driver: "bg-[#F5F3FF] text-[#7C3AED]",
  employee: "bg-[#FFFBEB] text-[#B45309]",
  admin: "bg-[#E6F7F6] text-[#00897E]",
  super_admin: "bg-[#1A2744] text-white",
};

export function UsersClient({ currentUid, currentRole }: { currentUid: string; currentRole: string }) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await backend<{ items: AppUser[] }>("/users?limit=200");
      setUsers(r.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: users.length };
    users.forEach((u) => { c[u.role] = (c[u.role] ?? 0) + 1; });
    return c;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => roleFilter === "all" || u.role === roleFilter)
      .filter((u) => statusFilter === "all" || (statusFilter === "active") === (u.is_active !== false))
      .filter((u) => !q || `${u.full_name ?? ""} ${u.email} ${u.phone ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime());
  }, [users, roleFilter, statusFilter, query]);

  const flash = (m: string) => { setNotice(m); setTimeout(() => setNotice(null), 3000); };

  // Only a super admin may grant or remove admin rights.
  const canAssign = (role: string) => currentRole === "super_admin" || !["admin", "super_admin"].includes(role);

  const changeRole = async (u: AppUser, role: string) => {
    if (role === u.role) return;
    if (!confirm(`Change ${u.full_name || u.email} from ${ROLE_LABEL[u.role] ?? u.role} to ${ROLE_LABEL[role]}?`)) return;
    setBusy(u.uid);
    try {
      await backend(`/users/${u.uid}/role`, "PUT", { role });
      setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, role } : x)));
      flash("Role updated");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Role change failed");
    } finally {
      setBusy(null);
    }
  };

  const toggleActive = async (u: AppUser) => {
    const next = u.is_active === false;
    if (!next && !confirm(`Deactivate ${u.full_name || u.email}? They will no longer be able to sign in.`)) return;
    setBusy(u.uid);
    try {
      await backend(`/users/${u.uid}/status`, "PATCH", { is_active: next });
      setUsers((prev) => prev.map((x) => (x.uid === u.uid ? { ...x, is_active: next } : x)));
      flash(next ? "Account activated" : "Account deactivated");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Status change failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <PageHeader title="Users & Roles" subtitle="Every customer, driver, attendant and administrator account — role-based access control" />
        <button className={ghostBtn} onClick={() => void load()}><RefreshCw size={14} /> Refresh</button>
      </div>

      {notice && <div className="px-4 py-3 rounded-lg bg-[#F0FDF4] text-[#15803D] text-[13px] font-medium">{notice}</div>}
      {error && <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] text-[#B91C1C] text-[13px]">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        {(["all", ...ROLES] as string[]).map((r) => (
          <button key={r} onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 rounded-lg text-[13px] font-medium border transition-colors ${
              roleFilter === r ? "bg-[#1A2744] text-white border-[#1A2744]" : "bg-white text-[#637381] border-[#E5E7EB] hover:bg-[#F4F6F8]"}`}>
            {r === "all" ? "All" : ROLE_LABEL[r]} <span className="opacity-70">({counts[r] ?? 0})</span>
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <select className={`${inputCls} !w-36`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
          <input className={`${inputCls} !w-64`} placeholder="Search name, email or phone…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="bg-white rounded-xl" style={cardStyle}>
        {loading && !users.length ? (
          <p className="p-10 text-center text-[13px] text-[#919EAB]">Loading users…</p>
        ) : !filtered.length ? (
          <EmptyState variant="employees" title="No users match" subtitle="Try a different role filter or search." />
        ) : (
          <table className="w-full">
            <thead>
              <tr className="text-left text-[12px] font-semibold uppercase tracking-[0.4px] text-[#637381] border-b border-[#E5E7EB]">
                <th className="px-6 py-3">User</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Joined</th><th className="px-6 py-3 text-right">Access</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const isSelf = u.uid === currentUid;
                return (
                  <tr key={u.uid} className="border-b border-[#F1F3F5] last:border-0">
                    <td className="px-6 py-3">
                      <p className="text-[14px] font-semibold text-[#1C2536]">{u.full_name || "—"} {isSelf && <span className="text-[11px] text-[#919EAB] font-normal">(you)</span>}</p>
                      <p className="text-[12px] text-[#919EAB]">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`text-[12px] font-semibold px-2 py-0.5 rounded-md ${ROLE_BADGE[u.role] ?? "bg-[#F4F6F8] text-[#637381]"}`}>
                        {ROLE_LABEL[u.role] ?? u.role}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`text-[12px] font-semibold ${u.is_active === false ? "text-[#EF4444]" : "text-[#22C55E]"}`}>
                        {u.is_active === false ? "Deactivated" : "Active"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[13px] text-[#637381]">{u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}</td>
                    <td className="px-6 py-3">
                      <div className="flex justify-end items-center gap-2">
                        <ShieldCheck size={14} className="text-[#919EAB]" />
                        <select className={`${inputCls} !w-36 !py-1.5`} value={u.role} disabled={isSelf || busy === u.uid || !canAssign(u.role)}
                          onChange={(e) => void changeRole(u, e.target.value)}>
                          {ROLES.filter((r) => canAssign(r) || r === u.role).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        </select>
                        <button className={ghostBtn} disabled={isSelf || busy === u.uid || !canAssign(u.role)} onClick={() => void toggleActive(u)}
                          title={u.is_active === false ? "Activate" : "Deactivate"}>
                          {u.is_active === false ? <UserCheck size={14} /> : <UserX size={14} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
