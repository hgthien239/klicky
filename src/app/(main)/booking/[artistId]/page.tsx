"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import {
  getArtistBySlug,
  createBooking,
  updateBookingStatus,
} from "@/lib/data";
import { formatDate, formatPrice, slotLabel } from "@/lib/format";
import type { Artist, Booking, BookingSlot } from "@/types";
import VietQRBox from "@/components/VietQRBox";

function localDate(days = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export default function BookingPage() {
  const params = useParams<{ artistId: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [artistLoading, setArtistLoading] = useState(true);
  const [packageId, setPackageId] = useState("");
  const [addons, setAddons] = useState<string[]>([]);
  const [date, setDate] = useState(localDate(1));
  const [slot, setSlot] = useState<BookingSlot>("MORNING");
  const [location, setLocation] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reported, setReported] = useState(false);
  useLoadingProgress(authLoading || artistLoading);
  useEffect(() => {
    if (params.artistId) {
      setArtistLoading(true);
      void getArtistBySlug(params.artistId)
        .then((value) => {
          if (value) {
            setArtist(value);
            setPackageId(value.packages[0]?.id ?? "");
          }
        })
        .finally(() => setArtistLoading(false));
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
  const slots: BookingSlot[] = ["MORNING", "AFTERNOON", "EVENING"];
  const isBusy = (candidate: BookingSlot) =>
    Boolean(artist?.bookedSlots.includes(`${date}_${candidate}`));
  const validDate = date >= localDate(0);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!user) {
      router.push(
        `/login?next=${encodeURIComponent(`/booking/${params.artistId}`)}`,
      );
      return;
    }
    if (!artist || !selectedPackage || !validDate || isBusy(slot)) {
      setError("Kiểm tra lại gói dịch vụ, ngày và khung giờ đã chọn.");
      return;
    }
    if (!phone.trim() || !location.trim()) {
      setError("Vui lòng nhập số điện thoại và địa điểm thực hiện.");
      return;
    }
    setSaving(true);
    try {
      const bookingId = crypto.randomUUID();
      const orderCode = `KLC${String(Date.now()).slice(-6)}`;
      const newBooking: Booking = {
        id: bookingId,
        orderCode,
        clientId: user.uid,
        clientName: user.fullName,
        clientPhone: phone.trim(),
        artistId: artist.uid,
        artistName: artist.stageName,
        artistSlug: artist.slug,
        packageSelected: selectedPackage,
        addonsSelected: selectedAddons,
        bookingDate: date,
        bookingSlot: slot,
        location: location.trim(),
        note: note.trim(),
        totalAmount: total,
        depositAmount: deposit,
        remainingAmount: total - deposit,
        status: "PENDING_DEPOSIT",
        createdAt: new Date().toISOString(),
        workspace: {
          rawFiles: [],
          retouchNotes: "",
          previewFiles: [],
          finalFiles: [],
        },
      };
      await createBooking(newBooking);
      setBooking(newBooking);
    } catch {
      setError("Không thể tạo đơn lúc này. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }
  async function reportPayment() {
    if (!booking) return;
    await updateBookingStatus(booking.id, "DEPOSIT_REPORTED");
    setReported(true);
  }
  if (!artist) return <div className="container" aria-hidden="true" />;
  if (booking)
    return (
      <div className="container">
        <div className="payment-page">
          <Link href={`/artist/${artist.slug}`} className="text-link">
            <ArrowLeft size={15} /> Trở về hồ sơ
          </Link>
          <span className="eyebrow" style={{ display: "block", marginTop: 27 }}>
            BOOKING {booking.orderCode}
          </span>
          <h1>
            {reported ? "Đã ghi nhận thông báo." : "Hoàn tất khoản đặt cọc."}
          </h1>
          <p>
            {reported
              ? "Klicky đã ghi nhận thông báo chuyển khoản. Freelancer sẽ đối soát giao dịch trước khi xác nhận lịch hẹn."
              : "Quét mã VietQR để thanh toán 30% giá trị đơn. Lịch chỉ được xác nhận sau khi giao dịch được đối soát."}
          </p>
          <div className="checkout-panel">
            <div className="summary-line">
              <span>Freelancer</span>
              <strong>{artist.stageName}</strong>
            </div>
            <div className="summary-line">
              <span>Ngày thực hiện</span>
              <strong>
                {formatDate(booking.bookingDate)} ·{" "}
                {slotLabel[booking.bookingSlot]}
              </strong>
            </div>
            <div className="summary-line">
              <span>Gói dịch vụ</span>
              <strong>{booking.packageSelected.name}</strong>
            </div>
            <div className="summary-total">
              <span>Tổng giá trị</span>
              <strong>{formatPrice(booking.totalAmount)}</strong>
            </div>
            <div className="deposit-box">
              <div>
                <span>Đặt cọc 30%</span>
                <strong>{formatPrice(booking.depositAmount)}</strong>
              </div>
              <div>
                <span>Còn lại 70%</span>
                <strong>{formatPrice(booking.remainingAmount)}</strong>
              </div>
            </div>
          </div>
          {!reported ? (
            <VietQRBox
              amount={booking.depositAmount}
              orderCode={booking.orderCode}
              onReported={reportPayment}
              allowUnconfigured={Boolean(user?.uid.startsWith("demo-"))}
              reportedLabel={
                user?.uid.startsWith("demo-")
                  ? "Ghi nhận thanh toán demo"
                  : "Tôi đã chuyển khoản"
              }
            />
          ) : (
            <div className="success-state">
              <div className="success-icon">
                <Check size={26} />
              </div>
              <h2>Thông báo đã được gửi</h2>
              <p>
                Mã đơn {booking.orderCode}. Bạn có thể theo dõi cập nhật trong
                trang quản lý đơn hàng.
              </p>
              <Link href="/dashboard" className="button button-primary">
                Mở quản lý đơn hàng
              </Link>
            </div>
          )}
        </div>
      </div>
    );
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
              <div className="form-field">
                <label>Ngày thực hiện</label>
                <input
                  type="date"
                  min={localDate(0)}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label>Khung giờ</label>
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value as BookingSlot)}
                >
                  {slots.map((item) => (
                    <option key={item} value={item} disabled={isBusy(item)}>
                      {slotLabel[item]}
                      {isBusy(item) ? " · Đã kín" : ""}
                    </option>
                  ))}
                </select>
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
            disabled={saving || !user || !selectedPackage}
          >
            {saving ? "Đang tạo booking..." : "Tiếp tục thanh toán đặt cọc"}{" "}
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
            <ShieldCheck size={16} /> Lịch chỉ được xác nhận sau khi freelancer
            đối soát khoản đặt cọc. Không thanh toán khi thông tin tài khoản
            nhận chưa được xác minh.
          </div>
          <div className="booking-card-line">
            <Clock3 size={15} /> Phản hồi dự kiến trong 24 giờ
          </div>
          <div className="booking-card-line">
            <MapPin size={15} /> {artist.city}
          </div>
        </aside>
      </form>
    </div>
  );
}
