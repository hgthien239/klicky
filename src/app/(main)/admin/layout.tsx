import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quản trị",
  robots: { index: false, follow: false },
};

export default function MainAdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
