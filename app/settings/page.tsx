import { redirect } from "next/navigation";

// The old "Station Settings" screen only held placeholder inputs that were
// never saved. Its real job — fuel pricing — lives on the Fuel Prices page,
// and verification thresholds live under Flagging & Blacklist → Rules.
export default function SettingsPage() {
  redirect("/prices");
}
