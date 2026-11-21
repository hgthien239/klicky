import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { getPublishedNews } from "@/lib/news-public";

export const metadata: Metadata = {
  title: "Tin tức & Cảm hứng sáng tạo",
  description:
    "Cập nhật câu chuyện, cảm hứng và kiến thức mới nhất từ cộng đồng sáng tạo Klicky.",
  alternates: { canonical: "/news" },
  openGraph: {
    title: "Tin tức & Cảm hứng sáng tạo | Klicky",
    description:
      "Cập nhật câu chuyện, cảm hứng và kiến thức từ cộng đồng sáng tạo Klicky.",
    url: "/news",
  },
};

function formatDate(value: string | null) {
  if (!value) return "Mới đăng";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default async function NewsPage() {
  const articles = await getPublishedNews();
  return (
    <div className="news-page">
      <header className="news-hero">
        <div className="container">
          <span className="eyebrow">KLICKY JOURNAL</span>
          <h1>Tin tức & Cảm hứng</h1>
        </div>
      </header>
      <div className="container news-listing">
        {articles.length ? (
          <div className="news-grid">
            {articles.map((article) => (
              <article className="news-card" key={article.id}>
                <Link
                  className="news-card-image"
                  href={`/news/${article.slug}`}
                  aria-label={`Đọc bài viết: ${article.title}`}
                >
                  {article.coverImage ? (
                    <img
                      src={article.coverImage}
                      alt={article.title}
                      loading="lazy"
                    />
                  ) : (
                    <span className="news-card-placeholder">
                      <Newspaper size={34} />
                    </span>
                  )}
                </Link>
                <div className="news-card-body">
                  <time dateTime={article.publishedAt ?? undefined}>
                    {formatDate(article.publishedAt)}
                  </time>
                  <h2>
                    <Link href={`/news/${article.slug}`}>{article.title}</Link>
                  </h2>
                  <p>{article.excerpt}</p>
                  <Link
                    className="news-read-link"
                    href={`/news/${article.slug}`}
                  >
                    Đọc bài viết <ArrowUpRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="news-empty">
            <Newspaper size={28} />
            <h2>Bài viết mới sẽ sớm có mặt</h2>
            <p>Klicky đang chuẩn bị những câu chuyện đầu tiên cho bạn.</p>
          </div>
        )}
      </div>
    </div>
  );
}
