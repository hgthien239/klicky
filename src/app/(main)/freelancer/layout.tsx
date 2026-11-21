import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trở thành Freelancer sáng tạo trên Klicky",
  description:
    "Đăng ký hồ sơ photographer, makeup artist hoặc retoucher trên Klicky để giới thiệu portfolio và kết nối với khách hàng phù hợp.",
  alternates: { canonical: "/freelancer" },
  openGraph: {
    title: "Trở thành Freelancer sáng tạo trên Klicky",
    description:
      "Giới thiệu portfolio và kết nối với khách hàng đang tìm photographer, makeup artist và retoucher.",
    url: "/freelancer",
  },
};

export default function FreelancerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
