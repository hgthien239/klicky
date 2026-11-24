"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Image as ImageIcon,
  LoaderCircle,
  MessageCircle,
  MoreHorizontal,
  Send,
  UserRound,
  X as XIcon,
} from "lucide-react";
import {
  collection,
  doc,
  documentId,
  increment,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { useMessaging, type Conversation } from "@/context/MessagingContext";
import { auth, db } from "@/lib/firebase";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import ImageLightbox from "@/components/ImageLightbox";
import { markdownToHtml } from "@/lib/markdown";

type ChatMessage = {
  id: string;
  senderId: string;
  text: string;
  imageUrl?: string;
  createdAt?: Timestamp | null;
};
type AIMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt: Date;
};
type InboxRow = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  updatedAt?: Timestamp | Date | null;
  lastMessage: { text: string; senderId: string } | null;
  unread: number;
  conversation?: Conversation;
};
const AI_CONVERSATION_ID = "klicky-ai";
const AI_AVATAR = "/assets/klicky-mark.webp";

// Hỗ trợ cả Firestore Timestamp thật và plain object {seconds, nanoseconds} từ localStorage cache
function toDate(
  value: Timestamp | Date | { seconds: number; nanoseconds?: number },
): Date {
  if (value instanceof Date) return value;
  if (typeof (value as Timestamp).toDate === "function") {
    return (value as Timestamp).toDate();
  }
  return new Date((value as { seconds: number }).seconds * 1000);
}

function formatMessageTime(value?: Timestamp | Date | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(toDate(value));
}

function formatConversationTime(value?: Timestamp | Date | null) {
  if (!value) return "";
  const date = toDate(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? formatMessageTime(value)
    : new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
      }).format(date);
}

function AvatarContents({ src, size = 20 }: { src?: string | null; size?: number }) {
  const [failedSrc, setFailedSrc] = useState("");
  if (!src || failedSrc === src) return <UserRound size={size} />;
  return <img src={src} alt="" onError={() => setFailedSrc(src)} />;
}

