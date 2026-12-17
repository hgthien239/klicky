"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Image as ImageIcon,
  MessageCircle,
  Plus,
  UserRound,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import { getArtistBySlug, getBookingsForUser } from "@/lib/data";
import { isAdminEmail } from "@/lib/roles";
import { formatBookingSlot } from "@/lib/availability";
import { formatDate, formatPrice, statusLabel } from "@/lib/format";
import type { Booking } from "@/types";
import { useMessaging } from "@/context/MessagingContext";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

function readBookingsCache(uid: string): Booking[] {
  try {
    const raw = localStorage.getItem(`klicky:bookings_cache:${uid}`);
    if (!raw) return [];
    return JSON.parse(raw) as Booking[];
  } catch {
    return [];
  }
}

function writeBookingsCache(uid: string, data: Booking[]) {
  try {
    localStorage.setItem(`klicky:bookings_cache:${uid}`, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const { openConversation } = useMessaging();
  const router = useRouter();
  // Khởi tạo ngay từ cache để tránh flash nội dung trống
  const [bookings, setBookings] = useState<Booking[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const userRaw = localStorage.getItem("klicky:user_cache");
      if (userRaw) {
        const u = JSON.parse(userRaw) as { uid: string };
        return readBookingsCache(u.uid);
      }
    } catch {
      /* ignore */
    }
    return [];
  });
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [adminStats, setAdminStats] = useState({
    ongoing: 0,
    completed: 0,
    revenue: 0,
  });
  const [adminStatsLoading, setAdminStatsLoading] = useState(true);
  const [adminStatsError, setAdminStatsError] = useState("");
  const [chatBusyId, setChatBusyId] = useState("");
  const [chatError, setChatError] = useState("");
  const [activeTab, setActiveTab] = useState<"ONGOING" | "COMPLETED">(
    "ONGOING",
  );
  const isArtist = user?.role === "ARTIST";
  const isAdmin = isAdminEmail(user?.email);
  useLoadingProgress(loading || bookingsLoading);
  const refresh = useCallback(async () => {
    if (!user) return;
    setBookingsLoading(true);
    try {
      const results = await getBookingsForUser(
        user.uid,
        isArtist ? "ARTIST" : "CLIENT",
      );
      const withArtistAvatars = await Promise.all(
        results.map(async (booking) => {
          if (booking.artistAvatarUrl || !booking.artistSlug) return booking;
          const artist = await getArtistBySlug(booking.artistSlug);
          return { ...booking, artistAvatarUrl: artist?.avatarUrl ?? "" };
        }),
      );
      setBookings(withArtistAvatars);
      writeBookingsCache(user.uid, withArtistAvatars);
    } finally {
      setBookingsLoading(false);
    }
  }, [user, isArtist]);
  useEffect(() => {
    if (!loading && !user) router.push("/login");
    else refresh();
  }, [loading, user, router, refresh]);
  useEffect(() => {
    if (loading || !user || !isAdmin) return;
    if (!db) {
      setAdminStatsError("Firebase chưa được cấu hình.");
      setAdminStatsLoading(false);
      return;
    }
    let active = true;
    setAdminStatsLoading(true);
    setAdminStatsError("");
    getDocs(collection(db, "bookings"))
      .then((snapshot) => {
        if (!active) return;
        const allBookings = snapshot.docs.map((item) => item.data() as Booking);
        const completed = allBookings.filter(
          (booking) => booking.status === "COMPLETED",
        );
        setAdminStats({
          ongoing: allBookings.filter(
            (booking) => !["COMPLETED", "CANCELLED"].includes(booking.status),
          ).length,
          completed: completed.length,
          revenue: completed.reduce(
            (sum, booking) => sum + (Number(booking.totalAmount) || 0),
            0,
          ),
        });
      })
      .catch((error: unknown) => {
        console.error("Could not load admin booking statistics", error);
        if (active)
          setAdminStatsError(
            "Không tải được thống kê đơn hàng. Hãy kiểm tra quyền đọc bookings trong Firestore Rules.",
          );
      })
      .finally(() => {
        if (active) setAdminStatsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loading, user, isAdmin]);
  async function messageBookingParticipant(booking: Booking) {
    if (!user) return;
    setChatBusyId(booking.id);
    setChatError("");
    try {
      const isCurrentUserArtist = user.uid === booking.artistId;
      const conversationId = await openConversation({
        uid: isCurrentUserArtist ? booking.clientId : booking.artistId,
        name: isCurrentUserArtist ? booking.clientName : booking.artistName,
        role: isCurrentUserArtist ? "CLIENT" : "ARTIST",
        ...(!isCurrentUserArtist ? { roleLabel: "Freelancer" } : {}),
      });
      router.push(`/messages/${conversationId}`);
    } catch (error) {
      setChatError(
        error instanceof Error ? error.message : "Không thể mở tin nhắn.",
      );
    } finally {
      setChatBusyId("");
    }
  }
  if (!loading && !user) return null;
  if (!user) return null; // loading đang chờ nhưng cache chưa có (SSR)
  const ongoingBookings = bookings.filter(
    (item) => !["COMPLETED", "CANCELLED"].includes(item.status),
  );
  const completedBookings = bookings.filter(
    (item) => item.status === "COMPLETED",
  );
  const displayedBookings =
    activeTab === "ONGOING" ? ongoingBookings : completedBookings;

  return (
    <div className="container dashboard-shell">
      <div className="dashboard-top">
        <div>
          <span className="eyebrow">TRANG CÁ NHÂN</span>
          <h1>
            {isArtist
              ? "Your studio"
              : isAdmin
                ? "Trang quản trị"
                : "Đơn đặt hàng của bạn"}
          </h1>
          <p>Xin chào, {user.fullName}! </p>
        </div>
        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
          {isAdmin && (
            <>
              <Link href="/admin" className="button button-secondary">
                Quản lý freelancer
              </Link>
              <Link
                href="/admin/applications"
                className="button button-secondary"
              >
                Phê duyệt hồ sơ
              </Link>
              <Link href="/admin/news" className="button button-secondary">
                Quản lý tin tức
              </Link>
            </>
          )}
          {isArtist && (
            <Link href="/studio" className="button button-secondary">
              Quản lý hồ sơ
            </Link>
          )}
          <Link href="/explore" className="button button-primary">
            {isArtist ? "Xem marketplace" : "Đặt dịch vụ mới"}{" "}
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>
      {isAdmin && (
        <>
          {adminStatsError && (
            <p className="auth-error" role="alert">
              {adminStatsError}
            </p>
          )}
          <section className="dashboard-stats" aria-label="Thống kê đơn hàng">
            <article className="dashboard-stat checkout-panel">
              <div>
                <span>ĐƠN ĐANG THỰC HIỆN</span>
                <strong>{adminStatsLoading ? "—" : adminStats.ongoing}</strong>
              </div>
            </article>
            <article className="dashboard-stat checkout-panel">
              <div>
                <span>ĐƠN ĐÃ HOÀN THÀNH</span>
                <strong>
                  {adminStatsLoading ? "—" : adminStats.completed}
                </strong>
              </div>
            </article>
            <article className="dashboard-stat checkout-panel">
              <div>
                <span>DOANH THU ĐƠN HOÀN TẤT</span>
                <strong>
                  {adminStatsLoading ? "—" : formatPrice(adminStats.revenue)}
                </strong>
              </div>
            </article>
          </section>
        </>
      )}
      {isArtist && (
        <section
          className="dashboard-stats"
          aria-label="Thống kê hoạt động freelancer"
        >
          <article className="dashboard-stat checkout-panel">
            <div>
              <span>ĐƠN ĐÃ HOÀN THÀNH</span>
              <strong>
                {bookingsLoading ? "—" : completedBookings.length}
              </strong>
            </div>
          </article>
          <article className="dashboard-stat checkout-panel">
            <div>
              <span>TỔNG DOANH THU</span>
              <strong>
                {bookingsLoading
                  ? "—"
                  : formatPrice(
                      completedBookings.reduce(
                        (sum, booking) =>
                          sum + (Number(booking.totalAmount) || 0),
                        0,
                      ),
                    )}
              </strong>
            </div>
          </article>
          <article className="dashboard-stat checkout-panel">
            <div>
              <span>DOANH THU THỰC NHẬN (90%)</span>
              <strong>
                {bookingsLoading
                  ? "—"
                  : formatPrice(
                      completedBookings.reduce(
                        (sum, booking) =>
                          sum + (Number(booking.totalAmount) || 0),
                        0,
                      ) * 0.9,
                    )}
              </strong>
            </div>
          </article>
        </section>
      )}
      <div className="dashboard-content">
        <section className="dashboard-panel">
          <div className="dashboard-panel-head">
            <h2>Đơn hàng</h2>
            <div className="dashboard-seg-control" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ONGOING"}
                className={`dashboard-seg-btn ${activeTab === "ONGOING" ? "active" : ""}`}
                onClick={() => setActiveTab("ONGOING")}
              >
                <span>Đang diễn ra</span>
                <span className="dashboard-seg-badge">
                  {ongoingBookings.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "COMPLETED"}
                className={`dashboard-seg-btn ${activeTab === "COMPLETED" ? "active" : ""}`}
                onClick={() => setActiveTab("COMPLETED")}
              >
                <span>Đã hoàn thành</span>
                <span className="dashboard-seg-badge">
                  {completedBookings.length}
                </span>
              </button>
            </div>
          </div>
          {chatError && <p className="dashboard-chat-error">{chatError}</p>}
          {displayedBookings.length === 0 ? (
            <div className="empty-state" style={{ margin: 18 }}>
              <h3>
                {activeTab === "ONGOING"
                  ? "Chưa có lịch hẹn đang diễn ra"
                  : "Chưa có lịch hẹn đã hoàn thành"}
              </h3>
              <p>
                {activeTab === "ONGOING"
                  ? isArtist
                    ? "Các yêu cầu đặt lịch mới sẽ xuất hiện tại đây."
                    : "Những dịch vụ bạn đang đặt sẽ được lưu ở đây."
                  : isArtist
                    ? "Những đơn hàng đã hoàn tất sẽ hiển thị tại đây."
                    : "Các đơn hàng đã hoàn thành của bạn sẽ xuất hiện tại đây."}
              </p>
              {!isArtist && activeTab === "ONGOING" && (
                <Link
                  href="/explore"
                  className="button button-primary button-small"
                >
                  Khám phá freelancer
                </Link>
              )}
            </div>
          ) : (
            displayedBookings.map((booking) => (
              <div className="booking-row" key={booking.id}>
                <div className="booking-row-summary">
                  <div className="booking-row-field">
                    <div className="booking-person">
                      {booking.artistId !== user.uid &&
                      booking.artistAvatarUrl ? (
                        <img src={booking.artistAvatarUrl} alt="" />
                      ) : (
                        <span
                          className="booking-person-placeholder"
                          aria-hidden="true"
                        >
                          <UserRound size={16} />
                        </span>
                      )}
                      <strong>
                        {booking.artistId === user.uid
                          ? booking.clientName
                          : booking.artistName}
                      </strong>
                    </div>
                  </div>
                  <div className="booking-row-field">
                    <div className="booking-row-meta">
                      <strong>{formatDate(booking.bookingDate)}</strong>
                      <span>{formatBookingSlot(booking.bookingSlot)}</span>
                    </div>
                  </div>
                  <div className="booking-row-field booking-row-price">
                    <strong>{formatPrice(booking.totalAmount)}</strong>
                  </div>
                </div>
                <div className="booking-row-actions">
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    disabled={chatBusyId === booking.id}
                    onClick={() => void messageBookingParticipant(booking)}
                  >
                    <MessageCircle size={14} />{" "}
                    {chatBusyId === booking.id ? "Đang mở..." : "Nhắn tin"}
                  </button>
                  <Link
                    href={`/orders/${booking.id}`}
                    className="button button-secondary button-small"
                  >
                    Xem chi tiết đơn hàng <ArrowUpRight size={14} />
                  </Link>
                </div>
              </div>
            ))
          )}
        </section>
        <aside>
          <div className="quick-panel">
            <h3>Truy cập nhanh</h3>
            <Link className="quick-link" href="/explore">
              <span>
                <Plus size={14} style={{ display: "inline", marginRight: 8 }} />
                Khám phá dịch vụ
              </span>
              <ArrowUpRight size={14} />
            </Link>
            {isArtist && (
              <Link className="quick-link" href="/studio">
                <span>
                  <ImageIcon
                    size={14}
                    style={{ display: "inline", marginRight: 8 }}
                  />
                  Hồ sơ freelancer
                </span>
                <ArrowUpRight size={14} />
              </Link>
            )}
            <button
              className="quick-link"
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event("klicky:open-account"))
              }
            >
              <span>
                <Wallet
                  size={14}
                  style={{ display: "inline", marginRight: 8 }}
                />
                Tài khoản
              </span>
              <ArrowUpRight size={14} />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
