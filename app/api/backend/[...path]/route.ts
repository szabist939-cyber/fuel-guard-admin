import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiProxy } from "@/lib/api";

type RouteContext = { params: Promise<{ path: string[] }> };

// ── Authenticated backend proxy for client-side polling ──────────────────────
// Client components cannot call the backend directly: the session cookie is
// httpOnly and scoped to this origin, so a cross-origin fetch carries no
// credentials and no token. This handler reads the cookie server-side and
// forwards the request with the Bearer token.

async function handle(
  req: NextRequest,
  context: RouteContext,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  const { path } = await context.params;
  const query = req.nextUrl.search;

  let body: unknown;
  if (method !== "GET" && method !== "DELETE") {
    try {
      body = await req.json();
    } catch {
      body = undefined;
    }
  }

  try {
    const data = await apiProxy(
      `${path.join("/")}${query}`,
      session.accessToken,
      method,
      body
    );
    return NextResponse.json(data ?? {});
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Backend request failed" },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  return handle(req, ctx, "GET");
}
export async function POST(req: NextRequest, ctx: RouteContext) {
  return handle(req, ctx, "POST");
}
export async function PUT(req: NextRequest, ctx: RouteContext) {
  return handle(req, ctx, "PUT");
}
export async function PATCH(req: NextRequest, ctx: RouteContext) {
  return handle(req, ctx, "PATCH");
}
export async function DELETE(req: NextRequest, ctx: RouteContext) {
  return handle(req, ctx, "DELETE");
}
