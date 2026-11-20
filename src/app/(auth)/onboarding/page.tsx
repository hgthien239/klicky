"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, loading, updateUserProfile } = useAuth();
  useLoadingProgress(loading);
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [city, setCity] = useState("TP. Hồ Chí Minh");
  const [district, setDistrict] = useState("Bình Thạnh");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    setPhone(user.phone ?? "");
    setCity(user.city ?? "TP. Hồ Chí Minh");
    setDistrict(user.district ?? "Bình Thạnh");
    setAddress(user.address ?? "");
  }, [user]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!user) {
        router.push("/login");
        return;
      }
      await updateUserProfile({
        phone,
        city,
        district,
        address,
        isProfileCompleted: true,
      });
      router.push(user.role === "ARTIST" ? "/dashboard" : "/explore");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu thông tin.");
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <div className="container" aria-hidden="true" />;
  if (!user)
    return (
      <div className="container" style={{ padding: "100px 0" }}>
        <div className="empty-state">
          <h3>Bạn chưa đăng nhập</h3>
          <a className="button button-primary" href="/login">
            Đăng nhập
          </a>
        </div>
      </div>
    );
  return (
    <div className="container">
      <div className="onboarding-shell">
        <span className="eyebrow">
          <CheckCircle2 size={13} /> ONE LAST STEP
        </span>
        <h1>Let’s get you set up.</h1>
        <p>Hoàn thiện thông tin cơ bản để bắt đầu sử dụng Klicky.</p>
        <form onSubmit={submit}>
          <div className="form-field">
            <label>Tài khoản khách hàng</label>
            <p className="muted">
              Tài khoản freelancer được tạo và cấp quyền bởi quản trị viên.
            </p>
          </div>
          <div className="form-grid">
            <div className="form-field">
              <label>Số điện thoại</label>
              <input
                type="tel"
                inputMode="tel"
                placeholder="09xx xxx xxx"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label>Thành phố</label>
              <select value={city} onChange={(e) => setCity(e.target.value)}>
                <option>TP. Hồ Chí Minh</option>
                <option>Hà Nội</option>
                <option>Đà Nẵng</option>
                <option>Cần Thơ</option>
              </select>
            </div>
            <div className="form-field">
              <label>Quận / huyện</label>
              <input
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Bình Thạnh"
                required
              />
            </div>
            <div className="form-field">
              <label>Địa chỉ chi tiết</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, tên đường"
              />
            </div>
          </div>
          {error && (
            <div className="auth-error" style={{ marginTop: 15 }}>
              {error}
            </div>
          )}
          <button
            className="button button-primary button-full"
            style={{ marginTop: 22 }}
            disabled={busy}
          >
            {busy ? "Đang lưu..." : "Hoàn tất thiết lập"} <Camera size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
