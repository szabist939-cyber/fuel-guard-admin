import { requireSessionOrRedirect } from "@/lib/auth";
import AccountSettingsClient from "./account-settings-client";

export default async function AccountSettingsPage() {
  await requireSessionOrRedirect();
  return <AccountSettingsClient />;
}
