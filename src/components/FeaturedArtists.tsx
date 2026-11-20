"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import ArtistCard from "@/components/ArtistCard";
import SectionHeading from "@/components/SectionHeading";
import { getArtists } from "@/lib/data";
import { db } from "@/lib/firebase";
import type { Artist } from "@/types";

type FeaturedArtist = {
  artist: Artist;
  ratingAvg: number;
  reviewCount: number;
};

export default function FeaturedArtists() {
  const [artists, setArtists] = useState<FeaturedArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    async function subscribeToFeaturedArtists() {
      try {
        const allArtists = await getArtists();
        if (!active) return;
        if (!db) {
          setArtists([]);
          setLoading(false);
          return;
        }

        unsubscribe = onSnapshot(
          collection(db, "reviews"),
          (snapshot) => {
            const totals = new Map<string, { sum: number; count: number }>();
            snapshot.docs.forEach((review) => {
              const data = review.data();
              if (
                typeof data.artistId !== "string" ||
                typeof data.rating !== "number" ||
                data.rating < 1 ||
                data.rating > 5
              ) {
                return;
              }
              const total = totals.get(data.artistId) ?? { sum: 0, count: 0 };
              total.sum += data.rating;
              total.count += 1;
              totals.set(data.artistId, total);
            });

            const ranked = allArtists
              .map((artist) => {
                const total = totals.get(artist.uid) ?? { sum: 0, count: 0 };
                return {
                  artist,
                  ratingAvg: total.count ? total.sum / total.count : 0,
                  reviewCount: total.count,
                };
              })
              .filter((item) => item.reviewCount > 0)
              .sort(
                (a, b) =>
                  b.ratingAvg - a.ratingAvg ||
                  b.reviewCount - a.reviewCount ||
                  a.artist.stageName.localeCompare(b.artist.stageName, "vi"),
              )
              .slice(0, 6);

            setArtists(ranked);
            setError("");
            setLoading(false);
          },
          (listenerError) => {
            console.error(
              "[Klicky Reviews] Không thể tải nghệ sĩ nổi bật:",
              listenerError,
            );
            setError("Không thể tải danh sách nghệ sĩ lúc này.");
            setLoading(false);
          },
        );
      } catch (loadError) {
        console.error(
          "[Klicky Artists] Không thể tải nghệ sĩ nổi bật:",
          loadError,
        );
        if (!active) return;
        setError("Không thể tải danh sách nghệ sĩ lúc này.");
        setLoading(false);
      }
    }

    void subscribeToFeaturedArtists();
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return (
    <section className="section section-soft">
      <div className="container">
        <SectionHeading
          eyebrow="Được đánh giá cao"
          title="Một vài nghệ sĩ đang được yêu thích trên Klicky"
          link="/explore"
        />
        {loading ? (
          <div className="featured-artists-state">
            Đang tải nghệ sĩ nổi bật…
          </div>
        ) : error ? (
          <div className="featured-artists-state">{error}</div>
        ) : artists.length ? (
          <div className="artist-grid">
            {artists.map(({ artist, ratingAvg, reviewCount }) => (
              <ArtistCard
                key={artist.uid}
                artist={artist}
                reviewStats={{ ratingAvg, reviewCount }}
              />
            ))}
          </div>
        ) : (
          <div className="featured-artists-state">
            Chưa có nghệ sĩ được đánh giá. Hãy quay lại sau nhé!
          </div>
        )}
      </div>
    </section>
  );
}
