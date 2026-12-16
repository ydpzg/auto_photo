import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://auto-photo.vercel.app").replace(/\/$/, "");
  const now = new Date();
  return [
    { url: base, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...GUIDES.map((guide) => ({
      url: `${base}/guides/${guide.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.8
    })),
    { url: `${base}/policies/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/policies/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/policies/refund`, lastModified: now, changeFrequency: "yearly", priority: 0.2 }
  ];
}
