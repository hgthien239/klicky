"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";

export default function AIShortcut() {
  const pathname = usePathname();

  if (pathname === "/messages/klicky-ai") return null;

  return (
    <Link
      className="ai-shortcut"
      href="/messages/klicky-ai"
      aria-label="Trò chuyện với Klicky AI"
      title="Trò chuyện với Klicky AI"
    >
      <MessageCircle size={22} strokeWidth={2.2} />
      <span>Klicky AI</span>
    </Link>
  );
}
