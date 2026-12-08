import type { NextConfig } from "next";
import path from "path";

// Baseline security headers for every route (see docs/05_SECURITY_AUTH.md).
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

// Allow next/image to optimize images served from Supabase Storage
// (admin-uploaded product photos). Derived from the Supabase URL so it keeps
// working if the project ref changes.
const supabaseUrl = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  } catch {
    return undefined;
  }
})();
const supabaseHost = supabaseUrl?.hostname;

const supabaseOrigin = supabaseHost ? `https://${supabaseHost}` : "";
const supabaseWs = supabaseHost ? `wss://${supabaseHost}` : "";

// `next dev` compiles with the `eval-source-map` devtool, so every application
// module is wrapped in an eval() call. Without 'unsafe-eval' the browser
// refuses all of them: the SSR HTML still paints, but nothing hydrates — which
// left /account frozen on its initial `loading` spinner forever. The production
// bundle contains no eval, so the directive stays strict there.
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://accounts.google.com`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  `img-src 'self' data: blob:${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
  "font-src 'self' data:",
  // The dev-only localhost entries are the HMR websocket.
  `connect-src 'self'${isDev ? " ws://localhost:* http://localhost:*" : ""} https://accounts.google.com${
    supabaseOrigin ? ` ${supabaseOrigin} ${supabaseWs}` : ""
  }`,
  "frame-src https://accounts.google.com",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // No plugins, and no <base> hijacking of relative URLs. Relative assets
  // already inherit HTTPS in production; forcing an upgrade here breaks LAN
  // previews because the local Next.js server intentionally serves HTTP.
].join("; ");

const nextConfig: NextConfig = {
  // Tell Next.js that THIS project folder is the workspace root,
  // silencing the "multiple lockfiles" warning.
  outputFileTracingRoot: path.join(__dirname),
  images: {
    // Keep every listed value: an image that asks for one removed from here breaks.
    qualities: [70, 75, 82, 90, 92, 95],
    // Supabase sends max-age=3600; this keeps each optimised copy for 31 days.
    minimumCacheTTL: 2678400,
    ...(supabaseUrl
      ? {
          remotePatterns: [
            {
              // https in production, http on the local stack.
              protocol: supabaseUrl.protocol === "http:" ? "http" : "https",
              hostname: supabaseUrl.hostname,
              pathname: "/storage/v1/object/public/**",
            },
          ],
        }
      : {}),
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          ...securityHeaders,
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default nextConfig;
