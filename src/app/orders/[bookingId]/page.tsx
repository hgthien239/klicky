"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import { useMessaging } from "@/context/MessagingContext";
import { getBookingById, updateBookingStatus } from "@/lib/data";
import { formatBookingSlot } from "@/lib/availability";
import { formatDate, formatPrice, statusLabel } from "@/lib/format";
import PaymentModal from "@/components/PaymentModal";
import type { Booking } from "@/types";

export default function OrderDetailsPage() {
  const params = useParams<{ bookingId: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { openConversation } = useMessaging();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [completingPayment, setCompletingPayment] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  useLoadingProgress(authLoading || loading);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(
        `/login?redirect=${encodeURIComponent(`/orders/${params.bookingId}`)}`,
      );
      return;
    }
    void getBookingById(params.bookingId)
      .then((result) => {
        if (
          !result ||
          (result.clientId !== user.uid && result.artistId !== user.uid)
        ) {
          setError(
            "Không tìm thấy đơn hàng hoặc bạn không có quyền xem đơn này.",
          );
          return;
        }
        setBooking(result);
      })
      .catch(() => setError("Không thể tải thông tin đơn hàng."))
      .finally(() => setLoading(false));
  }, [authLoading, user, params.bookingId, router]);

  async function messageOtherParty() {
    if (!booking || !user) return;
    setChatBusy(true);
    setError("");
    try {
      const isArtist = user.uid === booking.artistId;
      const conversationId = await openConversation({
        uid: isArtist ? booking.clientId : booking.artistId,
        name: isArtist ? booking.clientName : booking.artistName,
        role: isArtist ? "CLIENT" : "ARTIST",
        ...(isArtist ? {} : { roleLabel: "Freelancer" }),
      });
      router.push(`/messages/${conversationId}`);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Không thể mở tin nhắn.",
      );
    } finally {
      setChatBusy(false);
    }
  }

  async function handleCompleteRemainingPayment() {
    if (!booking) return;
    setCompletingPayment(true);
    setError("");
    try {
      await updateBookingStatus(booking.id, "COMPLETED");
      setBooking((prev) => (prev ? { ...prev, status: "COMPLETED" } : null));
      setShowPaymentModal(false);
      setSuccessMessage("Thanh toán thành công! Đơn hàng đã được hoàn tất.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Không thể hoàn tất thanh toán lúc này. Vui lòng thử lại.",
      );
    } finally {
      setCompletingPayment(false);
    }
  }

  if (authLoading || loading || !user) return null;
  if (!booking) {
    return (
      <div className="container order-details-page">
        <Link href="/dashboard" className="text-link">
          <ArrowLeft size={14} /> Dashboard
        </Link>
        <div className="auth-error order-details-error">
          {error || "Không tìm thấy đơn hàng."}
        </div>
      </div>
    );
  }

  const isCompleted = booking.status === "COMPLETED";
  const isDepositPaid =
    isCompleted ||
    !["PENDING_DEPOSIT", "DEPOSIT_REPORTED"].includes(booking.status);
  const isArtist = user.uid === booking.artistId;

  return (
    <div className="container order-details-page">
      <Link href="/dashboard" className="text-link">
        <ArrowLeft size={14} /> Trở lại
      </Link>
      <header className="order-details-heading">
        <div>
          <span className="eyebrow">CHI TIẾT ĐƠN HÀNG</span>
          <h1>{booking.orderCode}</h1>
          <p>Đặt ngày {formatDate(booking.createdAt.slice(0, 10))}</p>
        </div>
        <button
          className="button button-secondary"
          onClick={() => void messageOtherParty()}
          disabled={chatBusy}
        >
          <MessageCircle size={16} /> {chatBusy ? "Đang mở..." : "Nhắn tin"}
        </button>
      </header>

      {successMessage && (
        <div className="order-success-banner">
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
        </div>
      )}

      {error && <div className="auth-error order-details-error">{error}</div>}
      <div className="order-details-layout">
        <main className="order-details-main">
          <section className="checkout-panel">
            <h2>Thông tin lịch hẹn</h2>
            <div className="order-detail-line">
              <span>Freelancer</span>
              <strong>{booking.artistName}</strong>
            </div>
            <div className="order-detail-line">
              <span>Khách hàng</span>
              <strong>{booking.clientName}</strong>
            </div>
            <div className="order-detail-line">
              <span>Ngày và giờ</span>
              <strong>
                {formatDate(booking.bookingDate)} ·{" "}
                {formatBookingSlot(booking.bookingSlot)}
              </strong>
            </div>
            <div className="order-detail-line">
              <span>Địa điểm</span>
              <strong>{booking.location}</strong>
            </div>
            <div className="order-detail-line">
              <span>Điện thoại</span>
              <strong>{booking.clientPhone}</strong>
            </div>
            {booking.note && (
              <div className="order-detail-note">
                <span>Ghi chú</span>
                <p>{booking.note}</p>
              </div>
            )}
          </section>
          <section className="checkout-panel">
            <h2>Gói dịch vụ</h2>
            <div className="order-detail-line">
              <span>{booking.packageSelected.name}</span>
              <strong>{formatPrice(booking.packageSelected.price)}</strong>
            </div>
            {booking.addonsSelected.map((addon) => (
              <div className="order-detail-line" key={addon.id}>
                <span>{addon.name}</span>
                <strong>{formatPrice(addon.price)}</strong>
              </div>
            ))}
            <div className="order-detail-line">
              <span>Tổng cộng</span>
              <strong>{formatPrice(booking.totalAmount)}</strong>
            </div>
          </section>
        </main>
        <aside className="order-details-payment checkout-panel">
          <h2>Thanh toán</h2>
          {isCompleted ? (
            <div className="order-payment-status paid">
              <CheckCircle2 size={17} />
              <div>
                <strong>Đã hoàn tất thanh toán</strong>
                <span>Đã thanh toán đủ 100%</span>
              </div>
            </div>
          ) : (
            <div
              className={`order-payment-status ${isDepositPaid ? "paid" : "pending"}`}
            >
              {isDepositPaid ? (
                <CheckCircle2 size={17} />
              ) : (
                <ShieldCheck size={17} />
              )}
              <div>
                <strong>
                  {isDepositPaid
                    ? "Đã thanh toán đặt cọc"
                    : statusLabel[booking.status]}
                </strong>
                <span>Đặt cọc 30%</span>
              </div>
            </div>
          )}
          <div className="order-detail-line">
            <span>Đặt cọc (30%)</span>
            <strong>{formatPrice(booking.depositAmount)}</strong>
          </div>
          <div className="order-detail-line">
            <span>Còn lại (70%)</span>
            <strong>{formatPrice(booking.remainingAmount)}</strong>
          </div>
          <div className="order-detail-line">
            <span>Tổng cộng</span>
            <strong>{formatPrice(booking.totalAmount)}</strong>
          </div>
          <div className="order-detail-line">
            <span>Trạng thái đơn</span>
            <strong>{statusLabel[booking.status] ?? "Đang xử lý"}</strong>
          </div>

          {!isArtist && !isCompleted && user.uid === booking.clientId && (
            <div className="order-balance-payment-box">
              <button
                type="button"
                className="button button-primary order-complete-payment-button"
                onClick={() => setShowPaymentModal(true)}
              >
                <CreditCard size={16} /> Hoàn tất thanh toán
              </button>
            </div>
          )}
        </aside>
      </div>

      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        title="Hoàn tất thanh toán (70%)"
        orderCode={booking.orderCode}
        amount={booking.remainingAmount}
        totalAmount={booking.totalAmount}
        paymentType="BALANCE"
        orderDetails={{
          artistName: booking.artistName,
          packageName: booking.packageSelected.name,
          addons: booking.addonsSelected.map((addon) => addon.name),
          bookingDate: formatDate(booking.bookingDate),
          bookingSlot: formatBookingSlot(booking.bookingSlot),
          location: booking.location,
        }}
        onConfirmPayment={handleCompleteRemainingPayment}
        isConfirming={completingPayment}
      />
    </div>
  );
}
