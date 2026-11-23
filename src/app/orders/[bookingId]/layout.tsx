import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Chi tiết đơn hàng",
  robots: { index: false, follow: false },
};

export default function OrderDetailsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