export default function MessagesView({
  selectedConversationId,
}: {
  selectedConversationId?: string;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const {
    conversations,
    currentParticipantProfiles,
    loading: inboxLoading,
    error: inboxError,
    markConversationRead,
  } = useMessaging();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [aiMessages, setAiMessages] = useState<AIMessage[]>([]);
  const [pendingAIUserMessage, setPendingAIUserMessage] =
    useState<AIMessage | null>(null);
  const [aiErrorOpen, setAiErrorOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [threadLoading, setThreadLoading] = useState(false);
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [uploadingCount, setUploadingCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useLoadingProgress(inboxLoading || threadLoading);

  useEffect(() => {
    setPendingImages([]);
    setUploadingCount(0);
  }, [selectedConversationId]);

  async function handleSelectImages(files: FileList | null) {
    if (!files || files.length === 0) return;
    setThreadError("");
    const fileList = Array.from(files);
    const validFiles: File[] = [];

    for (const file of fileList) {
      if (!file.type.startsWith("image/")) {
        setThreadError("Vui lòng chọn tệp hình ảnh.");
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setThreadError("Ảnh vượt quá dung lượng tối đa 10 MB.");
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    const firebaseUser = auth?.currentUser;
    if (!firebaseUser) {
      setThreadError("Vui lòng đăng nhập để gửi ảnh.");
      return;
    }

    setUploadingCount((prev) => prev + validFiles.length);

    try {
      const token = await firebaseUser.getIdToken();
      const uploadPromises = validFiles.map(async (file) => {
        const formData = new FormData();
        formData.set("file", file);
        formData.set("folder", "messages");
        const response = await fetch("/api/imagekit-upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const result = (await response.json()) as {
          url?: string;
          error?: string;
        };
        if (!response.ok || !result.url) {
          throw new Error(result.error ?? "Không thể tải ảnh lên.");
        }
        return result.url;
      });

      const uploadedUrls = await Promise.all(uploadPromises);
      setPendingImages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      setThreadError(
        err instanceof Error ? err.message : "Có lỗi khi tải ảnh.",
      );
    } finally {
      setUploadingCount((prev) => Math.max(0, prev - validFiles.length));
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === selectedConversationId),
    [conversations, selectedConversationId],
  );
  const isAIConversation = selectedConversationId === AI_CONVERSATION_ID;
  const displayedAIMessages = pendingAIUserMessage
    ? [
        ...aiMessages.filter(
          (message) => message.id !== pendingAIUserMessage.id,
        ),
        pendingAIUserMessage,
      ].sort((a, b) => a.id.localeCompare(b.id))
    : aiMessages;
  const otherUid = activeConversation?.memberIds.find((id) => id !== user?.uid);
  const savedOtherProfile = otherUid
    ? activeConversation?.participantProfiles?.[otherUid]
    : undefined;
  const currentOtherProfile = otherUid
    ? currentParticipantProfiles[otherUid]
    : undefined;
  const otherProfile = savedOtherProfile
    ? {
        ...savedOtherProfile,
        name: currentOtherProfile?.name ?? savedOtherProfile.name,
        avatarUrl: currentOtherProfile
          ? currentOtherProfile.avatarUrl
          : savedOtherProfile.avatarUrl,
      }
    : currentOtherProfile && otherUid
      ? {
          name: currentOtherProfile.name ?? "Thành viên Klicky",
          avatarUrl: currentOtherProfile.avatarUrl,
          role: "CLIENT" as const,
        }
      : undefined;
  const activeUnread = activeConversation?.unreadCounts?.[user?.uid ?? ""] ?? 0;
  const visibleConversations = user
    ? conversations.filter((conversation) => {
        const participantId = conversation.memberIds.find(
          (id) => id !== user?.uid,
        );
        const participantName = participantId
          ? (conversation.participantProfiles?.[participantId]?.name ?? "")
          : "";
        const searchText = `${participantName} ${conversation.lastMessage?.text ?? ""}`;
        return searchText
          .toLocaleLowerCase()
          .includes(conversationSearch.trim().toLocaleLowerCase());
      })
    : [];
  const inboxRows: InboxRow[] = [
    ...visibleConversations.map((conversation) => {
      const participantId = conversation.memberIds.find(
        (id) => id !== user?.uid,
      );
      const participant = participantId
        ? conversation.participantProfiles?.[participantId]
        : undefined;
      const currentParticipant = participantId
        ? currentParticipantProfiles[participantId]
        : undefined;
      return {
        id: conversation.id,
        name: currentParticipant?.name ?? participant?.name ?? "Thành viên Klicky",
        avatarUrl: currentParticipant
          ? currentParticipant.avatarUrl
          : participant?.avatarUrl,
        updatedAt: conversation.updatedAt,
        lastMessage: conversation.lastMessage,
        unread: conversation.unreadCounts?.[user?.uid ?? ""] ?? 0,
        conversation,
      };
    }),
    {
      id: AI_CONVERSATION_ID,
      name: "Klicky AI",
      avatarUrl: AI_AVATAR,
      updatedAt: displayedAIMessages.at(-1)?.createdAt ?? null,
      lastMessage: displayedAIMessages.at(-1)
        ? {
            text: displayedAIMessages.at(-1)!.text,
            senderId: displayedAIMessages.at(-1)!.senderId,
          }
        : null,
      unread: 0,
    },
  ]
    .filter((row) => {
      const searchText = `${row.name} ${row.lastMessage?.text ?? ""}`;
      return searchText
        .toLocaleLowerCase()
        .includes(conversationSearch.trim().toLocaleLowerCase());
    })
    .sort((a, b) => {
      const aTime = a.updatedAt ? toDate(a.updatedAt).getTime() : 0;
      const bTime = b.updatedAt ? toDate(b.updatedAt).getTime() : 0;
      return bTime - aTime || a.id.localeCompare(b.id);
    });

  useEffect(() => {
    if (
      !selectedConversationId ||
      !user ||
      !db ||
      user.uid.startsWith("demo-") ||
      !activeConversation
    ) {
      setMessages([]);
      setThreadLoading(Boolean(selectedConversationId && inboxLoading && user));
      return;
    }

    setThreadLoading(true);
    setThreadError("");
    const messagesQuery = query(
      collection(db, "conversations", selectedConversationId, "messages"),
      orderBy("createdAt", "asc"),
    );
    return onSnapshot(
      messagesQuery,
      (snapshot) => {
        setMessages(
          snapshot.docs.map(
            (item) => ({ id: item.id, ...item.data() }) as ChatMessage,
          ),
        );
        setThreadLoading(false);
      },
      (error) => {
        console.error(
          "[Klicky Messages] Không thể tải cuộc trò chuyện:",
          error,
        );
        setThreadError("Không thể tải cuộc trò chuyện. Hãy thử tải lại trang.");
        setThreadLoading(false);
      },
    );
  }, [selectedConversationId, user, activeConversation, inboxLoading]);

  useEffect(() => {
    if (!user || user.uid.startsWith("demo-") || !db) {
      setAiMessages([]);
      return;
    }

    setAiMessages([]);
    const aiMessagesQuery = query(
      collection(db, "users", user.uid, "aiChats", "main", "messages"),
      orderBy(documentId(), "asc"),
    );
    return onSnapshot(
      aiMessagesQuery,
      (snapshot) => {
        setAiMessages(
          snapshot.docs.map((item) => {
            const data = item.data();
            return {
              id: item.id,
              senderId: data.senderId as string,
              text: data.text as string,
              createdAt:
                (data.createdAt as Timestamp | null)?.toDate() ?? new Date(),
            };
          }),
        );
      },
      (error) => {
        console.error("[Klicky AI] Không thể tải lịch sử trò chuyện:", error);
        setAiErrorOpen(true);
      },
    );
  }, [user]);

  useEffect(() => {
    if (!selectedConversationId || activeUnread <= 0) return;
    void markConversationRead(selectedConversationId).catch((error) => {
      console.error(
        "[Klicky Messages] Không thể cập nhật trạng thái đã đọc:",
        error,
      );
    });
  }, [selectedConversationId, activeUnread, markConversationRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, displayedAIMessages, sending]);

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (isAIConversation) {
      if (!text || sending) return;
      setSending(true);
      const now = new Date();
      const userMessage: AIMessage = {
        id: `${now.getTime()}_0_${crypto.randomUUID().slice(0, 8)}`,
        senderId: user?.uid ?? "guest",
        text,
        createdAt: now,
      };
      setPendingAIUserMessage(userMessage);
      setDraft("");
      try {
        const token = await auth?.currentUser?.getIdToken();
        const history = aiMessages.map((message) => ({
          role: message.senderId === "ai" ? "model" : "user",
          text: message.text,
        }));
        const response = await fetch("/api/klicky-ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ prompt: text, history }),
        });
        if (!response.ok) throw new Error("Klicky AI request failed");
        const result = (await response.json()) as { answer?: string };
        if (!result.answer) throw new Error("Klicky AI returned no answer");
        const aiMessage: AIMessage = {
          id: `${now.getTime()}_1_${crypto.randomUUID().slice(0, 8)}`,
          senderId: "ai",
          text: result.answer,
          createdAt: now,
        };

        if (user && !user.uid.startsWith("demo-") && db) {
          const batch = writeBatch(db);
          const aiMessagesRef = collection(
            db,
            "users",
            user.uid,
            "aiChats",
            "main",
            "messages",
          );
          batch.set(doc(aiMessagesRef, userMessage.id), {
            senderId: user.uid,
            role: "user",
            text,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(aiMessagesRef, aiMessage.id), {
            senderId: "ai",
            role: "assistant",
            text: result.answer,
            createdAt: serverTimestamp(),
          });
          await batch.commit();
        }
        setAiMessages((current) =>
          [
            ...current.filter(
              (message) =>
                message.id !== userMessage.id && message.id !== aiMessage.id,
            ),
            userMessage,
            aiMessage,
          ].sort((a, b) => a.id.localeCompare(b.id)),
        );
        setPendingAIUserMessage(null);
      } catch (error) {
        setPendingAIUserMessage(null);
        setDraft((currentDraft) => currentDraft || text);
        console.error("[Klicky AI] Không thể gửi yêu cầu:", error);
        setAiErrorOpen(true);
      } finally {
        setSending(false);
      }
      return;
    }
    const images = [...pendingImages];
    if (
      (!text && images.length === 0) ||
      !selectedConversationId ||
      !user ||
      !otherUid ||
      !db ||
      sending ||
      uploadingCount > 0
    )
      return;

    setSending(true);
    setThreadError("");
    try {
      const batch = writeBatch(db);
      const baseTime = Date.now();
      let index = 0;

      // Mỗi ảnh là 1 tin nhắn (bong bóng chat) riêng biệt
      for (const imageUrl of images) {
        const messageId = `${baseTime}_${String(index++).padStart(3, "0")}_${crypto.randomUUID().slice(0, 6)}`;
        const messageRef = doc(
          collection(db, "conversations", selectedConversationId, "messages"),
          messageId,
        );
        batch.set(messageRef, {
          senderId: user.uid,
          text: "",
          imageUrl,
          createdAt: serverTimestamp(),
        });
      }

      // Lời nhắn (nếu có) là 1 tin nhắn (bong bóng chat) riêng biệt
      if (text) {
        const messageId = `${baseTime}_${String(index++).padStart(3, "0")}_${crypto.randomUUID().slice(0, 6)}`;
        const messageRef = doc(
          collection(db, "conversations", selectedConversationId, "messages"),
          messageId,
        );
        batch.set(messageRef, {
          senderId: user.uid,
          text,
          createdAt: serverTimestamp(),
        });
      }

      const lastMessageText = text || "[Hình ảnh]";

      batch.update(doc(db, "conversations", selectedConversationId), {
        lastMessage: {
          text: lastMessageText,
          senderId: user.uid,
        },
        updatedAt: serverTimestamp(),
        [`unreadCounts.${otherUid}`]: increment(1),
      });

      await batch.commit();
      setDraft("");
      setPendingImages([]);
    } catch (error) {
      console.error("[Klicky Messages] Không thể gửi tin nhắn:", error);
      setThreadError("Tin nhắn chưa gửi được. Vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  }

  function openConversation(conversation: Conversation) {
    router.push(`/messages/${conversation.id}`);
    const unread = conversation.unreadCounts?.[user?.uid ?? ""] ?? 0;
    if (unread > 0)
      void markConversationRead(conversation.id).catch(() => undefined);
  }

  if ((!user || user.uid.startsWith("demo-")) && !isAIConversation) {
    return (
      <section className="messages-page container">
        <div className="messages-auth-gate">
          <span className="messages-empty-icon">
            <MessageCircle size={25} />
          </span>
          <h1>Đăng nhập để nhắn tin</h1>
          <p>
            Bạn có thể nhắn với Klicky AI hoặc đăng nhập để trò chuyện trực tiếp
            với freelancer.
          </p>
          <button
            className="button button-primary"
            onClick={() => router.push(`/messages/${AI_CONVERSATION_ID}`)}
          >
            Nhắn với Klicky AI <MessageCircle size={15} />
          </button>
          <button
            className="button button-primary"
            onClick={() => router.push("/login?redirect=%2Fmessages")}
          >
            Đăng nhập <ArrowUpRight size={15} />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`messages-page container ${selectedConversationId ? "messages-has-selection" : ""}`}
    >
      <div className="messenger-shell">
        <aside className="messenger-sidebar">
          <div className="messenger-sidebar-heading">
            <div>
              <h2>Đoạn chat</h2>
              <span>{conversations.length + 1} cuộc trò chuyện</span>
            </div>
          </div>
          <div className="messenger-search-wrap">
            <input
              aria-label="Tìm kiếm cuộc trò chuyện"
              placeholder="Tìm trong tin nhắn"
              value={conversationSearch}
              onChange={(event) => setConversationSearch(event.target.value)}
            />
          </div>
          <div className="conversation-list">
            {inboxError && (
              <div className="messenger-list-state messenger-error">
                {inboxError}
              </div>
            )}
            {!inboxLoading && !inboxError && inboxRows.length === 0 && (
              <div className="messenger-list-state">
                Không tìm thấy cuộc trò chuyện phù hợp.
              </div>
            )}
            {inboxRows.map((row) => {
              return (
                <button
                  key={row.id}
                  className={`conversation-row ${selectedConversationId === row.id ? "active" : ""}`}
                  onClick={() =>
                    row.conversation
                      ? openConversation(row.conversation)
                      : router.push(`/messages/${AI_CONVERSATION_ID}`)
                  }
                >
                  <span className="conversation-avatar">
                    <AvatarContents src={row.avatarUrl} />
                  </span>
                  <span className="conversation-row-copy">
                    <span className="conversation-row-top">
                      <strong>{row.name}</strong>
                      <time>{formatConversationTime(row.updatedAt)}</time>
                    </span>
                    <span className="conversation-row-bottom">
                      <span className="conversation-preview">
                        {row.lastMessage?.senderId === (user?.uid ?? "guest") &&
                          "Bạn: "}
                        {row.lastMessage?.text ?? "Bắt đầu cuộc trò chuyện"}
                      </span>
                      {row.unread > 0 && (
                        <span className="conversation-unread">
                          {row.unread > 99 ? "99+" : row.unread}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="messenger-thread">
          {isAIConversation ? (
            <>
              <header className="thread-header">
                <button
                  className="thread-back"
                  onClick={() => router.push("/messages")}
                  aria-label="Quay lại hộp thư"
                >
                  <ArrowLeft size={19} />
                </button>
                <span className="conversation-avatar thread-avatar">
                  <img src={AI_AVATAR} alt="" />
                </span>
                <div className="thread-person">
                  <strong>Klicky AI</strong>
                  <span>Tư vấn nhiếp ảnh &amp; makeup</span>
                </div>
              </header>
              <div className="thread-messages">
                <div className="thread-start-card">
                  <span className="thread-start-avatar">
                    <img src={AI_AVATAR} alt="" />
                  </span>
                  <strong>Klicky AI</strong>
                  <span>Trợ lý nhiếp ảnh &amp; makeup</span>
                </div>
                {displayedAIMessages.length === 0 && (
                  <div className="thread-first-message">
                    Xin chào! Mình có thể tư vấn về nhiếp ảnh, makeup và giúp
                    bạn tìm freelancer phù hợp.
                  </div>
                )}
                {displayedAIMessages.map((message, index) => {
                  const mine = message.senderId !== "ai";
                  const previous = displayedAIMessages[index - 1];
                  const showTime =
                    !previous || previous.senderId !== message.senderId;
                  return (
                    <div
                      className={`message-line ${mine ? "mine" : "theirs"}`}
                      key={message.id}
                    >
                      {!mine && (
                        <span className="message-mini-avatar">
                          <img src={AI_AVATAR} alt="" />
                        </span>
                      )}
                      <div className="message-content">
                        {showTime && (
                          <span className="message-sender-label">
                            {mine ? "" : "Klicky AI"}
                          </span>
                        )}
                        <div
                          className="message-bubble markdown-message"
                          dangerouslySetInnerHTML={{
                            __html: markdownToHtml(message.text),
                          }}
                        />
                        {showTime && (
                          <time>
                            {new Intl.DateTimeFormat("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            }).format(message.createdAt)}
                          </time>
                        )}
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div
                    className="message-line theirs"
                    role="status"
                    aria-label="Klicky AI đang soạn tin"
                  >
                    <span className="message-mini-avatar">
                      <img src={AI_AVATAR} alt="" />
                    </span>
                    <div className="message-content">
                      <div
                        className="message-bubble typing-bubble"
                        aria-hidden="true"
                      >
                        <span />
                        <span />
                        <span />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
              <form className="message-composer" onSubmit={sendMessage}>
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Nhắn tin với Klicky AI..."
                  aria-label="Tin nhắn cho Klicky AI"
                  maxLength={4000}
                  rows={1}
                />
                <div className="composer-bottom">
                  <p></p>
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Gửi tin nhắn"
                  >
                    <Send size={17} />
                  </button>
                </div>
              </form>
            </>
          ) : selectedConversationId && activeConversation ? (
            <>
              <header className="thread-header">
                <button
                  className="thread-back"
                  onClick={() => router.push("/messages")}
                  aria-label="Quay lại hộp thư"
                >
                  <ArrowLeft size={19} />
                </button>
                <span className="conversation-avatar thread-avatar">
                  <AvatarContents src={otherProfile?.avatarUrl} />
                </span>
                <div className="thread-person">
                  <strong>{otherProfile?.name ?? "Thành viên Klicky"}</strong>
                  <span>
                    {otherProfile?.roleLabel ??
                      (otherProfile?.role === "ARTIST"
                        ? "Nghệ sĩ sáng tạo"
                        : "Khách hàng")}
                  </span>
                </div>
              </header>
              <div className="thread-messages">
                <div className="thread-start-card">
                  <span className="thread-start-avatar">
                    <AvatarContents src={otherProfile?.avatarUrl} size={25} />
                  </span>
                  <strong>{otherProfile?.name ?? "Thành viên Klicky"}</strong>
                  <span>
                    {otherProfile?.roleLabel ??
                      (otherProfile?.role === "ARTIST"
                        ? "Nghệ sĩ sáng tạo"
                        : "Khách hàng")}
                  </span>
                </div>
                {threadError && (
                  <div className="thread-error">{threadError}</div>
                )}
                {!threadLoading && !threadError && messages.length === 0 && (
                  <div className="thread-first-message">
                    Hãy gửi lời chào để bắt đầu cuộc trò chuyện
                  </div>
                )}
                {messages.map((message, index) => {
                  const mine = message.senderId === user?.uid;
                  const previous = messages[index - 1];
                  const showTime =
                    !previous || previous.senderId !== message.senderId;
                  return (
                    <div
                      className={`message-line ${mine ? "mine" : "theirs"}`}
                      key={message.id}
                    >
                      {!mine && (
                        <span className="message-mini-avatar">
                          <AvatarContents src={otherProfile?.avatarUrl} size={13} />
                        </span>
                      )}
                      <div className="message-content">
                        {showTime && (
                          <span className="message-sender-label">
                            {mine ? "" : otherProfile?.name}
                          </span>
                        )}
                        {message.imageUrl && (
                          <div className="message-image-wrap">
                            <ImageLightbox
                              src={message.imageUrl}
                              alt="Ảnh trong tin nhắn"
                              className="message-image-trigger"
                            >
                              <img
                                src={message.imageUrl}
                                alt="Ảnh trong tin nhắn"
                                loading="lazy"
                              />
                            </ImageLightbox>
                          </div>
                        )}
                        {message.text && (
                          <div className="message-bubble">{message.text}</div>
                        )}
                        {showTime && (
                          <time>{formatMessageTime(message.createdAt)}</time>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <form className="message-composer" onSubmit={sendMessage}>
                {(pendingImages.length > 0 || uploadingCount > 0) && (
                  <div className="composer-image-preview-area">
                    {pendingImages.map((url, i) => (
                      <div
                        className="composer-image-preview"
                        key={`${url}-${i}`}
                      >
                        <img src={url} alt="" />
                        <button
                          type="button"
                          className="composer-image-remove"
                          onClick={() =>
                            setPendingImages((prev) =>
                              prev.filter((_, idx) => idx !== i),
                            )
                          }
                          aria-label="Xóa ảnh"
                        >
                          <XIcon size={12} />
                        </button>
                      </div>
                    ))}
                    {uploadingCount > 0 && (
                      <div className="composer-image-upload-slot">
                        <LoaderCircle size={16} className="animate-spin" />
                      </div>
                    )}
                  </div>
                )}
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Viết tin nhắn…"
                  aria-label="Nội dung tin nhắn"
                  maxLength={4000}
                  rows={1}
                />
                <div className="composer-bottom">
                  <div className="composer-actions">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      hidden
                      onChange={(event) =>
                        handleSelectImages(event.target.files)
                      }
                    />
                    <button
                      type="button"
                      className="composer-action-btn"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={sending}
                      aria-label="Đính kèm hình ảnh"
                    >
                      {uploadingCount > 0 ? (
                        <LoaderCircle size={18} className="animate-spin" />
                      ) : (
                        <ImageIcon size={18} />
                      )}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={
                      (!draft.trim() && pendingImages.length === 0) ||
                      sending ||
                      uploadingCount > 0
                    }
                    aria-label="Gửi tin nhắn"
                  >
                    <Send size={17} />
                  </button>
                </div>
              </form>
            </>
          ) : selectedConversationId ? (
            <div className="thread-opening">
              <span className="messages-empty-icon">
                <MessageCircle size={25} />
              </span>
              {!inboxLoading && (
                <p>{inboxError || "Không tìm thấy cuộc trò chuyện này."}</p>
              )}
            </div>
          ) : (
            <div className="thread-placeholder">
              <span className="messages-empty-icon">
                <MessageCircle size={26} />
              </span>
              <h2>Không gian trò chuyện của bạn</h2>
            </div>
          )}
        </section>
      </div>
      {aiErrorOpen && (
        <div
          className="ai-error-backdrop"
          role="presentation"
          onClick={() => setAiErrorOpen(false)}
        >
          <div
            className="ai-error-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-error-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="payment-modal-close"
              onClick={() => setAiErrorOpen(false)}
              aria-label="Đóng modal"
            >
              <XIcon size={19} />
            </button>
            <h2 id="ai-error-title">
              Có lỗi xảy ra với Klicky AI. Vui lòng thử lại sau
            </h2>
            <button
              className="button button-primary"
              onClick={() => setAiErrorOpen(false)}
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
