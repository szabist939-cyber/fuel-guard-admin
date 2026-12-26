import { requireSessionOrRedirect } from "@/lib/auth";
import { PricesClient } from "./prices-client";

export default async function PricesPage() {
  await requireSessionOrRedirect();
  return <PricesClient />;
}
