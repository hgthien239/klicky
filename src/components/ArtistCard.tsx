"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, MapPin, MessageCircle, Star } from "lucide-react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { m, useReducedMotion } from "motion/react";
import type { Artist } from "@/types";
import { formatPrice } from "@/lib/format";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { useMessaging } from "@/context/MessagingContext";

export default function ArtistCard({
  artist,
  wide = false,
  reviewStats,
}: {
  artist: Artist;
  wide?: boolean;
  reviewStats?: { ratingAvg: number; reviewCount: number };
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { openConversation } = useMessaging();
  const reduceMotion = useReducedMotion();
  const [reviewSummary, setReviewSummary] = useState<{
    ratingAvg: number;
    reviewCount: number;
  } | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");

  async function messageArtist() {
    if (!user || user.uid.startsWith("demo-")) {
      router.push(
        `/login?redirect=${encodeURIComponent(`/artist/${artist.slug}`)}`,
      );
      return;
    }
    setChatBusy(true);
    setChatError("");
    try {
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

  useEffect(() => {
    if (reviewStats || !db || artist.uid.startsWith("demo-")) {
      setReviewSummary(null);
      return;
    }

    const reviewsQuery = query(
      collection(db, "reviews"),
      where("artistId", "==", artist.uid),
    );
    return onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const ratings = snapshot.docs.map(
          (review) => review.data().rating as number,
        );
        setReviewSummary({
          ratingAvg: ratings.length
            ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
            : 0,
          reviewCount: ratings.length,
        });
      },
      (error) => {
        console.error(
          "[Klicky Reviews] Không thể đồng bộ điểm artist card:",
          error,
        );
      },
    );
  }, [artist.uid, reviewStats]);

  const cover =
    artist.coverUrl ||
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&auto=format&fit=crop&q=85";
  const avatar =
    artist.avatarUrl ||
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80";
  return (
    <m.article
      className={`artist-card ${wide ? "artist-card-wide" : ""}`}
      initial={reduceMotion ? false : { opacity: 0 }}
      whileInView={reduceMotion ? undefined : { opacity: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: reduceMotion ? 0 : 0.4, ease: "easeOut" }}
    >
      <div className="artist-card-cover">
        <Link href={`/artist/${artist.slug}`} className="artist-card-image">
          <img
            src={cover}
            alt={`Portfolio của ${artist.stageName}`}
            loading="lazy"
          />
        </Link>
        <button
          type="button"
          className="artist-card-message"
          onClick={() => void messageArtist()}
          disabled={chatBusy}
          aria-label={`Nhắn tin cho ${artist.stageName}`}
        >
          <MessageCircle size={14} />
          <span>{chatBusy ? "Đang mở" : "Nhắn tin"}</span>
        </button>
      </div>
      <div className="artist-card-body">
        <div className="artist-card-person">
          <Link href={`/artist/${artist.slug}`} className="artist-avatar">
            <img src={avatar} alt={artist.stageName} />
          </Link>
          <div className="artist-card-name">
            <Link href={`/artist/${artist.slug}`}>{artist.stageName}</Link>
            <span>
              {artist.services
                .map(
                  (s) =>
                    ({
                      PHOTOGRAPHY: "Photographer",
                      MAKEUP: "Makeup Artist",
                      RETOUCH: "Retoucher",
                    })[s],
                )
                .join(" · ")}
            </span>
          </div>
          <div className="artist-rating">
            <Star size={14} fill="currentColor" />
            <b>
              {(
                reviewStats?.ratingAvg ??
                reviewSummary?.ratingAvg ??
                artist.ratingAvg
              ).toFixed(1)}
            </b>
            <span>
              (
              {reviewStats?.reviewCount ??
                reviewSummary?.reviewCount ??
                artist.reviewCount}
              )
            </span>
          </div>
        </div>
        <div className="artist-location">
          <MapPin size={14} />
          {artist.district}, {artist.city}
        </div>
        <div className="tag-row">
          {artist.styles.slice(0, 3).map((style) => (
            <button
              type="button"
              className="style-tag artist-style-link"
              key={style}
              onClick={() =>
                router.push(`/explore?style=${encodeURIComponent(style)}`)
              }
            >
              {style}
            </button>
          ))}
        </div>
        {chatError && <p className="artist-card-chat-error">{chatError}</p>}
        <div className="artist-card-bottom">
          <div>
            <span className="price-caption">Giá từ</span>
            <strong>{formatPrice(artist.startingPrice)}</strong>
          </div>
          <Link
            href={`/artist/${artist.slug}`}
            className="round-arrow"
            aria-label={`Xem ${artist.stageName}`}
          >
            <ArrowUpRight size={18} />
          </Link>
        </div>
      </div>
    </m.article>
  );
}
