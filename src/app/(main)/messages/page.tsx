"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import MessagesView from "@/components/MessagesView";
import { useMessaging } from "@/context/MessagingContext";
import { readLastConversationId } from "@/context/MessagingContext";

export default function MessagesPage() {
  const router = useRouter();
  const { conversations, loading } = useMessaging();

  useEffect(() => {
    // Nếu đã load xong và có cuộc trò chuyện, redirect đến cuộc gần nhất
    if (!loading && conversations.length > 0) {
      router.replace(`/messages/${conversations[0].id}`);
      return;
    }
    // Nếu vẫn đang loading, thử dùng cache ngay để redirect sớm hơn
    if (loading) {
      const lastId = readLastConversationId();
      if (lastId) {
        router.replace(`/messages/${lastId}`);
      }
    }
  }, [loading, conversations, router]);

  return <MessagesView />;
}
