import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đặt lịch dịch vụ",
  robots: { index: false, follow: false },
};

export default function BookingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
