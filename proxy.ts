import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PATHS = ["/signin"];
const SIGNIN_ALIASES = ["/sign-in", "/login"];

// Mirrors lib/auth.isTokenExpired at the edge — decode the exp claim and
// treat anything malformed or already past it (with a 30s skew) as expired.
function isTokenExpired(token: string): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return true;
  const payloadB64 = parts[1];
  if (!payloadB64) return true;
  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    );
    if (!payload.exp) return true;
    return payload.exp * 1000 <= Date.now() + 30_000;
  } catch {
    return true;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (SIGNIN_ALIASES.includes(pathname)) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/signin";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  // API routes enforce the session themselves (401 JSON) — never bounce them
  // to an HTML login page.
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const token = req.cookies.get("fg_access")?.value;
  const authenticated = token !== undefined && !isTokenExpired(token);

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    // Already signed in with a live session? Straight to the dashboard.
    if (authenticated) {
      const url = req.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  if (!authenticated) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/signin";
    loginUrl.search = "";
    // A token that is present but expired is a different message from
    // never having signed in.
    if (token) {
      loginUrl.searchParams.set("expired", "1");
    }
    const intended = pathname + (req.nextUrl.search || "");
    loginUrl.searchParams.set("from", intended);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
