import { NextResponse, type NextRequest } from "next/server";
import { isThemedRoute, THEME_HEADER, THEME_KEY, validTheme } from "./lib/browserPreferences";

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete(THEME_HEADER);
  if (isThemedRoute(request.nextUrl.pathname)) {
    headers.set(THEME_HEADER, validTheme(request.cookies.get(THEME_KEY)?.value) ?? "minimal");
  }
  if (process.env.NODE_ENV !== "production") return NextResponse.next({ request: { headers } });

  const nonce = crypto.randomUUID().replaceAll("-", "");
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  // Next reads the request CSP to nonce its hydration scripts.
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico).*)"],
};
