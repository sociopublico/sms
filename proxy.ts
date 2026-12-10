import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === "/api/version") return NextResponse.next();
  if (
    pathname === "/report-hours" ||
    pathname.startsWith("/report-hours/") ||
    pathname === "/reportar-horas" ||
    pathname.startsWith("/reportar-horas/")
  ) {
    return NextResponse.next();
  }

  const response = await updateSession(request);
  if (!request.nextUrl.searchParams.has("_v") || response.headers.has("location")) return response;

  const clean = request.nextUrl.clone();
  clean.searchParams.delete("_v");
  response.headers.set("x-middleware-rewrite", clean.toString());
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
