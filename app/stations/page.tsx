import { requireSessionOrRedirect } from "@/lib/auth";
import { StationsClient } from "./stations-client";

export default async function StationsPage() {
  await requireSessionOrRedirect();
  return <StationsClient />;
}
