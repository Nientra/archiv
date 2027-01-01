import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const disallow = [
    "/api/",
    "/add",
    "/account",
    "/manage",
    "/tools",
    "/challenges",
    "/days",
    "/folders",
    "/search",
    "/onboarding",
    "/signin",
    "/signup",
    "/reset",
    "/reset-password",
    "/auth/",
  ];
  const allow = ["/", "/explore", "/u/", "/p/", "/skills", "/privacy", "/terms", "/llms.txt"];

  return {
    rules: [
      { userAgent: "*", allow, disallow },
      { userAgent: ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended"], allow, disallow },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
