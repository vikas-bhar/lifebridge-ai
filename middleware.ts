import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Per-request nonce middleware.
 *
 * Next.js streams inline bootstrap/RSC scripts, so a nonce-less
 * `script-src 'self'` policy blocks them and the page never hydrates. This
 * middleware mints a fresh nonce per request, mirrors the required directives,
 * and lets Next apply that nonce to its own framework scripts. The nonce is sent
 * to the renderer via the `x-nonce` request header and to the browser via the
 * response header; it is never a static value.
 *
 * API routes and static assets are left to next.config.ts (they have no inline
 * bootstrap and keep the exact policy, including connect-src for Gemini).
 */
const BASE_DIRECTIVES = [
  "default-src 'self'",
  "img-src 'self' blob: data:",
  "connect-src 'self' https://generativelanguage.googleapis.com",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

export function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = [
    ...BASE_DIRECTIVES,
    `script-src 'self' 'blob:' 'data:' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'unsafe-inline' 'nonce-${nonce}'`,
    "frame-ancestors 'none'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "geolocation=(self), microphone=(self), camera=()");

  return response;
}

export const config = {
  matcher: "/((?!api|_next/static|_next/image|favicon.ico|manifest.json|sw.js|icons/.*).*)",
};