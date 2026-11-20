import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublishedNewsArticle } from "@/lib/news-public";
import { sanitizeNewsHtml } from "@/lib/news-html";

export const dynamic = "force-dynamic";

type ArticlePageProps = { params: { slug: string } };

function formatDate(value: string | null) {
  if (!value) return "Mới đăng";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export async function generateMetadata({
  params,
}: ArticlePageProps): Promise<Metadata> {
  const article = await getPublishedNewsArticle(params.slug);
  if (!article) return { title: "Không tìm thấy bài viết" };
  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical: `/news/${article.slug}` },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.excerpt,
      url: `/news/${article.slug}`,
      publishedTime: article.publishedAt ?? undefined,
      images: article.coverImage
        ? [{ url: article.coverImage, alt: article.title }]
        : [],
    },
  };
}

export default async function NewsArticlePage({ params }: ArticlePageProps) {
  const article = await getPublishedNewsArticle(params.slug);
  if (!article) notFound();
  const publishedDate = article.publishedAt
    ? new Date(article.publishedAt).toISOString()
    : undefined;
  const articleUrl = `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.vn"}/news/${article.slug}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: article.excerpt,
    image: article.coverImage ? [article.coverImage] : undefined,
    datePublished: publishedDate,
    dateModified: article.updatedAt ?? publishedDate,
    author: { "@type": "Organization", name: article.authorName || "Klicky" },
    publisher: {
      "@type": "Organization",
      name: "Klicky",
      url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.vn",
    },
    mainEntityOfPage: articleUrl,
  };

  return (
    <article className="news-article-page">
      <div className="container news-article-container">
        <Link href="/news" className="news-back-link">
          <ArrowLeft size={16} /> Tất cả tin tức
        </Link>
        <header className="news-article-header">
          <span className="eyebrow">KLICKY JOURNAL</span>
          <h1>{article.title}</h1>
          <p className="news-article-excerpt">{article.excerpt}</p>
          <div className="news-article-byline">
            <span>{article.authorName || "Klicky"}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={publishedDate}>
              {formatDate(article.publishedAt)}
            </time>
          </div>
        </header>
        {article.coverImage && (
          <figure className="news-article-cover">
            <img src={article.coverImage} alt={article.title} />
            {article.coverCaption && (
              <figcaption>{article.coverCaption}</figcaption>
            )}
          </figure>
        )}
        <div
          className="news-article-content"
          dangerouslySetInnerHTML={{
            __html: sanitizeNewsHtml(article.bodyHtml),
          }}
        />
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
    </article>
  );
}
