"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  MessageCircle,
  MoreHorizontal,
  Send,
  UserRound,
} from "lucide-react";
import {
  collection,
  doc,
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
import { db } from "@/lib/firebase";

type ChatMessage = {
  id: string;
  senderId: string;
  text: string;
  createdAt?: Timestamp | null;
};

function formatMessageTime(value?: Timestamp | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(value.toDate());
}

function formatConversationTime(value?: Timestamp | null) {
  if (!value) return "";
  const date = value.toDate();
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? formatMessageTime(value)
    : new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
      }).format(date);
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
    loading: inboxLoading,
    error: inboxError,
    markConversationRead,
  } = useMessaging();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [sending, setSending] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [threadLoading, setThreadLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConversation = useMemo(
    () => conversations.find((item) => item.id === selectedConversationId),
    [conversations, selectedConversationId],
  );
  const otherUid = activeConversation?.memberIds.find((id) => id !== user?.uid);
  const otherProfile = otherUid
    ? activeConversation?.participantProfiles?.[otherUid]
    : undefined;
  const activeUnread = activeConversation?.unreadCounts?.[user?.uid ?? ""] ?? 0;
  const visibleConversations = conversations.filter((conversation) => {
    const participantId = conversation.memberIds.find((id) => id !== user?.uid);
    const participantName = participantId
      ? (conversation.participantProfiles?.[participantId]?.name ?? "")
      : "";
    const searchText = `${participantName} ${conversation.lastMessage?.text ?? ""}`;
    return searchText
      .toLocaleLowerCase()
      .includes(conversationSearch.trim().toLocaleLowerCase());
  });

  useEffect(() => {
    if (
      !selectedConversationId ||
      !user ||
      !db ||
      user.uid.startsWith("demo-")
    ) {
      setMessages([]);
      setThreadLoading(false);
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
  }, [selectedConversationId, user]);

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
  }, [messages]);

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (
      !text ||
      !selectedConversationId ||
      !user ||
      !otherUid ||
      !db ||
      sending
    )
      return;
    setSending(true);
    setThreadError("");
    try {
      const batch = writeBatch(db);
      const messageRef = doc(
        collection(db, "conversations", selectedConversationId, "messages"),
      );
      batch.set(messageRef, {
        senderId: user.uid,
        text,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, "conversations", selectedConversationId), {
        lastMessage: { text, senderId: user.uid },
        updatedAt: serverTimestamp(),
        [`unreadCounts.${otherUid}`]: increment(1),
      });
      await batch.commit();
      setDraft("");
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

  if (!user || user.uid.startsWith("demo-")) {
    return (
      <section className="messages-page container">
        <div className="messages-auth-gate">
          <span className="messages-empty-icon">
            <MessageCircle size={25} />
          </span>
          <h1>Đăng nhập để nhắn tin</h1>
          <p>
            Đăng nhập bằng tài khoản Klicky để trò chuyện trực tiếp với
            freelancer.
          </p>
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
              <span>{conversations.length} cuộc trò chuyện</span>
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
            {inboxLoading && (
              <div className="messenger-list-state">Đang tải hộp thư…</div>
            )}
            {inboxError && (
              <div className="messenger-list-state messenger-error">
                {inboxError}
              </div>
            )}
            {!inboxLoading && !inboxError && conversations.length === 0 && (
              <div className="messenger-list-empty">
                <MessageCircle size={20} />
                <strong>Chưa có cuộc trò chuyện</strong>
                <span>Nhắn tin cho một freelancer để bắt đầu.</span>
              </div>
            )}
            {!inboxLoading &&
              !inboxError &&
              conversations.length > 0 &&
              visibleConversations.length === 0 && (
                <div className="messenger-list-state">
                  Không tìm thấy cuộc trò chuyện phù hợp.
                </div>
              )}
            {visibleConversations.map((conversation) => {
              const participantId = conversation.memberIds.find(
                (id) => id !== user.uid,
              );
              const participant = participantId
                ? conversation.participantProfiles?.[participantId]
                : undefined;
              const unread = conversation.unreadCounts?.[user.uid] ?? 0;
              return (
                <button
                  key={conversation.id}
                  className={`conversation-row ${selectedConversationId === conversation.id ? "active" : ""}`}
                  onClick={() => openConversation(conversation)}
                >
                  <span className="conversation-avatar">
                    {participant?.avatarUrl ? (
                      <img src={participant.avatarUrl} alt="" />
                    ) : (
                      <UserRound size={20} />
                    )}
                  </span>
                  <span className="conversation-row-copy">
                    <span className="conversation-row-top">
                      <strong>
                        {participant?.name ?? "Thành viên Klicky"}
                      </strong>
                      <time>
                        {formatConversationTime(
                          conversation.updatedAt as Timestamp | null,
                        )}
                      </time>
                    </span>
                    <span className="conversation-row-bottom">
                      <span className="conversation-preview">
                        {conversation.lastMessage?.senderId === user.uid &&
                          "Bạn: "}
                        {conversation.lastMessage?.text ??
                          "Bắt đầu cuộc trò chuyện"}
                      </span>
                      {unread > 0 && (
                        <span className="conversation-unread">
                          {unread > 99 ? "99+" : unread}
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
          {selectedConversationId && activeConversation ? (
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
                  {otherProfile?.avatarUrl ? (
                    <img src={otherProfile.avatarUrl} alt="" />
                  ) : (
                    <UserRound size={20} />
                  )}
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
                    {otherProfile?.avatarUrl ? (
                      <img src={otherProfile.avatarUrl} alt="" />
                    ) : (
                      <UserRound size={25} />
                    )}
                  </span>
                  <strong>{otherProfile?.name ?? "Thành viên Klicky"}</strong>
                  <span>
                    {otherProfile?.roleLabel ??
                      (otherProfile?.role === "ARTIST"
                        ? "Nghệ sĩ sáng tạo"
                        : "Khách hàng")}
                  </span>
                </div>
                {threadLoading && (
                  <div className="thread-state">Đang tải tin nhắn…</div>
                )}
                {threadError && (
                  <div className="thread-error">{threadError}</div>
                )}
                {!threadLoading && !threadError && messages.length === 0 && (
                  <div className="thread-first-message">
                    Hãy gửi lời chào để bắt đầu cuộc trò chuyện
                  </div>
                )}
                {messages.map((message, index) => {
                  const mine = message.senderId === user.uid;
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
                          {otherProfile?.avatarUrl ? (
                            <img src={otherProfile.avatarUrl} alt="" />
                          ) : (
                            <UserRound size={13} />
                          )}
                        </span>
                      )}
                      <div className="message-content">
                        {showTime && (
                          <span className="message-sender-label">
                            {mine ? "" : otherProfile?.name}
                          </span>
                        )}
                        <div className="message-bubble">{message.text}</div>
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
                  <span></span>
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
          ) : selectedConversationId ? (
            <div className="thread-opening">
              <span className="messages-empty-icon">
                <MessageCircle size={25} />
              </span>
              <p>
                {inboxLoading
                  ? "Đang mở cuộc trò chuyện…"
                  : inboxError || "Không tìm thấy cuộc trò chuyện này."}
              </p>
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
    </section>
  );
}
