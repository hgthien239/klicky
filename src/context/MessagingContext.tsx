"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types";

export type Conversation = {
  id: string;
  memberIds: string[];
  participantProfiles: Record<
    string,
    {
      name: string;
      avatarUrl: string | null;
      role: UserRole;
      roleLabel?: string;
    }
  >;
  unreadCounts: Record<string, number>;
  lastMessage: { text: string; senderId: string } | null;
  updatedAt?: Timestamp | null;
};

type OtherParticipant = {
  uid: string;
  name: string;
  avatarUrl?: string | null;
  role: UserRole;
  roleLabel?: string;
};

type CurrentParticipantProfile = {
  name?: string;
  avatarUrl: string | null;
};

type MessagingValue = {
  conversations: Conversation[];
  currentParticipantProfiles: Record<string, CurrentParticipantProfile>;
  unreadCount: number;
  loading: boolean;
  error: string;
  openConversation: (other: OtherParticipant) => Promise<string>;
  markConversationRead: (conversationId: string) => Promise<void>;
};

const MessagingContext = createContext<MessagingValue | null>(null);

const CONVERSATIONS_CACHE_KEY = "klicky:conversations_cache";
const LAST_CONVERSATION_KEY = "klicky:last_conversation";

function readConversationsCache(uid: string): Conversation[] {
  try {
    const raw = localStorage.getItem(`${CONVERSATIONS_CACHE_KEY}:${uid}`);
    if (!raw) return [];
    return JSON.parse(raw) as Conversation[];
  } catch {
    return [];
  }
}

function writeConversationsCache(uid: string, data: Conversation[]) {
  try {
    localStorage.setItem(
      `${CONVERSATIONS_CACHE_KEY}:${uid}`,
      JSON.stringify(data),
    );
  } catch {
    // ignore storage errors
  }
}

export function readLastConversationId(): string | null {
  try {
    return localStorage.getItem(LAST_CONVERSATION_KEY);
  } catch {
    return null;
  }
}

