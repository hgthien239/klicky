"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatPrice } from "@/lib/format";

export interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  orderCode: string;
  amount: number;
  totalAmount: number;
  paymentType: "DEPOSIT" | "BALANCE";
  orderDetails: {
    artistName: string;
    packageName: string;
    addons?: string[];
    bookingDate?: string;
    bookingSlot?: string;
    location?: string;
  };
  onConfirmPayment: () => Promise<void> | void;
  isConfirming?: boolean;
}

interface VietQRData {
  qrUrl: string;
  bankId: string;
  bankLabel: string;
  accountNo: string;
  accountName: string;
  amount: number;
  orderCode: string;
}

export default function PaymentModal({
  isOpen,
  onClose,
  title,
  orderCode,
  amount,
  totalAmount,
  paymentType,
  orderDetails,
  onConfirmPayment,
  isConfirming = false,
}: PaymentModalProps) {
  const [mounted, setMounted] = useState(false);
  const [qrData, setQrData] = useState<VietQRData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isConfirming) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isConfirming, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setLoading(true);
    setError("");

    fetch(
      `/api/vietqr?amount=${amount}&orderCode=${encodeURIComponent(
        orderCode,
      )}&description=${encodeURIComponent(orderCode)}`,
    )
      .then((res) => {
        if (!res.ok) throw new Error("Không thể tải thông tin thanh toán");
        return res.json();
      })
      .then((data: VietQRData) => {
        if (active) {
          setQrData(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Có lỗi xảy ra khi tạo mã VietQR",
          );
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, amount, orderCode]);

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="payment-modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isConfirming) {
          onClose();
        }
      }}
    >
      <div
        className="payment-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-modal-title"
      >
        <header className="payment-modal-header">
          <div>
            <span className="eyebrow">
              <QrCode size={13} /> THANH TOÁN
            </span>
            <h2 id="payment-modal-title">{title}</h2>
          </div>
          <button
            type="button"
            className="payment-modal-close"
            onClick={onClose}
            disabled={isConfirming}
            aria-label="Đóng modal"
          >
            <X size={18} />
          </button>
        </header>

        {error && <div className="auth-error payment-modal-error">{error}</div>}

        <div className="payment-modal-body">
          {/* Cột trái: Mã QR VietQR */}
          <section className="payment-qr-section">
            <div className="payment-qr-card">
              {loading ? (
                <div className="payment-qr-skeleton">
                  <Loader2 className="animate-spin" size={32} />
                  <span>Đang tạo mã QR VietQR...</span>
                </div>
              ) : qrData?.qrUrl ? (
                <div className="payment-qr-image-wrapper">
                  <img
                    src={qrData.qrUrl}
                    alt={`VietQR ${orderCode}`}
                    className="payment-qr-image"
                  />
                </div>
              ) : (
                <div className="payment-qr-skeleton">
                  <span>Không tạo được mã QR</span>
                </div>
              )}
            </div>
            <p className="payment-qr-hint">
              Mở ứng dụng Ngân hàng hoặc Ví điện tử của bạn để quét mã QR chuyển
              khoản nhanh chóng.
            </p>
          </section>

          {/* Cột phải: Thông tin chuyển khoản & Đơn hàng */}
          <section className="payment-details-section">
            <div className="payment-bank-details">
              <h3>Thông tin chuyển khoản</h3>

              <div className="payment-info-row">
                <span className="label">
                  {paymentType === "DEPOSIT"
                    ? "Số tiền đặt cọc (30%)"
                    : "Số tiền thanh toán"}
                </span>
                <strong className="value">{formatPrice(amount)}</strong>
              </div>

              <div className="payment-info-row">
                <span className="label">Nội dung chuyển khoản</span>
                <strong className="value">{orderCode}</strong>
              </div>
            </div>

            {/* Thông tin tóm tắt đơn hàng */}
            <div className="payment-order-summary">
              <h3>Tóm tắt đơn hàng</h3>
              <div className="summary-item">
                <span>Nghệ sĩ</span>
                <strong>{orderDetails.artistName}</strong>
              </div>
              <div className="summary-item">
                <span>Gói dịch vụ</span>
                <strong>{orderDetails.packageName}</strong>
              </div>
              {orderDetails.addons && orderDetails.addons.length > 0 && (
                <div className="summary-item">
                  <span>Dịch vụ thêm</span>
                  <strong>{orderDetails.addons.join(", ")}</strong>
                </div>
              )}
              {orderDetails.bookingDate && (
                <div className="summary-item">
                  <span>Thời gian</span>
                  <strong>
                    {orderDetails.bookingDate}
                    {orderDetails.bookingSlot
                      ? ` · ${orderDetails.bookingSlot}`
                      : ""}
                  </strong>
                </div>
              )}
              <div className="summary-item summary-total-row">
                <span>Tổng giá trị đơn</span>
                <strong>{formatPrice(totalAmount)}</strong>
              </div>
            </div>
          </section>
        </div>

        <div className="payment-modal-notice">
          <ShieldCheck size={16} />
          <span>
            Vui lòng giữ nguyên <strong>nội dung chuyển khoản</strong> để hệ
            thống ghi nhận đơn hàng. Sau khi đã chuyển khoản thành công trên app
            ngân hàng, bấm nút xác nhận dưới đây.
          </span>
        </div>

        <footer className="payment-modal-footer">
          <button
            type="button"
            className="button button-secondary"
            onClick={onClose}
            disabled={isConfirming}
          >
            Đóng
          </button>
          <button
            type="button"
            className="button button-primary payment-confirm-button"
            onClick={() => void onConfirmPayment()}
            disabled={isConfirming || loading}
          >
            {isConfirming ? (
              <>
                <Loader2 className="animate-spin" size={16} />
                <span>Đang xác nhận...</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={16} />
                <span>Tôi đã thanh toán</span>
              </>
            )}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
