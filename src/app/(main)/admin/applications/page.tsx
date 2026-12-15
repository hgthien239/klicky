"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { collection, deleteDoc, doc, getDocs, orderBy, query } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { db, isFirebaseConfigured } from "@/lib/firebase";
import { isAdminEmail } from "@/lib/roles";

type Application = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  services: string[];
  styles: string[];
  experience: string;
  startingPrice: string;
  portfolioUrl: string;
  socialUrl?: string;
  bio: string;
  createdAt?: { toDate: () => Date };
};

export default function FreelancerApplicationsPage() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<Application[]>([]);
  const [busy, setBusy] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading) return;
    if (!user || !isAdminEmail(user.email)) { setBusy(false); return; }
    if (!db) { setError("Firebase chưa được cấu hình."); setBusy(false); return; }
    getDocs(query(collection(db, "freelancerApplications"), orderBy("createdAt", "desc")))
      .then((snapshot) => setItems(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Application)))
      .catch(() => setError("Không thể tải hồ sơ. Vui lòng kiểm tra kết nối và Firestore Rules."))
      .finally(() => setBusy(false));
  }, [user, loading]);

  async function approveApplication() {
    const selected = items[index];
    if (!db || !selected || actionBusy) return;
    setActionBusy(true);
    setError("");
    try {
      await deleteDoc(doc(db, "freelancerApplications", selected.id));
      setItems((current) => current.filter((item) => item.id !== selected.id));
      setIndex((current) => Math.max(0, Math.min(current, items.length - 2)));
    } catch {
      setError("Không thể xóa hồ sơ đã phê duyệt. Vui lòng thử lại.");
    } finally {
      setActionBusy(false);
    }
  }

  if (loading || busy) return <main className="container" style={{ padding: "48px 0" }}>Đang tải hồ sơ...</main>;
  if (!user || !isAdminEmail(user.email)) return <main className="container" style={{ padding: "48px 0" }}>Bạn không có quyền xem trang này.</main>;
  if (!isFirebaseConfigured) return <main className="container" style={{ padding: "48px 0" }}>Firebase chưa được cấu hình.</main>;

  const item = items[index];
  return <main className="container" style={{ padding: "42px 0 70px", maxWidth: 900 }}>
    <span className="eyebrow">QUẢN TRỊ</span>
    <h1>Phê duyệt hồ sơ</h1>
    {error && <div className="auth-error" role="alert">{error}</div>}
    {!item && !error && <section className="checkout-panel">Chưa có hồ sơ nào được gửi.</section>}
    {item && <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, margin: "24px 0 14px" }}>
        <span>{index + 1} / {items.length}</span>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="button button-secondary button-small" aria-label="Hồ sơ trước" disabled={index === 0 || actionBusy} onClick={() => setIndex((current) => Math.max(0, current - 1))}><ChevronLeft size={17} /></button>
          <button type="button" className="button button-secondary button-small" aria-label="Hồ sơ tiếp theo" disabled={index === items.length - 1 || actionBusy} onClick={() => setIndex((current) => Math.min(items.length - 1, current + 1))}><ChevronRight size={17} /></button>
        </div>
      </div>
      <article className="checkout-panel">
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div><h2 style={{ margin: 0 }}>{item.fullName}</h2><small>{item.createdAt ? item.createdAt.toDate().toLocaleString("vi-VN") : "Đang ghi nhận thời gian"}</small></div>
          <strong>Chờ phê duyệt</strong>
        </div>
        <dl className="form-grid" style={{ marginTop: 18 }}>
          <div><dt>Email</dt><dd><a href={`mailto:${item.email}`}>{item.email}</a></dd></div>
          <div><dt>Điện thoại</dt><dd><a href={`tel:${item.phone}`}>{item.phone}</a></dd></div>
          <div><dt>Khu vực</dt><dd>{item.city}</dd></div>
          <div><dt>Dịch vụ</dt><dd>{item.services?.join(", ")}</dd></div>
          <div><dt>Phong cách</dt><dd>{item.styles?.join(", ") || "Chưa chọn"}</dd></div>
          <div><dt>Kinh nghiệm</dt><dd>{item.experience}</dd></div>
          <div><dt>Giá khởi điểm</dt><dd>{item.startingPrice}</dd></div>
          <div><dt>Portfolio</dt><dd><a href={item.portfolioUrl} target="_blank" rel="noreferrer">Mở portfolio</a></dd></div>
          {item.socialUrl && <div><dt>Mạng xã hội</dt><dd><a href={item.socialUrl} target="_blank" rel="noreferrer">Mở trang</a></dd></div>}
          <div className="form-field-wide"><dt>Giới thiệu</dt><dd style={{ whiteSpace: "pre-wrap" }}>{item.bio}</dd></div>
        </dl>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 22 }}>
          <button type="button" className="button button-primary" disabled={actionBusy} onClick={approveApplication}><Check size={16} /> {actionBusy ? "Đang xử lý..." : "Phê duyệt"}</button>
        </div>
      </article>
    </>}
  </main>;
}
