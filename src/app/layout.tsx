import type { Metadata } from "next";
import "./globals.css";
import Providers from "@/components/Providers";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://klicky.vn",
  ),
  title: {
    default: "Klicky — Creative services, considered.",
    template: "%s — Klicky",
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
          <main>{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
