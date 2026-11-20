"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Image as ImageIcon,
  Plus,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import { getBookingsForUser, updateBookingStatus } from "@/lib/data";
import { isAdminEmail } from "@/lib/roles";
import { formatDate, formatPrice, slotLabel, statusLabel } from "@/lib/format";
import type { Booking, BookingStatus } from "@/types";

function statusClass(status: BookingStatus) {
  return ["DEPOSIT_PAID", "COMPLETED", "PREVIEW_READY"].includes(status)
    ? "success"
    : ["PENDING_DEPOSIT", "DEPOSIT_REPORTED", "BALANCE_REPORTED"].includes(
          status,
        )
      ? "wait"
      : "neutral";
}
export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const isArtist = user?.role === "ARTIST";
  const isAdmin = isAdminEmail(user?.email);
  useLoadingProgress(loading || bookingsLoading);
  const refresh = useCallback(async () => {
    if (!user) return;
    setBookingsLoading(true);
    try {
      setBookings(
        await getBookingsForUser(user.uid, isArtist ? "ARTIST" : "CLIENT"),
      );
    } finally {
      setBookingsLoading(false);
    }
  }, [user, isArtist]);
  useEffect(() => {
    if (!loading && !user) router.push("/login");
    else refresh();
  }, [loading, user, router, refresh]);
  async function updateStatus(id: string, status: BookingStatus) {
    setBusyId(id);
    try {
      await updateBookingStatus(id, status);
      await refresh();
    } finally {
      setBusyId("");
    }
  }
  if (loading || !user) return null;
  const pending = bookings.filter(
    (item) => !["COMPLETED", "CANCELLED"].includes(item.status),
  ).length;
  const total = bookings.reduce((sum, item) => sum + item.totalAmount, 0);
  return (
    <div className="container dashboard-shell">
      <div className="dashboard-top">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h1>{isArtist ? "Your studio" : "Your bookings"}</h1>
          <p>Xin chào, {user.fullName}! </p>
        </div>
        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
          {isAdmin && (
            <>
              <Link href="/admin" className="button button-secondary">
                Quản lý freelancer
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
      <div className="dashboard-stats">
        <div className="dashboard-stat">
          <span>{isArtist ? "Đơn đang xử lý" : "Lịch đang diễn ra"}</span>
          <strong>{pending.toString().padStart(2, "0")}</strong>
        </div>
        <div className="dashboard-stat">
          <span>
            {isArtist ? "Tổng giá trị booking" : "Tổng giá trị dịch vụ"}
          </span>
          <strong style={{ fontSize: 20 }}>{formatPrice(total)}</strong>
        </div>
        <div className="dashboard-stat">
          <span>{isArtist ? "Đơn đã hoàn tất" : "Đơn hoàn tất"}</span>
          <strong>
            {bookings
              .filter((item) => item.status === "COMPLETED")
              .length.toString()
              .padStart(2, "0")}
          </strong>
        </div>
      </div>
      <div className="dashboard-content">
        <section className="dashboard-panel">
          <div className="dashboard-panel-head">
            <h2>{isArtist ? "Booking requests" : "Lịch hẹn của bạn"}</h2>
            <span>{bookings.length} đơn</span>
          </div>
          {bookings.length === 0 ? (
            <div className="empty-state" style={{ margin: 18 }}>
              <h3>Chưa có lịch hẹn</h3>
              <p>
                {isArtist
                  ? "Các yêu cầu đặt lịch mới sẽ xuất hiện tại đây."
                  : "Những dịch vụ bạn đặt sẽ được lưu ở đây."}
              </p>
              {!isArtist && (
                <Link
                  href="/explore"
                  className="button button-primary button-small"
                >
                  Khám phá freelancer
                </Link>
              )}
            </div>
          ) : (
            bookings.map((booking) => (
              <div className="booking-row" key={booking.id}>
                <div className="booking-person">
                  <img
                    src={`https://images.unsplash.com/photo-${isArtist ? "1500648767791-00dcc994a43e" : "1524504388940-b1c1722653e1"}?w=100&auto=format&fit=crop&q=80`}
                    alt=""
                  />
                  <div>
                    <strong>
                      {isArtist ? booking.clientName : booking.artistName}
                    </strong>
                    <span>{booking.orderCode}</span>
                  </div>
                </div>
                <div className="booking-row-meta">
                  <strong
                    style={{
                      display: "block",
                      color: "var(--ink)",
                      fontSize: 10,
                    }}
                  >
                    {formatDate(booking.bookingDate)}
                  </strong>
                  {slotLabel[booking.bookingSlot]}
                </div>
                <div className="booking-row-meta hide-tablet">
                  <strong
                    style={{
                      display: "block",
                      color: "var(--ink)",
                      fontSize: 10,
                    }}
                  >
                    {formatPrice(booking.totalAmount)}
                  </strong>
                  {booking.packageSelected.name}
                </div>
                <div className="booking-row-actions">
                  <span
                    className={`status-pill ${statusClass(booking.status)}`}
                  >
                    {statusLabel[booking.status]}
                  </span>
                  {booking.status === "DEPOSIT_REPORTED" && isArtist && (
                    <button
                      disabled={busyId === booking.id}
                      onClick={() => updateStatus(booking.id, "DEPOSIT_PAID")}
                    >
                      {" "}
                      <Check size={12} /> Xác nhận cọc
                    </button>
                  )}
                  {booking.status === "BALANCE_REPORTED" && isArtist && (
                    <button
                      disabled={busyId === booking.id}
                      onClick={() => updateStatus(booking.id, "COMPLETED")}
                    >
                      {" "}
                      <Check size={12} /> Xác nhận tất toán
                    </button>
                  )}
                  {["DEPOSIT_PAID", "PREVIEW_READY", "COMPLETED"].includes(
                    booking.status,
                  ) && (
                    <Link href={`/workspace/${booking.id}`}>
                      Digital Workspace <ArrowUpRight size={12} />
                    </Link>
                  )}
                  {booking.status === "PENDING_DEPOSIT" && (
                    <span style={{ fontSize: 9, color: "var(--muted)" }}>
                      Chờ thanh toán
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
        <aside>
          <div className="quick-panel">
            <h3>Quick access</h3>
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
