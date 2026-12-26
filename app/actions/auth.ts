"use server";

import { redirect } from "next/navigation";
import { apiLogin } from "@/lib/api";
import { clearSession, setSession } from "@/lib/auth";
import type { Session } from "@/lib/types";

const ADMIN_ROLES = new Set(["admin", "super_admin"]);

export async function loginAction(
  _prevState: { error?: string },
  formData: FormData,
) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required" };
  }

  try {
    const tokens = await apiLogin(email, password);
    // The panel is for station administrators only. Customers, drivers and
    // attendants have valid accounts but every admin endpoint would 403.
    if (!ADMIN_ROLES.has(tokens.role)) {
      return {
        error: "This account does not have admin access. Use the FuelGuard mobile app instead.",
      };
    }
    const session: Session = {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      uid: tokens.uid,
      role: tokens.role,
      email,
      fullName: email.split("@")[0],
    };
    await setSession(session);
    redirect("/");
  } catch (err) {
    // redirect() throws by design — let it propagate.
    if (err && typeof err === "object" && "digest" in err) throw err;
    const message = err instanceof Error ? err.message : "Login failed";
    return { error: message };
  }
}

export async function logoutAction() {
  await clearSession();
  redirect("/signin");
}
