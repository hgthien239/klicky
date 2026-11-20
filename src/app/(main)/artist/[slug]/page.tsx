"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageCircle,
  MapPin,
  ShieldCheck,
  Star,
} from "lucide-react";
import { getArtistBySlug } from "@/lib/data";
import { formatPrice } from "@/lib/format";
import type { Artist } from "@/types";
import { useAuth } from "@/context/AuthContext";
import { useMessaging } from "@/context/MessagingContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import ArtistReviews from "@/components/ArtistReviews";
import ImageLightbox from "@/components/ImageLightbox";

export default function ArtistPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { openConversation } = useMessaging();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [artistLoading, setArtistLoading] = useState(true);
  const [reviewSummary, setReviewSummary] = useState<{
    averageRating: number;
    reviewCount: number;
  } | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  useLoadingProgress(artistLoading);
  useEffect(() => {
    setReviewSummary(null);
    if (params.slug) {
      setArtistLoading(true);
      void getArtistBySlug(params.slug)
        .then((value) => setArtist(value ?? null))
        .finally(() => setArtistLoading(false));
    }
  }, [params.slug]);
  async function messageArtist() {
    if (!artist) return;
    if (!user || user.uid.startsWith("demo-")) {
      router.push(
        `/login?redirect=${encodeURIComponent(`/artist/${artist.slug}`)}`,
      );
      return;
    }
    setChatBusy(true);
    setChatError("");
    try {
      const conversationId = await openConversation({
        uid: artist.uid,
        name: artist.stageName,
        avatarUrl: artist.avatarUrl,
        role: "ARTIST",
        roleLabel,
      });
      router.push(`/messages/${conversationId}`);
    } catch (error) {
      setChatError(
        error instanceof Error
          ? error.message
          : "Không thể mở cuộc trò chuyện.",
      );
    } finally {
      setChatBusy(false);
    }
  }
  if (!artist) return <div className="container" aria-hidden="true" />;
  const coverUrl =
    artist.coverUrl ||
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1600&auto=format&fit=crop&q=85";
  const avatarUrl =
    artist.avatarUrl ||
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80";
  const roleLabel = artist.services
    .map(
      (service) =>
        ({
          PHOTOGRAPHY: "Photographer",
          MAKEUP: "Makeup Artist",
          RETOUCH: "Retoucher",
        })[service],
    )
    .join(" · ");
  const displayedRating = reviewSummary?.averageRating ?? artist.ratingAvg;
  const displayedReviewCount = reviewSummary?.reviewCount ?? artist.reviewCount;
  return (
    <>
      <section className="artist-cover">
        <img src={coverUrl} alt={`Portfolio ${artist.stageName}`} />
        <div className="artist-cover-content">
          <span className="eyebrow">{roleLabel}</span>
          <h1>{artist.stageName}</h1>
          <div className="artist-cover-meta">
            <span>
              <Star size={14} fill="currentColor" color="#E9B458" />{" "}
              {displayedRating.toFixed(1)} ({displayedReviewCount} đánh giá)
            </span>
            <span>
              <MapPin size={14} /> {artist.district}, {artist.city}
            </span>
          </div>
        </div>
        <div className="artist-cover-actions">
          <button
            className="button button-secondary"
            onClick={messageArtist}
            disabled={chatBusy}
          >
            {chatBusy ? "Đang mở..." : "Nhắn tin"} <MessageCircle size={15} />
          </button>
        </div>
        {chatError && <div className="artist-chat-error">{chatError}</div>}
      </section>
      <div className="container artist-profile-layout">
        <div className="artist-main-column">
          <section className="artist-intro">
            <div className="artist-intro-avatar">
              <img src={avatarUrl} alt={artist.stageName} />
            </div>
            <div>
              <h2>About {artist.stageName}</h2>
              <p>{artist.bio}</p>
            </div>
          </section>

          <section className="artist-block">
            <h3>Phong cách</h3>
            <div className="tag-row">
              {artist.styles.map((style) => (
                <span
                  className="style-tag"
                  style={{ fontSize: 10, padding: "7px 12px" }}
                  key={style}
                >
                  {style}
                </span>
              ))}
            </div>
          </section>

          <section className="artist-block">
            <h3>
              Portfolio{" "}
              <span
                style={{
                  fontSize: 11,
                  color: "var(--subtle)",
                  fontWeight: 600,
                }}
              >
                {" "}
                / {artist.portfolio.length.toString().padStart(2, "0")}
              </span>
            </h3>
            <div className="portfolio-grid">
              {artist.portfolio.map((item) => (
                <ImageLightbox
                  className="portfolio-item"
                  key={item.id}
                  src={item.imageUrl}
                  alt={item.title}
                >
                  <img src={item.imageUrl} alt="" />
                  <small>{item.title}</small>
                </ImageLightbox>
              ))}
            </div>
          </section>
          <section className="artist-block">
            <h3>Dịch vụ chính</h3>
            <div className="artist-package-table-wrap">
              <table className="artist-package-table">
                <tbody>
                  {artist.packages.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <span className="artist-package-name">{item.name}</span>
                        {item.description && (
                          <span className="artist-package-description">
                            {item.description}
                          </span>
                        )}
                      </td>
                      <td className="artist-package-price">
                        {formatPrice(item.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {artist.addons.length > 0 && (
            <section className="artist-block">
              <h3>Dịch vụ bổ sung</h3>
              <div className="artist-package-table-wrap">
                <table className="artist-package-table">
                  <tbody>
                    {artist.addons.map((item) => (
                      <tr key={item.id}>
                        <td className="artist-package-name">{item.name}</td>
                        <td className="artist-package-price">
                          {formatPrice(item.price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <ArtistReviews
            artistId={artist.uid}
            onStatsChange={setReviewSummary}
          />
        </div>
        <aside className="artist-sidebar">
          <div className="artist-booking-card">
            <span className="booking-from">Bắt đầu từ</span>
            <div className="booking-price">
              {formatPrice(artist.startingPrice)} <small>/ gói</small>
            </div>
            <button
              className="button button-primary button-full"
              onClick={() => router.push(`/booking/${artist.slug}`)}
            >
              Đặt lịch với {artist.stageName.split(" ").slice(-1)[0]}{" "}
              <ArrowUpRight size={16} />
            </button>
            <div className="booking-card-line">
              <CalendarDays size={16} /> Lịch nhận booking
            </div>
            <div className="availability-note">
              {artist.availability ?? "Liên hệ để kiểm tra lịch trống."}
            </div>
            <div className="booking-card-line">
              <MapPin size={16} /> {artist.district}, {artist.city}
            </div>
            <div className="booking-card-line">
              <ShieldCheck size={16} /> Đặt cọc 30%
            </div>
            <div className="booking-card-line">
              <Clock3 size={16} /> Phản hồi trong 12 giờ
            </div>
            <div style={{ display: "flex", gap: 9, marginTop: 16 }}>
              {artist.socialLinks?.instagram && (
                <a
                  className="button button-secondary button-small"
                  href={artist.socialLinks.instagram}
                  target="_blank"
                  rel="noreferrer"
                >
                  Instagram <ArrowUpRight size={13} />
                </a>
              )}
              {artist.socialLinks?.facebook && (
                <a
                  className="button button-secondary button-small"
                  href={artist.socialLinks.facebook}
                  target="_blank"
                  rel="noreferrer"
                >
                  Facebook <ArrowUpRight size={13} />
                </a>
              )}
            </div>
          </div>
          <div className="notice" style={{ marginTop: 13 }}>
            <CheckCircle2 size={16} /> Xác nhận thông tin trước khi đặt lịch
          </div>
        </aside>
      </div>
    </>
  );
}
