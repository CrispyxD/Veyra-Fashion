import type { NextConfig } from "next";

const site = process.env.VEYRA_SITE?.trim() || (process.env.VERCEL === "1" ? "store" : "combined");
if (site !== "store" && site !== "admin" && !(site === "combined" && process.env.VERCEL !== "1")) {
  throw new Error("Set VEYRA_SITE to store or admin.");
}

// A missing pair otherwise enables the browser-only preview, including its admin UI.
if (process.env.VERCEL === "1" || site === "admin") {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const preview = site === "store" && process.env.VEYRA_BROWSER_DEMO === "1" && !url && !key;
  if (!preview && (!url || !/^https:\/\/[^/\s]+\/?$/.test(url) || !URL.canParse(url))) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL to your HTTPS Supabase project URL in Vercel.");
  }
  if (!preview && !key?.startsWith("sb_publishable_")) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to the public sb_publishable_ key in Vercel.");
  }
}

const nextConfig: NextConfig = {
  env: { VEYRA_BUILD_SITE: site },
  async redirects() {
    const excluded = site === "admin" ? ["admin", "account", "contact", "products"] : site === "store" ? ["admin"] : [];
    return excluded.map((path) => ({
      source: "/" + path,
      destination: "/",
      permanent: false,
    }));
  },
  distDir: process.env.VEYRA_LOCAL_DEMO === "1" ? ".next/demo" : ".next",
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
      ],
    }];
  },
  experimental: {
    globalNotFound: true,
    agentFeedback: true,
  },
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
};

export default nextConfig;
