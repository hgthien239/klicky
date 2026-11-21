import type { Metadata } from "next";

type ArtistLayoutProps = Readonly<{
  children: React.ReactNode;
  params: { slug: string };
}>;

export function generateMetadata({ params }: ArtistLayoutProps): Metadata {
  const artistName = decodeURIComponent(params.slug)
    .split("-")
    .filter(Boolean)
    .join(" ");
  const title = `${artistName} | Photographer, Makeup & Retouch`;
  const description = `Xem hồ sơ, portfolio, dịch vụ và đánh giá của ${artistName} trên Klicky. Tìm hiểu phong cách, giá dịch vụ và liên hệ đặt lịch.`;
  const canonical = `/artist/${encodeURIComponent(params.slug)}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "profile", title, description, url: canonical },
  };
}

export default function ArtistLayout({ children }: ArtistLayoutProps) {
  return children;
}
