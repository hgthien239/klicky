import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tìm Photographer, Makeup Artist & Retoucher",
  description:
    "Khám phá freelancer chụp ảnh, makeup và retouch theo phong cách, khu vực và ngân sách. Xem hồ sơ, portfolio và đánh giá trên Klicky.",
  alternates: { canonical: "/explore" },
  openGraph: {
    title: "Tìm Photographer, Makeup Artist & Retoucher | Klicky",
    description:
      "Tìm freelancer sáng tạo phù hợp và xem portfolio, dịch vụ, đánh giá trên Klicky.",
    url: "/explore",
  },
};

export default function ExploreLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
