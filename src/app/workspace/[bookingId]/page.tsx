"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileImage,
  ImagePlus,
  LockKeyhole,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import {
  getBookingById,
  updateBookingStatus,
  updateBookingWorkspace,
  uploadWorkspaceFile,
} from "@/lib/data";
import { formatDate, formatPrice, slotLabel, statusLabel } from "@/lib/format";
import type { Booking, BookingStatus } from "@/types";
import VietQRBox from "@/components/VietQRBox";

export default function WorkspacePage() {
  const params = useParams<{ bookingId: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [bookingLoading, setBookingLoading] = useState(true);
  const [retouchNotes, setRetouchNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showBalanceQR, setShowBalanceQR] = useState(false);
  useLoadingProgress(loading || bookingLoading);
  const isArtist = Boolean(user && booking && user.uid === booking.artistId);
  const canAccess = Boolean(
    user &&
    booking &&
    (user.uid === booking.clientId || user.uid === booking.artistId),
  );
  const refresh = useCallback(async () => {
    if (!params.bookingId) {
      setBookingLoading(false);
      return;
    }
    setBookingLoading(true);
    try {
      const value = await getBookingById(params.bookingId);
      setBooking(value);
      setRetouchNotes(value?.workspace.retouchNotes ?? "");
    } finally {
      setBookingLoading(false);
    }
  }, [params.bookingId]);
  useEffect(() => {
    if (!loading && !user) router.push("/login");
    else refresh();
  }, [loading, user, router, refresh]);

  async function onFiles(files: FileList | null, folder: "raw" | "final") {
    if (!files || !booking) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const selected = Array.from(files).slice(0, 12);
      const added: string[] = [];
      const previews: string[] = [];
      for (const file of selected) {
        if (!file.type.startsWith("image/"))
          throw new Error(`${file.name}: chỉ chấp nhận tệp ảnh.`);
        if (file.size > 15 * 1024 * 1024)
          throw new Error(`${file.name}: dung lượng tối đa 15 MB.`);
        const originalUrl = await uploadWorkspaceFile(booking.id, file, folder);
        added.push(originalUrl);
        if (folder === "final") {
          const form = new FormData();
          form.append("file", file);
          const response = await fetch("/api/watermark", {
            method: "POST",
            body: form,
          });
          if (!response.ok)
            throw new Error("Không thể tạo ảnh preview có watermark.");
          const previewBlob = await response.blob();
          const previewFile = new File(
            [previewBlob],
            `preview-${file.name.replace(/\.[^.]+$/, "")}.jpg`,
            { type: "image/jpeg" },
          );
          previews.push(
            await uploadWorkspaceFile(booking.id, previewFile, "preview"),
          );
        }
      }
      const workspace = {
        ...booking.workspace,
        rawFiles:
          folder === "raw"
            ? [...booking.workspace.rawFiles, ...added]
            : booking.workspace.rawFiles,
        finalFiles:
          folder === "final"
            ? [...booking.workspace.finalFiles, ...added]
            : booking.workspace.finalFiles,
        previewFiles:
          folder === "final"
            ? [...booking.workspace.previewFiles, ...previews]
            : booking.workspace.previewFiles,
        retouchNotes,
      };
      await updateBookingWorkspace(booking.id, workspace);
      if (folder === "final")
        await updateBookingStatus(booking.id, "PREVIEW_READY");
      await refresh();
      setSuccess(
        folder === "raw"
          ? "Đã tải ảnh gốc lên workspace."
          : "Đã tải ảnh hoàn chỉnh và tạo preview có watermark.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải tệp lên.");
    } finally {
      setBusy(false);
    }
  }
  async function saveNotes() {
    if (!booking) return;
    setBusy(true);
    try {
      await updateBookingWorkspace(booking.id, {
        ...booking.workspace,
        retouchNotes,
      });
      await refresh();
      setSuccess("Đã lưu ghi chú chỉnh sửa.");
    } catch {
      setError("Không thể lưu ghi chú.");
    } finally {
      setBusy(false);
    }
  }
  async function changeStatus(status: BookingStatus) {
    if (!booking) return;
    setBusy(true);
    try {
      await updateBookingStatus(booking.id, status);
      await refresh();
    } catch {
      setError("Không thể cập nhật trạng thái.");
    } finally {
      setBusy(false);
    }
  }
  if (loading || !user || !booking) return null;
  if (!canAccess)
    return (
      <div className="container" style={{ padding: "100px 0" }}>
        <div className="empty-state">
          <LockKeyhole size={25} />
          <h3>Không có quyền truy cập</h3>
          <p>
            Workspace chỉ dành cho khách hàng và freelancer của đơn hàng này.
          </p>
          <Link
            href="/dashboard"
            className="button button-primary button-small"
          >
            Quay lại dashboard
          </Link>
        </div>
      </div>
    );
  const isClient = user.uid === booking.clientId;
  const completed = booking.status === "COMPLETED";
  return (
    <div className="container workspace-shell">
      <div className="workspace-heading">
        <div>
          <Link href="/dashboard" className="text-link">
            <ArrowLeft size={14} /> Dashboard
          </Link>
          <span className="eyebrow" style={{ display: "block", marginTop: 16 }}>
            DIGITAL WORKSPACE / {booking.orderCode}
          </span>
          <h1>{booking.artistName}</h1>
          <p>
            {booking.packageSelected.name} · {formatDate(booking.bookingDate)} ·{" "}
            {slotLabel[booking.bookingSlot]}
          </p>
        </div>
        <span className={`status-pill ${completed ? "success" : "wait"}`}>
          {statusLabel[booking.status]}
        </span>
      </div>
      {error && (
        <div className="auth-error" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}
      {success && (
        <div className="toast-inline" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={15} />
          {success}
        </div>
      )}
      <div className="workspace-grid">
        <div>
          {isClient && (
            <section className="workspace-panel">
              <h2>01 / Reference files</h2>
              <p>Tải ảnh gốc và ghi chú những chi tiết cần chỉnh sửa.</p>
              {booking.workspace.rawFiles.length > 0 && (
                <div className="file-grid">
                  {booking.workspace.rawFiles.map((url, index) => (
                    <a
                      className="file-thumb"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${url}-${index}`}
                    >
                      <img src={url} alt={`Ảnh gốc ${index + 1}`} />
                      <span>ORIGINAL {index + 1}</span>
                    </a>
                  ))}
                </div>
              )}
              {!completed && (
                <label className="upload-zone" style={{ marginTop: 14 }}>
                  <UploadCloud size={24} />
                  <strong>{busy ? "Đang tải lên..." : "Thêm ảnh gốc"}</strong>
                  <span>JPG, PNG, WEBP · tối đa 15 MB mỗi ảnh</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={
                      busy ||
                      !["DEPOSIT_PAID", "PREVIEW_READY"].includes(
                        booking.status,
                      )
                    }
                    onChange={(e) => onFiles(e.target.files, "raw")}
                  />
                </label>
              )}
              {booking.status === "PENDING_DEPOSIT" && (
                <div className="alert-banner">
                  <ShieldCheck size={16} /> Hoàn tất đặt cọc và chờ freelancer
                  xác nhận trước khi tải ảnh gốc.
                </div>
              )}
            </section>
          )}
          {isArtist && (
            <section className="workspace-panel">
              <h2>01 / Client brief</h2>
              <p>Thông tin buổi chụp và yêu cầu hậu kỳ từ khách hàng.</p>
              <div className="summary-line">
                <span>Khách hàng</span>
                <strong>{booking.clientName}</strong>
              </div>
              <div className="summary-line">
                <span>Điện thoại</span>
                <strong>{booking.clientPhone}</strong>
              </div>
              <div className="summary-line">
                <span>Địa điểm</span>
                <strong>{booking.location}</strong>
              </div>
              <div className="notice">
                <FileImage size={16} />
                {booking.note || "Khách hàng chưa gửi ghi chú riêng."}
              </div>
              {booking.workspace.rawFiles.length > 0 && (
                <div className="file-grid">
                  {booking.workspace.rawFiles.map((url, index) => (
                    <a
                      className="file-thumb"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${url}-${index}`}
                    >
                      <img src={url} alt={`Ảnh gốc ${index + 1}`} />
                      <span>RAW {index + 1}</span>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}
          {isArtist && (
            <section className="workspace-panel">
              <h2>02 / Retouch notes</h2>
              <p>Ghi chú nội bộ hoặc cập nhật hướng xử lý ảnh.</p>
              <div className="form-field">
                <textarea
                  value={retouchNotes}
                  onChange={(e) => setRetouchNotes(e.target.value)}
                  placeholder="Ghi chú về màu sắc, retouch, tiến độ..."
                />
              </div>
              <button
                className="button button-secondary button-small"
                style={{ marginTop: 12 }}
                onClick={saveNotes}
                disabled={busy}
              >
                Lưu ghi chú
              </button>
            </section>
          )}
          {isArtist && (
            <section className="workspace-panel">
              <h2>03 / Final delivery</h2>
              <p>
                Tải ảnh hoàn chỉnh. Klicky tạo bản preview gắn watermark để
                khách hàng duyệt trước.
              </p>
              {booking.workspace.finalFiles.length > 0 && (
                <div className="file-grid">
                  {booking.workspace.finalFiles.map((url, index) => (
                    <a
                      className="file-thumb"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${url}-${index}`}
                    >
                      <img src={url} alt={`Ảnh hoàn chỉnh ${index + 1}`} />
                      <span>FINAL {index + 1}</span>
                    </a>
                  ))}
                </div>
              )}
              {!completed && (
                <label className="upload-zone" style={{ marginTop: 14 }}>
                  <ImagePlus size={24} />
                  <strong>
                    {busy ? "Đang xử lý ảnh..." : "Tải ảnh hoàn chỉnh"}
                  </strong>
                  <span>
                    Ảnh gốc được giữ riêng; preview sẽ có watermark KLICKY
                    PREVIEW.
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={
                      busy ||
                      !["DEPOSIT_PAID", "PREVIEW_READY"].includes(
                        booking.status,
                      )
                    }
                    onChange={(e) => onFiles(e.target.files, "final")}
                  />
                </label>
              )}
            </section>
          )}
          {isClient && booking.workspace.previewFiles.length > 0 && (
            <section className="workspace-panel">
              <h2>02 / Preview gallery</h2>
              <p>
                Ảnh xem trước có watermark. Sau khi duyệt và tất toán, bản gốc
                sẽ được mở khóa.
              </p>
              <div className="file-grid">
                {booking.workspace.previewFiles.map((url, index) => (
                  <a
                    className="file-thumb"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    key={`${url}-${index}`}
                  >
                    <img src={url} alt={`Preview ${index + 1}`} />
                    <span>PREVIEW {index + 1}</span>
                  </a>
                ))}
              </div>
            </section>
          )}
          {isClient && booking.status === "PREVIEW_READY" && (
            <section className="workspace-panel">
              <h2>03 / Approve delivery</h2>
              <p>Kiểm tra bản xem trước trước khi thanh toán 70% còn lại.</p>
              <div className="summary-total">
                <span>Còn lại</span>
                <strong>{formatPrice(booking.remainingAmount)}</strong>
              </div>
              <button
                className="button button-primary button-full"
                style={{ marginTop: 15 }}
                onClick={() => setShowBalanceQR(true)}
                disabled={busy}
              >
                Duyệt ảnh & tiếp tục thanh toán 70%
              </button>
            </section>
          )}
          {isClient && booking.status === "PREVIEW_READY" && showBalanceQR && (
            <section className="workspace-panel">
              <h2>04 / Balance payment</h2>
              <p>
                Quét mã VietQR để thanh toán 70% còn lại. Đơn chỉ được hoàn tất
                sau khi đối soát giao dịch.
              </p>
              <VietQRBox
                amount={booking.remainingAmount}
                orderCode={`${booking.orderCode}-70`}
                reportedLabel={
                  user.uid.startsWith("demo-")
                    ? "Ghi nhận thanh toán demo 70%"
                    : "Tôi đã chuyển khoản 70%"
                }
                allowUnconfigured={user.uid.startsWith("demo-")}
                onReported={async () => {
                  await changeStatus("BALANCE_REPORTED");
                }}
              />
            </section>
          )}
          {isClient && booking.status === "BALANCE_REPORTED" && (
            <section className="workspace-panel">
              <h2>04 / Balance payment</h2>
              <div className="alert-banner">
                <ShieldCheck size={16} /> Đã ghi nhận thông báo thanh toán 70%.
                Freelancer sẽ đối soát giao dịch trước khi mở khóa ảnh gốc.
              </div>
            </section>
          )}
          {completed && (
            <section className="workspace-panel">
              <div className="success-state">
                <div className="success-icon">
                  <Check size={25} />
                </div>
                <h2>Project completed.</h2>
                <p>
                  Thanh toán đã được xác nhận. Tải xuống toàn bộ ảnh hoàn chỉnh
                  của bạn.
                </p>
              </div>
              <div className="file-grid">
                {booking.workspace.finalFiles.map((url, index) => (
                  <a
                    className="file-thumb"
                    href={url}
                    download
                    key={`${url}-${index}`}
                  >
                    <img src={url} alt={`Final ${index + 1}`} />
                    <span>
                      <Download size={10} style={{ display: "inline" }} />{" "}
                      DOWNLOAD {index + 1}
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside>
          <div className="workspace-info">
            <h3>Project overview</h3>
            <div className="summary-line">
              <span>Order code</span>
              <strong>{booking.orderCode}</strong>
            </div>
            <div className="summary-line">
              <span>Package</span>
              <strong>{booking.packageSelected.name}</strong>
            </div>
            <div className="summary-line">
              <span>Total</span>
              <strong>{formatPrice(booking.totalAmount)}</strong>
            </div>
            <div className="summary-line">
              <span>Deposit</span>
              <strong>{formatPrice(booking.depositAmount)}</strong>
            </div>
            <div className="summary-line">
              <span>Balance</span>
              <strong>{formatPrice(booking.remainingAmount)}</strong>
            </div>
            <div className="progress-steps">
              <div className="progress-step">
                <span className="progress-dot">1</span>
                <div>
                  <strong>Booking & deposit</strong>
                  <span>
                    {booking.status === "PENDING_DEPOSIT"
                      ? "Chờ cọc"
                      : "Đã qua bước đặt cọc"}
                  </span>
                </div>
              </div>
              <div className="progress-step">
                <span className="progress-dot">2</span>
                <div>
                  <strong>Creative production</strong>
                  <span>
                    {booking.workspace.finalFiles.length
                      ? "Đã có ảnh hoàn chỉnh"
                      : "Đang thực hiện"}
                  </span>
                </div>
              </div>
              <div className="progress-step">
                <span className="progress-dot">3</span>
                <div>
                  <strong>Review & delivery</strong>
                  <span>
                    {completed ? "Đã bàn giao" : "Chờ duyệt và tất toán"}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="notice" style={{ marginTop: 14 }}>
            <ShieldCheck size={16} /> Ảnh gốc và ảnh preview được lưu ở các thư
            mục riêng. Chỉ khách hàng và freelancer của đơn hàng có quyền truy
            cập.
          </div>
        </aside>
      </div>
    </div>
  );
}
