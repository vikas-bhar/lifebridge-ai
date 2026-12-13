import type { NextConfig } from "next";

/**
 * Security headers for API routes.
 *
 * The policy is intentionally strict: no third-party scripts, no eval, no
 * inline scripts. The only cross-origin origin allowed for data calls is the
 * Gemini API used by the server-side route (and any client-side model call).
 * Styles need 'unsafe-inline' because Tailwind/inline style attributes are
 * used by the existing components; scripts do not.
 *
 * HTML documents get the same directives plus a per-request nonce from
 * middleware.ts, which Next needs in order to hydrate its inline bootstrap
 * without weakening the policy.
 */
const CSP_HEADER =
  "default-src 'self'; " +
  "script-src 'self' 'blob:' 'data:'; " +
  "style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' blob: data:; " +
  "connect-src 'self' https://generativelanguage.googleapis.com; " +
  "frame-src 'none'; " +
  "object-src 'none'; " +
  "base-uri 'self'; " +
  "form-action 'self'";

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP_HEADER },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "geolocation=(self), microphone=(self), camera=()",
  },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // API routes keep the exact base policy here. HTML documents get the
    // per-request-nonce policy from middleware.ts so Next can hydrate while
    // remaining strict (no unsafe-inline/eval).
    return [
      {
        source: "/api/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
};

export default nextConfig;