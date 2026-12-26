import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Session } from "./types";

const COOKIE_ACCESS    = "fg_access";
const COOKIE_REFRESH   = "fg_refresh";
const COOKIE_UID       = "fg_uid";
const COOKIE_ROLE      = "fg_role";
const COOKIE_EMAIL     = "fg_email";
const COOKIE_FULLNAME  = "fg_name";

const SECURE = process.env.NODE_ENV === "production";

// ── Write session ─────────────────────────────────────────────────────────────

export async function setSession(session: Session): Promise<void> {
  const store = await cookies();

  const base = {
    httpOnly: true,
    secure: SECURE,
    sameSite: "lax" as const,
    path: "/",
  };

  store.set(COOKIE_ACCESS,   session.accessToken,  { ...base, maxAge: 60 * 60 });           // 1 h
  store.set(COOKIE_REFRESH,  session.refreshToken, { ...base, maxAge: 60 * 60 * 24 * 30 }); // 30 d
  store.set(COOKIE_UID,      session.uid,          { ...base, maxAge: 60 * 60 * 24 * 30 });
  store.set(COOKIE_ROLE,     session.role,         { ...base, maxAge: 60 * 60 * 24 * 30 });
  store.set(COOKIE_EMAIL,    session.email,        { ...base, maxAge: 60 * 60 * 24 * 30 });
  store.set(COOKIE_FULLNAME, session.fullName,     { ...base, maxAge: 60 * 60 * 24 * 30 });
}

// ── Read session ──────────────────────────────────────────────────────────────

export async function getSession(): Promise<Session | null> {
  const store       = await cookies();
  const accessToken = store.get(COOKIE_ACCESS)?.value;
  const uid         = store.get(COOKIE_UID)?.value;
  const role        = store.get(COOKIE_ROLE)?.value;

  if (!accessToken || !uid || !role) return null;

  return {
    accessToken,
    refreshToken: store.get(COOKIE_REFRESH)?.value  ?? "",
    uid,
    role,
    email:    store.get(COOKIE_EMAIL)?.value    ?? "",
    fullName: store.get(COOKIE_FULLNAME)?.value ?? "Admin",
  };
}

// ── Clear session ─────────────────────────────────────────────────────────────

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_ACCESS);
  store.delete(COOKIE_REFRESH);
  store.delete(COOKIE_UID);
  store.delete(COOKIE_ROLE);
  store.delete(COOKIE_EMAIL);
  store.delete(COOKIE_FULLNAME);
}

// ── Require session (throws redirect-safe error if missing) ────────────────────

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHENTICATED");
  return session;
}

// ── Session expiry handling ──────────────────────────────────────────────────
// The backend issues 1-hour access tokens. Three layers react to expiry:
//   1. proxy.ts      — decodes the exp claim before any page renders
//   2. pages         — requireSessionOrRedirect() as the render-time gate
//   3. 401 handlers  — any unauthorized backend answer logs the user out

function decodeJwtPayload(token: string): { exp?: number } | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = Buffer.from(parts[1], "base64url").toString("utf8");
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload?.exp) return true; // malformed or opaque token: treat as expired
  // 30 second skew so a token on its last breath is already treated as gone.
  return payload.exp * 1000 <= Date.now() + 30_000;
}

/**
 * Render-time session gate for server components. Redirects to the sign-in
 * page instead of throwing, so a typed deep link or an expired session always
 * lands on a clean login — never on an error boundary.
 */
export async function requireSessionOrRedirect(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/signin");
  if (isTokenExpired(session.accessToken)) redirect("/signin?expired=1");
  return session;
}

/** True when an action failure is really an expired/invalid session. */
export function isAuthError(message: string | undefined | null): boolean {
  if (!message) return false;
  return /401|unauthenticated|session expired|invalid or expired/i.test(message);
}

/** In server actions: an auth failure must never surface as a form error. */
export function redirectIfAuthError(message: string | undefined | null): void {
  if (isAuthError(message)) redirect("/signin?expired=1");
}
