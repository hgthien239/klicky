"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import {
  getArtistBySlug,
  subscribeArtistBySlug,
  createBooking,
} from "@/lib/data";
import { formatPrice, formatDate } from "@/lib/format";
import type { Artist, Booking, BookingSlot } from "@/types";
import AvailabilityCalendarPicker from "@/components/AvailabilityCalendarPicker";
import PaymentModal from "@/components/PaymentModal";
import { formatBookingSlot, getOpenSlots, localDateKey } from "@/lib/availability";

function localDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function firstOpenDate(artist: Artist) {
  for (let offset = 0; offset < 180; offset += 1) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const key = localDateKey(date);
    if (getOpenSlots(artist, key).length) return key;
  }
  return "";
}
export default function BookingPage() {
  const params = useParams<{ artistId: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [artistLoading, setArtistLoading] = useState(true);
  const [packageId, setPackageId] = useState("");
  const [addons, setAddons] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<BookingSlot>("");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingBookingId, setPendingBookingId] = useState("");
  const [pendingOrderCode, setPendingOrderCode] = useState("");
  useLoadingProgress(authLoading || artistLoading);
  useEffect(() => {
    if (params.artistId) {
      setArtistLoading(true);
      void getArtistBySlug(params.artistId)
        .then((value) => {
          if (value) {
            setArtist(value);
            setPackageId(value.packages[0]?.id ?? "");
            const searchParams = new URLSearchParams(window.location.search);
            const requestedDate = searchParams.get("date") ?? "";
            const chosenDate = getOpenSlots(value, requestedDate).length
              ? requestedDate
              : firstOpenDate(value);
            setDate(chosenDate);
            const requestedSlot = searchParams.get("slot") ?? "";
            const chosenSlots = getOpenSlots(value, chosenDate);
            setSlot(
              chosenSlots.includes(requestedSlot)
                ? requestedSlot
                : (chosenSlots[0] ?? ""),
            );
          }
        })
        .finally(() => setArtistLoading(false));
      return subscribeArtistBySlug(params.artistId, (value) => {
        if (!value) return;
        setArtist(value);
        setDate((current) => {
          return getOpenSlots(value, current).length
            ? current
            : firstOpenDate(value);
        });
      });
    }
  }, [params.artistId]);
  useEffect(() => {
    if (user?.phone) setPhone(user.phone);
  }, [user]);
  const selectedPackage = artist?.packages.find(
    (item) => item.id === packageId,
  );
  const selectedAddons =
    artist?.addons.filter((item) => addons.includes(item.id)) ?? [];
  const total =
    (selectedPackage?.price ?? 0) +
    selectedAddons.reduce((sum, item) => sum + item.price, 0);
  const deposit = Math.round(total * 0.3);
  const availableSlots = artist && date ? getOpenSlots(artist, date) : [];
  const validDate = date >= localDate(0);
  useEffect(() => {
    if (!availableSlots.includes(slot)) setSlot(availableSlots[0] ?? "");
  }, [availableSlots.join(","), date]);
  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/booking/${params.artistId}`)}`,
      );
      return;
    }
    if (
      !artist ||
      !selectedPackage ||
      !validDate ||
      !availableSlots.includes(slot)
    ) {
      setError("Kiểm tra lại gói dịch vụ, ngày và khung giờ đã chọn.");
      return;
    }
    if (!phone.trim() || !location.trim()) {
      setError("Vui lòng nhập số điện thoại và địa điểm thực hiện.");
      return;
    }

    const bookingId = pendingBookingId || crypto.randomUUID();
    const orderCode = pendingOrderCode || `KLC${String(Date.now()).slice(-6)}`;
    setPendingBookingId(bookingId);
    setPendingOrderCode(orderCode);
    setShowPaymentModal(true);
  }

  async function handleConfirmDepositPayment() {
    if (!user || !artist || !selectedPackage) return;
    setSaving(true);
    setError("");
    try {
      const bookingId = pendingBookingId || crypto.randomUUID();
      const orderCode =
        pendingOrderCode || `KLC${String(Date.now()).slice(-6)}`;
      const newBooking: Booking = {
        id: bookingId,
        orderCode,
        clientId: user.uid,
        clientName: user.fullName,
        clientPhone: phone.trim(),
        artistId: artist.uid,
        artistName: artist.stageName,
        artistSlug: artist.slug,
        artistAvatarUrl: artist.avatarUrl,
        packageSelected: selectedPackage,
        addonsSelected: selectedAddons,
        bookingDate: date,
        bookingSlot: slot,
        location: location.trim(),
        note: note.trim(),
        totalAmount: total,
        depositAmount: deposit,
        remainingAmount: total - deposit,
        status: "DEPOSIT_PAID",
        createdAt: new Date().toISOString(),
      };
      await createBooking(newBooking);
      setShowPaymentModal(false);
      router.push(`/orders/${bookingId}`);
    } catch {
      setError("Không thể tạo đơn lúc này. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }
  if (!artist) return <div className="container" aria-hidden="true" />;
  return (
    <div className="container">
      <div className="page-hero">
        <Link href={`/artist/${artist.slug}`} className="text-link">
          <ArrowLeft size={15} /> {artist.stageName}
        </Link>
        <h1>Đặt lịch hẹn nghệ sĩ của bạn</h1>
      </div>
      {!authLoading && !user && (
        <div className="alert-banner">
          <ShieldCheck size={17} /> Bạn cần đăng nhập để tạo booking.{" "}
          <Link
            href={`/login?next=${encodeURIComponent(`/booking/${artist.slug}`)}`}
            className="text-link"
          >
            Đăng nhập <ArrowLeft size={13} />
          </Link>
        </div>
      )}
      <form className="checkout-layout" onSubmit={submit}>
        <div>
          <section className="checkout-panel">
            <div className="step-kicker">
              <span>01</span>
            </div>
            <h2>Chọn gói dịch vụ</h2>
            <div className="package-choice-list">
              {artist.packages.map((item) => (
                <div
                  className={`package-choice ${packageId === item.id ? "selected" : ""}`}
                  key={item.id}
                  onClick={() => setPackageId(item.id)}
                  role="radio"
                  aria-checked={packageId === item.id}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && setPackageId(item.id)}
                >
                  <span className="choice-radio" />
                  <span className="package-choice-content">
                    <strong>{item.name}</strong>
                    <span>{item.description}</span>
                  </span>
                  <strong>{formatPrice(item.price)}</strong>
                </div>
              ))}
            </div>
          </section>
          {artist.addons.length > 0 && (
            <section className="checkout-panel">
              <div className="step-kicker">
                <span>02</span>
                <small>MAKE IT YOURS</small>
              </div>
              <h2>Dịch vụ bổ sung</h2>
              <div className="addon-list">
                {artist.addons.map((item) => (
                  <label className="addon-item" key={item.id}>
                    <input
                      type="checkbox"
                      checked={addons.includes(item.id)}
                      onChange={(e) =>
                        setAddons(
                          e.target.checked
                            ? [...addons, item.id]
                            : addons.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <span>{item.name}</span>
                    <strong>+ {formatPrice(item.price)}</strong>
                  </label>
                ))}
              </div>
            </section>
          )}
          <section className="checkout-panel">
            <div className="step-kicker">
              <span>0{artist.addons.length ? 3 : 2}</span>
            </div>
            <h2>Thời gian và địa điểm</h2>
            <div className="form-grid">
              <div className="form-field full">
                <label>Ngày và khung giờ thực hiện</label>
                <AvailabilityCalendarPicker
                  artist={artist}
                  selectedDate={date}
                  selectedSlot={slot}
                  onDateChange={setDate}
                  onSlotChange={setSlot}
                />
              </div>
              <div className="form-field full">
                <label>Địa điểm thực hiện</label>
                <input
                  placeholder="Địa chỉ hoặc địa điểm dự kiến"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label>Số điện thoại liên hệ</label>
                <input
                  inputMode="tel"
                  placeholder="09xx xxx xxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label>Người đặt</label>
                <input value={user?.fullName ?? "Chưa đăng nhập"} readOnly />
              </div>
              <div className="form-field full">
                <label>Ghi chú cho freelancer</label>
                <textarea
                  placeholder="Concept, yêu cầu, moodboard hoặc lưu ý khác..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>
          </section>
          {error && (
            <div className="auth-error" style={{ marginBottom: 14 }}>
              {error}
            </div>
          )}
          <button
            className="button button-primary"
            type="submit"
            disabled={
              saving ||
              !user ||
              !selectedPackage ||
              !availableSlots.includes(slot)
            }
          >
            {saving ? "Đang xử lý..." : "Tiến hành thanh toán tiền cọc"}{" "}
            <ArrowLeft size={15} style={{ transform: "rotate(180deg)" }} />
          </button>
        </div>
        <aside className="summary-panel">
          <h2>Booking summary</h2>
          <div className="summary-artist">
            <img
              src={
                artist.avatarUrl ||
                "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80"
              }
              alt=""
            />
            <div>
              <strong>{artist.stageName}</strong>
              <span>
                {artist.district}, {artist.city}
              </span>
            </div>
          </div>
          <div className="summary-line">
            <span>{selectedPackage?.name ?? "Chưa chọn gói"}</span>
            <strong>{formatPrice(selectedPackage?.price ?? 0)}</strong>
          </div>
          {selectedAddons.map((item) => (
            <div className="summary-line" key={item.id}>
              <span>{item.name}</span>
              <strong>{formatPrice(item.price)}</strong>
            </div>
          ))}
          <div className="summary-total">
            <span>Tổng cộng</span>
            <strong>{formatPrice(total)}</strong>
          </div>
          <div className="deposit-box">
            <div>
              <span>Đặt cọc 30%</span>
              <strong>{formatPrice(deposit)}</strong>
            </div>
            <div>
              <span>Còn lại 70%</span>
              <strong>{formatPrice(total - deposit)}</strong>
            </div>
          </div>
          <div className="notice">
            <ShieldCheck size={16} /> Bước 1: Quét mã VietQR thanh toán đặt cọc
            30%. Sau khi bạn xác nhận đã chuyển khoản thành công, đơn hàng sẽ
            được tạo và chuyển sang trang chi tiết đơn.
          </div>
          <div className="booking-card-line">
            <Clock3 size={15} /> Phản hồi dự kiến trong 24 giờ
          </div>
          <div className="booking-card-line">
            <MapPin size={15} /> {artist.city}
          </div>
        </aside>
      </form>

      {selectedPackage && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          title="Thanh toán tiền đặt cọc (30%)"
          orderCode={pendingOrderCode}
          amount={deposit}
          totalAmount={total}
          paymentType="DEPOSIT"
          orderDetails={{
            artistName: artist.stageName,
            packageName: selectedPackage.name,
            addons: selectedAddons.map((item) => item.name),
            bookingDate: date ? formatDate(date) : undefined,
            bookingSlot: slot ? formatBookingSlot(slot) : undefined,
            location: location.trim(),
          }}
          onConfirmPayment={handleConfirmDepositPayment}
          isConfirming={saving}
        />
      )}
    </div>
  );
}
