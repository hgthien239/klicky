import type { Metadata } from "next";
import AdminNewsManager from "@/components/AdminNewsManager";

export const metadata: Metadata = {
  title: "Quản lý tin tức",
  robots: { index: false, follow: false },
};

export default function AdminNewsPage() {
  return <AdminNewsManager />;
}
