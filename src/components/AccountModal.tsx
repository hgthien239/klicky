"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { LogOut, Save, X } from "lucide-react";
import ImageKitUpload from "@/components/ImageKitUpload";
import { useAuth } from "@/context/AuthContext";
import type { UserProfile } from "@/types";

type AccountModalProps = {
  user: UserProfile;
  onClose: () => void;
  onLogout: () => void;
};

export default function AccountModal({
  user,
  onClose,
  onLogout,
}: AccountModalProps) {
  const { updateUserProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fullName, setFullName] = useState(user.fullName);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [district, setDistrict] = useState(user.district ?? "");
  const [address, setAddress] = useState(user.address ?? "");

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateUserProfile({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim(),
        phone: phone.trim(),
        city: city.trim(),
        district: district.trim(),
        address: address.trim(),
      });
      setMessage("Thông tin tài khoản đã được cập nhật.");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Không thể lưu thông tin.",
      );
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="account-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="account-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
      >
        <div className="account-modal-heading">
          <div>
            <span className="eyebrow">THÔNG TIN CÁ NHÂN</span>
            <h2 id="account-modal-title">Tài khoản</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={saveAccount}>
          <div className="form-grid">
            <ImageKitUpload
              label="Ảnh đại diện"
              value={avatarUrl}
              onChange={setAvatarUrl}
              className="full account-modal-avatar-field"
            />
            <div className="form-field full">
              <label htmlFor="account-full-name">Họ và tên</label>
              <input
                id="account-full-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="account-email">Email</label>
              <input id="account-email" value={user.email} disabled />
            </div>
            <div className="form-field">
              <label htmlFor="account-phone">Số điện thoại</label>
              <input
                id="account-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="account-city">Thành phố / tỉnh</label>
              <input
                id="account-city"
                autoComplete="address-level1"
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="account-district">Quận / huyện</label>
              <input
                id="account-district"
                autoComplete="address-level2"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
              />
            </div>
            <div className="form-field full">
              <label htmlFor="account-address">Địa chỉ chi tiết</label>
              <input
                id="account-address"
                autoComplete="street-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Số nhà, tên đường..."
              />
            </div>
          </div>
          {error && (
            <div className="auth-error" style={{ marginTop: 14 }}>
              {error}
            </div>
          )}
          {message && (
            <div className="toast-inline" style={{ marginTop: 14 }}>
              {message}
            </div>
          )}
          <div className="account-modal-actions">
            <button
              type="submit"
              className="button button-primary"
              disabled={saving}
            >
              <Save size={15} />
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
            <button
              type="button"
              className="button button-secondary account-logout"
              onClick={onLogout}
            >
              <LogOut size={15} /> Đăng xuất
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
