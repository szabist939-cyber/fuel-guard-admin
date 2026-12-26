"use client";

// Browser-side calls go through the authenticated /api/backend proxy: the
// session cookie is httpOnly, so the token is attached server-side.
export async function backend<T = Record<string, unknown>>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  body?: unknown
): Promise<T> {
  const res = await fetch(`/api/backend${path}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    window.location.href = "/signin?expired=1";
    throw new Error("Session expired");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { detail?: string }).detail ?? "Request failed");
  }
  return data as T;
}

export const FUEL_TYPES = ["petrol", "diesel", "premium", "cng", "lpg"] as const;
export type FuelTypeName = (typeof FUEL_TYPES)[number];

export const FUEL_LABEL: Record<string, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  premium: "Premium",
  cng: "CNG",
  lpg: "LPG",
};

export const inputCls =
  "w-full border border-[#E5E7EB] rounded-lg px-3 py-2 text-[14px] text-[#1C2536] focus:outline-none focus:ring-2 focus:ring-[#00B4A6] bg-white";
export const labelCls = "text-[12px] font-medium text-[#637381] mb-1 block";
export const cardStyle = { boxShadow: "0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)" };
export const primaryBtn =
  "inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00B4A6] text-white text-[13px] font-semibold hover:bg-[#009E91] transition-colors disabled:opacity-50";
export const ghostBtn =
  "inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#E5E7EB] text-[#1C2536] text-[13px] font-medium hover:bg-[#F4F6F8] transition-colors disabled:opacity-50";
export const dangerBtn =
  "inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#FECACA] text-[#EF4444] text-[13px] font-medium hover:bg-[#FEF2F2] transition-colors disabled:opacity-50";