function writeLastConversationId(id: string | null) {
  try {
    if (id) {
      localStorage.setItem(LAST_CONVERSATION_KEY, id);
    } else {
      localStorage.removeItem(LAST_CONVERSATION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function MessagingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  // Keep server and first client render identical; browser cache loads after hydration.
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentParticipantProfiles, setCurrentParticipantProfiles] = useState<
    Record<string, CurrentParticipantProfile>
  >({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db || !user || user.uid.startsWith("demo-")) {
      setConversations([]);
      setLoading(false);
      setError("");
      return;
    }

    setConversations(readConversationsCache(user.uid));
    setLoading(true);
    const conversationsQuery = query(
      collection(db, "conversations"),
      where("memberIds", "array-contains", user.uid),
    );
    return onSnapshot(
      conversationsQuery,
      (snapshot) => {
        const next = snapshot.docs
          .map((item) => ({ id: item.id, ...item.data() }) as Conversation)
          .sort((a, b) => {
            const aTime = a.updatedAt?.toMillis?.() ?? 0;
            const bTime = b.updatedAt?.toMillis?.() ?? 0;
            return bTime - aTime;
          });
        setConversations(next);
        // Lưu cache conversations và cập nhật last conversation ID
        writeConversationsCache(user.uid, next);
        if (next.length > 0) {
          writeLastConversationId(next[0].id);
        } else {
          writeLastConversationId(null);
        }
        setError("");
        setLoading(false);
      },
      (listenerError) => {
        console.error(
          "[Klicky Messages] Không thể tải hộp thư:",
          listenerError,
        );
        setError("Không thể tải hộp thư. Vui lòng thử lại sau.");
        setLoading(false);
      },
    );
  }, [user]);

  const participantIdsKey = useMemo(() => {
    if (!user) return "";
    const participantRoles = new Map<string, UserRole>();
    for (const conversation of conversations) {
      const participantId = conversation.memberIds.find((id) => id !== user.uid);
      if (participantId) {
        participantRoles.set(
          participantId,
          conversation.participantProfiles?.[participantId]?.role ?? "CLIENT",
        );
      }
    }
    return JSON.stringify([...participantRoles.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }, [conversations, user?.uid]);

  useEffect(() => {
    const firestore = db;
    if (!firestore || !participantIdsKey) {
      setCurrentParticipantProfiles({});
      return;
    }

    const participants = JSON.parse(participantIdsKey) as [string, UserRole][];
    const unsubscribe = participants.map(([participantId, role]) => {
      const profileCollection = role === "ARTIST" ? "artists" : "chatProfiles";
      return onSnapshot(doc(firestore, profileCollection, participantId), (snapshot) => {
        const data = snapshot.exists() ? snapshot.data() : null;
        setCurrentParticipantProfiles((current) => ({
          ...current,
          [participantId]: {
            name: typeof data?.name === "string"
              ? data.name
              : typeof data?.stageName === "string"
                ? data.stageName
                : undefined,
            avatarUrl: typeof data?.avatarUrl === "string" && data.avatarUrl.trim()
              ? data.avatarUrl
              : null,
          },
        }));
      }, () => {
        setCurrentParticipantProfiles((current) => ({
          ...Object.fromEntries(
            Object.entries(current).filter(([id]) => id !== participantId),
          ),
        }));
      });
    });
    return () => unsubscribe.forEach((stop) => stop());
  }, [participantIdsKey]);

  const openConversation = useCallback(
    async (other: OtherParticipant) => {
      if (!db || !user || user.uid.startsWith("demo-")) {
        throw new Error(
          "Vui lòng đăng nhập bằng tài khoản Firebase để nhắn tin.",
        );
      }
      if (other.uid === user.uid) {
        throw new Error("Bạn không thể nhắn tin với chính mình.");
      }
      const memberIds = [user.uid, other.uid].sort();
      const conversationId = `pair_${memberIds.join("_")}`;
      const conversationRef = doc(db, "conversations", conversationId);
      let openedConversation: Conversation | undefined;

      await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(conversationRef);
        if (existing.exists()) {
          openedConversation = {
            id: existing.id,
            ...existing.data(),
          } as Conversation;
          return;
        }

        const newConversation = {
          memberIds,
          participantProfiles: {
            [user.uid]: {
              name: user.fullName,
              avatarUrl: user.avatarUrl ?? null,
              role: user.role,
            },
            [other.uid]: {
              name: other.name,
              avatarUrl: other.avatarUrl ?? null,
              role: other.role,
              ...(other.roleLabel ? { roleLabel: other.roleLabel } : {}),
            },
          },
          unreadCounts: { [user.uid]: 0, [other.uid]: 0 },
          lastMessage: null,
          updatedAt: serverTimestamp(),
        };
        transaction.set(conversationRef, newConversation);
        openedConversation = {
          id: conversationId,
          ...newConversation,
          updatedAt: null,
        };
      });

      if (!openedConversation) {
        throw new Error("Không thể mở cuộc trò chuyện. Vui lòng thử lại.");
      }
      setConversations((current) => [
        openedConversation!,
        ...current.filter((item) => item.id !== conversationId),
      ]);
      writeLastConversationId(conversationId);
      return conversationId;
    },
    [user],
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      if (!db || !user || user.uid.startsWith("demo-")) return;
      await updateDoc(doc(db, "conversations", conversationId), {
        [`unreadCounts.${user.uid}`]: 0,
      });
    },
    [user],
  );

  const unreadCount = useMemo(
    () =>
      conversations.reduce(
        (total, conversation) =>
          total + (conversation.unreadCounts?.[user?.uid ?? ""] ?? 0),
        0,
      ),
    [conversations, user?.uid],
  );

  return (
    <MessagingContext.Provider
      value={{
        conversations,
        currentParticipantProfiles,
        unreadCount,
        loading,
        error,
        openConversation,
        markConversationRead,
      }}
    >
      {children}
    </MessagingContext.Provider>
  );
}

export function useMessaging() {
  const value = useContext(MessagingContext);
  if (!value)
    throw new Error("useMessaging must be used inside MessagingProvider");
  return value;
}
