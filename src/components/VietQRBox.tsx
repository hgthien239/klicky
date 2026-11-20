"use client";
import { useEffect, useState } from "react";
import { Check, Copy, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/format";
export default function VietQRBox({
  amount,
  orderCode,
  onReported,
  reportedLabel = "Tôi đã chuyển khoản",
  allowUnconfigured = false,
}: {
  amount: number;
  orderCode: string;
  onReported: () => void | Promise<void>;
  reportedLabel?: string;
  allowUnconfigured?: boolean;
}) {
  const [qrUrl, setQrUrl] = useState("");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [copied, setCopied] = useState(false);
  const [reported, setReported] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState("");
  useEffect(() => {
    fetch("/api/vietqr", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount, orderCode }),
    })
      .then((r) => r.json())
      .then((data) => {
        setQrUrl(data.qrUrl ?? "");
        setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        setQrUrl("");
        setConfigured(false);
      });
  }, [amount, orderCode]);
  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  async function reportPayment() {
    setReporting(true);
    setReportError("");
    try {
      await onReported();
      setReported(true);
    } catch {
      setReportError("Không thể ghi nhận lúc này. Vui lòng thử lại.");
    } finally {
      setReporting(false);
    }
  }
  return (
    <div className="qr-box">
      <div className="qr-main">
        <div className="qr-image-wrap">
          {qrUrl ? (
            <img src={qrUrl} alt="Mã VietQR thanh toán" />
          ) : (
            <div className="qr-placeholder">
              {configured === false ? "SETUP" : "QR"}
            </div>
          )}
        </div>
        <div className="qr-instructions">
          <span className="eyebrow">VIETQR PAYMENT</span>
          <h3>{formatPrice(amount)}</h3>
          <p>
            {configured === false
              ? "Chưa cấu hình tài khoản nhận tiền. Thêm VIETQR_BANK_ID và VIETQR_ACCOUNT_NO trong .env.local."
              : "Quét mã bằng ứng dụng ngân hàng để chuyển khoản."}
          </p>
          <div className="bank-detail">
            <span>Ngân hàng</span>
            <b>{process.env.NEXT_PUBLIC_VIETQR_BANK_LABEL || "MB Bank"}</b>
          </div>
          <div className="bank-detail">
            <span>Nội dung</span>
            <b>{`KLICKY ${orderCode}`}</b>
            <button
              onClick={() => copy(`KLICKY ${orderCode}`)}
              aria-label="Sao chép nội dung"
            >
              <Copy size={14} />
            </button>
          </div>
          <div className="bank-detail">
            <span>Số tiền</span>
            <b>{formatPrice(amount)}</b>
            <button
              onClick={() => copy(String(amount))}
              aria-label="Sao chép số tiền"
            >
              <Copy size={14} />
            </button>
          </div>
          {copied && (
            <span className="copy-feedback">
              <Check size={13} /> Đã sao chép
            </span>
          )}
        </div>
      </div>
      <div className="qr-note">
        <ShieldCheck size={17} />
        <span>
          Klicky sẽ chỉ xác nhận thanh toán sau khi đối soát giao dịch với tài
          khoản nhận.
        </span>
      </div>
      {reportError && (
        <div className="auth-error" style={{ marginBottom: 10 }}>
          {reportError}
        </div>
      )}
      <button
        className="button button-primary button-full"
        onClick={reportPayment}
        disabled={
          reported ||
          reporting ||
          configured === null ||
          (configured === false && !allowUnconfigured)
        }
      >
        {reported ? (
          <>
            <Check size={17} /> Đã gửi thông báo
          </>
        ) : reporting ? (
          "Đang gửi..."
        ) : (
          reportedLabel
        )}
      </button>
    </div>
  );
}
