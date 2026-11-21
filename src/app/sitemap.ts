import type { MetadataRoute } from "next";
import { getPublishedNews } from "@/lib/news-public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.online";
  const articles = await getPublishedNews();
  return [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/explore`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/freelancer`, changeFrequency: "weekly", priority: 0.6 },
    {
      url: `${baseUrl}/news`,
      changeFrequency: "daily",
      priority: 0.7,
    },
    ...articles.map((article) => ({
      url: `${baseUrl}/news/${article.slug}`,
      lastModified: article.updatedAt ?? article.publishedAt ?? undefined,
      changeFrequency: "monthly" as const,
      priority: 0.65,
    })),
  ];
}
