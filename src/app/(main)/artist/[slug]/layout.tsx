import type { Metadata } from "next";
import { getPublicArtistBySlug } from "@/lib/artist-public";

type ArtistLayoutProps = Readonly<{
  children: React.ReactNode;
  params: { slug: string };
}>;

export async function generateMetadata({
  params,
}: ArtistLayoutProps): Promise<Metadata> {
  const artist = await getPublicArtistBySlug(params.slug);
  if (!artist) {
    return {
      title: "Không tìm thấy nghệ sĩ",
      robots: { index: false, follow: false },
    };
  }

  const title = `${artist.stageName} | Photographer, Makeup & Retouch`;
  const description = artist.bio
    ? artist.bio.slice(0, 160)
    : `Xem hồ sơ, portfolio, dịch vụ và đánh giá của ${artist.stageName} trên Klicky. Tìm hiểu phong cách, giá dịch vụ và liên hệ đặt lịch.`;
  const canonical = `/artist/${encodeURIComponent(params.slug)}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "profile",
      title,
      description,
      url: canonical,
      images:
        artist.coverUrl || artist.avatarUrl
          ? [
              {
                url: artist.coverUrl || artist.avatarUrl,
                alt: artist.stageName,
              },
            ]
          : [],
    },
    twitter: {
      card:
        artist.coverUrl || artist.avatarUrl ? "summary_large_image" : "summary",
      title,
      description,
      images:
        artist.coverUrl || artist.avatarUrl
          ? [artist.coverUrl || artist.avatarUrl]
          : [],
    },
  };
}

export default function ArtistLayout({ children }: ArtistLayoutProps) {
  return children;
}
