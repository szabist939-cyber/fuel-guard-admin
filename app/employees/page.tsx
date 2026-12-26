import { getEmployeePerformance, getEmployees } from "@/lib/api";
import { requireSessionOrRedirect } from "@/lib/auth";
import { EmployeesClient } from "./employees-client";
import type { EmployeePerformance } from "@/lib/types";

export default async function EmployeesPage() {
  const session = await requireSessionOrRedirect();

  let employees: Awaited<ReturnType<typeof getEmployees>>["items"] = [];
  let performance: Record<string, EmployeePerformance> | undefined;

  try {
    // Fetch both active and inactive in parallel
    const [activeRes, inactiveRes] = await Promise.allSettled([
      getEmployees(session.accessToken, true),
      getEmployees(session.accessToken, false),
    ]);

    const active   = activeRes.status   === "fulfilled" ? activeRes.value.items   : [];
    const inactive = inactiveRes.status === "fulfilled" ? inactiveRes.value.items : [];
    employees = [...active, ...inactive];
  } catch {
    // Render empty state on error
  }

  try {
    const perf = await getEmployeePerformance(session.accessToken, "monthly");
    performance = perf.employees;
  } catch {
    // Performance section is optional
  }

  return <EmployeesClient initialEmployees={employees} performance={performance} />;
}
