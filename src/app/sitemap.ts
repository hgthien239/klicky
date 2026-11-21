import type { MetadataRoute } from "next";
import { getPublicArtistSlugs } from "@/lib/artist-public";
import { getPublishedNews } from "@/lib/news-public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.online"
  ).replace(/\/+$/, "");
  const [articles, artistSlugs] = await Promise.all([
    getPublishedNews(),
    getPublicArtistSlugs(),
  ]);
  return [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/explore`, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/freelancer`, changeFrequency: "weekly", priority: 0.6 },
    {
      url: `${baseUrl}/news`,
      changeFrequency: "daily",
      priority: 0.7,
    },
    ...artistSlugs.map((slug) => ({
      url: `${baseUrl}/artist/${encodeURIComponent(slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.75,
    })),
    ...articles.map((article) => ({
      url: `${baseUrl}/news/${article.slug}`,
      lastModified: article.updatedAt ?? article.publishedAt ?? undefined,
      changeFrequency: "monthly" as const,
      priority: 0.65,
    })),
  ];
}
