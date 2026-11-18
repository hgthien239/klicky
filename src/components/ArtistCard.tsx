import Link from "next/link";
import { ArrowUpRight, MapPin, Star } from "lucide-react";
import type { Artist } from "@/types";
import { formatPrice } from "@/lib/format";
export default function ArtistCard({
  artist,
  wide = false,
}: {
  artist: Artist;
  wide?: boolean;
}) {
  const cover =
    artist.coverUrl ||
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&auto=format&fit=crop&q=85";
  const avatar =
    artist.avatarUrl ||
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80";
  return (
    <article className={`artist-card ${wide ? "artist-card-wide" : ""}`}>
      <Link href={`/artist/${artist.slug}`} className="artist-card-image">
        <img
          src={cover}
          alt={`Portfolio của ${artist.stageName}`}
          loading="lazy"
        />
      </Link>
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
            <b>{artist.ratingAvg.toFixed(1)}</b>
            <span>({artist.reviewCount})</span>
          </div>
        </div>
        <div className="artist-location">
          <MapPin size={14} />
          {artist.district}, {artist.city}
        </div>
        <div className="tag-row">
          {artist.styles.slice(0, 3).map((style) => (
            <span className="style-tag" key={style}>
              {style}
            </span>
          ))}
        </div>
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
    </article>
  );
}
