import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageMotion from "@/components/PageMotion";
import { LoadingProgressBar } from "@/context/LoadingProgressContext";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky-marketplace.vercel.app",
  ),
  title: {
    default: "Klicky - Sàn TMĐT Nhiếp Ảnh Trọn Gói",
    template: "%s - Klicky",
  },
  description:
    "Đặt lịch chụp ảnh, makeup và retouch cùng freelancer sáng tạo trên Klicky.",
  icons: { icon: "/assets/klicky-mark.webp" },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <Providers>
          <Navbar />
          <LoadingProgressBar />
          <PageMotion>{children}</PageMotion>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
