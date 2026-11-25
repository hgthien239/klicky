"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import MessagesView from "@/components/MessagesView";
import { useMessaging, readLastConversationId } from "@/context/MessagingContext";

export default function MessagesPage() {
  const router = useRouter();
  const { conversations, loading } = useMessaging();

  useEffect(() => {
    // Mobile opens the inbox first; desktop retains its recent conversation shortcut.
    if (window.matchMedia("(max-width: 760px)").matches) return;
    if (!loading && conversations.length > 0) {
      router.replace(`/messages/${conversations[0].id}`);
      return;
    }
    if (loading) {
      const lastId = readLastConversationId();
      if (lastId) router.replace(`/messages/${lastId}`);
    }
  }, [loading, conversations, router]);

  return <MessagesView />;
}
