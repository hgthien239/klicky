import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageMotion from "@/components/PageMotion";
import { LoadingProgressBar } from "@/context/LoadingProgressContext";
import AIShortcut from "@/components/AIShortcut";

export const metadata: Metadata = {
  metadataBase: new URL(
    (process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.online").replace(
      /\/+$/,
      "",
    ),
  ),
  title: {
    default: "Klicky | Đặt lịch Photographer, Makeup & Retouch",
    template: "%s | Klicky",
  },
  description:
    "Khám phá photographer, makeup artist và retoucher tại Việt Nam. Xem portfolio, so sánh dịch vụ và đặt lịch sáng tạo dễ dàng trên Klicky.",
  applicationName: "Klicky",
  creator: "Klicky",
  publisher: "Klicky",
  category: "photography",
  icons: {
    icon: [{ url: "/assets/klicky-mark.webp", type: "image/webp" }],
    shortcut: "/assets/klicky-mark.webp",
  },
  openGraph: {
    type: "website",
    siteName: "Klicky",
    locale: "vi_VN",
    title: "Klicky | Đặt lịch Photographer, Makeup & Retouch",
    description:
      "Khám phá photographer, makeup artist và retoucher tại Việt Nam. Xem portfolio và đặt lịch sáng tạo dễ dàng.",
  },
  twitter: {
    card: "summary",
    title: "Klicky | Đặt lịch Photographer, Makeup & Retouch",
    description:
      "Khám phá photographer, makeup artist và retoucher tại Việt Nam trên Klicky.",
  },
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
          <AIShortcut />
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
