"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, UserPlus } from "lucide-react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signOut,
  updateProfile,
  type Auth,
} from "firebase/auth";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { formatPrice } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import { db, getProvisioningAuth, isFirebaseConfigured } from "@/lib/firebase";
import { isAdminEmail } from "@/lib/roles";
import { STYLE_OPTIONS } from "@/lib/options";
import ImageKitUpload from "@/components/ImageKitUpload";
import AvailabilityEditor from "@/components/AvailabilityEditor";
import type {
  AddonItem,
  Artist,
  Booking,
  PackageItem,
  PortfolioItem,
  ServiceType,
  UserProfile,
  WeeklyAvailability,
} from "@/types";

const serviceOptions: { value: ServiceType; label: string }[] = [
  { value: "PHOTOGRAPHY", label: "Photography" },
  { value: "MAKEUP", label: "Makeup" },
  { value: "RETOUCH", label: "Retouch" },
];

type FreelancerForm = {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  stageName: string;
  slug: string;
  avatarUrl: string;
  coverUrl: string;
  city: string;
  district: string;
  bio: string;
  styles: string[];
  services: ServiceType[];
  startingPrice: number;
  availability: WeeklyAvailability;
  packages: PackageItem[];
  addons: AddonItem[];
  portfolio: PortfolioItem[];
};

function emptyForm(): FreelancerForm {
  return {
    fullName: "",
    email: "",
    password: "",
    phone: "",
    stageName: "",
    slug: "",
    avatarUrl: "",
    coverUrl: "",
    city: "TP. Hồ Chí Minh",
    district: "",
    bio: "",
    styles: [],
    services: [],
    startingPrice: 0,
    availability: {
      weekdays: [],
      startTime: "09:00",
      endTime: "17:00",
      slotDurationMinutes: 60,
    },
    packages: [
      {
        id: `package-${crypto.randomUUID()}`,
        name: "Gói dịch vụ mới",
        description: "",
        price: 500000,
      },
    ],
    addons: [],
    portfolio: [],
  };
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<FreelancerForm>(emptyForm);
  const [accounts, setAccounts] = useState<UserProfile[]>([]);
  const [bookingStats, setBookingStats] = useState({ ongoing: 0, completed: 0, revenue: 0 });
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingStatsError, setBookingStatsError] = useState("");
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useLoadingProgress(
    loading || (Boolean(user && isAdminEmail(user.email)) && accountsLoading),
  );

  const loadBookingStats = useCallback(async () => {
    if (!db) {
      setBookingStatsError("Firebase chưa được cấu hình cho ứng dụng.");
      setBookingsLoading(false);
      return;
    }
    setBookingStatsError("");
    setBookingsLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "bookings"));
      const bookings = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Booking);
      const completed = bookings.filter((booking) => booking.status === "COMPLETED");
      setBookingStats({
        ongoing: bookings.filter((booking) => !["COMPLETED", "CANCELLED"].includes(booking.status)).length,
        completed: completed.length,
        revenue: completed.reduce((total, booking) => total + (Number(booking.totalAmount) || 0), 0),
      });
    } catch (loadError) {
      console.error("Could not load admin booking statistics", loadError);
      setBookingStatsError(
        "Không tải được đơn hàng. Nếu lỗi là permission-denied, hãy triển khai firebase/firestore.rules mới lên Firebase.",
      );
    } finally {
      setBookingsLoading(false);
    }
  }, []);
  const loadAccounts = useCallback(async () => {
    if (!db) {
      setAccountsLoading(false);
      return;
    }
    setAccountsLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "users"));
      setAccounts(
        snapshot.docs
          .map((item) => item.data() as UserProfile)
          .filter((profile) => profile.role === "ARTIST")
          .sort((a, b) => a.fullName.localeCompare(b.fullName)),
      );
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (!isAdminEmail(user.email)) {
      router.replace("/dashboard");
      return;
    }
    loadBookingStats().catch((loadError: unknown) => {
      setError(loadError instanceof Error ? loadError.message : "Không thể tải thống kê đơn hàng.");
    });
    loadAccounts().catch((loadError: unknown) => {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không thể tải danh sách freelancer.",
      );
    });
  }, [loading, user, router, loadAccounts, loadBookingStats]);

  function update<K extends keyof FreelancerForm>(
    key: K,
    value: FreelancerForm[K],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updatePackage(id: string, patch: Partial<PackageItem>) {
    update(
      "packages",
      form.packages.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    );
  }

  function updateAddon(id: string, patch: Partial<AddonItem>) {
    update(
      "addons",
      form.addons.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    );
  }

  function updatePortfolio(id: string, patch: Partial<PortfolioItem>) {
    update(
      "portfolio",
      form.portfolio.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    );
  }

  function toggleService(service: ServiceType) {
    update(
      "services",
      form.services.includes(service)
        ? form.services.filter((item) => item !== service)
        : [...form.services, service],
    );
  }

  function toggleStyle(style: string) {
    update(
      "styles",
      form.styles.includes(style)
        ? form.styles.filter((item) => item !== style)
        : [...form.styles, style],
    );
  }

  async function createFreelancer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    if (!db || !isFirebaseConfigured) {
      setError("Cần cấu hình Firebase trước khi tạo tài khoản freelancer.");
      setBusy(false);
      return;
    }
    if (form.services.length === 0) {
      setError("Vui lòng chọn ít nhất một dịch vụ.");
      setBusy(false);
      return;
    }
    if (form.availability.endTime <= form.availability.startTime) {
      setError("Giờ kết thúc lịch trống cần sau giờ bắt đầu.");
      setBusy(false);
      return;
    }
    if (form.portfolio.some((item) => !item.imageUrl.trim())) {
      setError("Vui lòng tải ảnh lên cho tất cả tác phẩm trong portfolio.");
      setBusy(false);
      return;
    }

    let createdUser:
      | Awaited<ReturnType<typeof createUserWithEmailAndPassword>>["user"]
      | null = null;
    let provisioningAuth: Auth | null = null;
    let profileSaved = false;
    try {
      provisioningAuth = getProvisioningAuth();
      const credential = await createUserWithEmailAndPassword(
        provisioningAuth,
        form.email.trim(),
        form.password,
      );
      createdUser = credential.user;
      await updateProfile(createdUser, { displayName: form.fullName.trim() });

      const slugBase = slugify(form.slug || form.stageName) || "freelancer";
      const artist: Artist = {
        uid: createdUser.uid,
        slug: `${slugBase}-${createdUser.uid.slice(0, 6)}`,
        stageName: form.stageName.trim(),
        avatarUrl: form.avatarUrl.trim(),
        coverUrl: form.coverUrl.trim(),
        bio: form.bio.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        services: form.services,
        styles: form.styles,
        startingPrice: form.packages.length
          ? Math.min(...form.packages.map((item) => Number(item.price) || 0))
          : Number(form.startingPrice) || 0,
        ratingAvg: 0,
        reviewCount: 0,
        packages: form.packages,
        addons: form.addons,
        portfolio: form.portfolio,
        bookedSlots: [],
        availability: form.availability,
      };
      const profile: UserProfile = {
        uid: createdUser.uid,
        email: form.email.trim(),
        emailVerified: false,
        fullName: form.fullName.trim(),
        avatarUrl: form.avatarUrl.trim() || undefined,
        phone: form.phone.trim(),
        city: form.city.trim(),
        district: form.district.trim(),
        role: "ARTIST",
        isProfileCompleted: true,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, "users", createdUser.uid), profile);
      batch.set(doc(db, "artists", createdUser.uid), artist);
      await batch.commit();
      profileSaved = true;

      await signOut(provisioningAuth);
      setForm(emptyForm());
      await loadAccounts().catch((loadError: unknown) => {
        console.warn("Không thể làm mới danh sách freelancer:", loadError);
      });
      setMessage(
        `Đã tạo tài khoản và portfolio cho ${profile.fullName}. Freelancer có thể đăng nhập ngay bằng email và mật khẩu.`,
      );
    } catch (createError) {
      if (createdUser && !profileSaved) {
        try {
          await deleteUser(createdUser);
        } catch (cleanupError) {
          console.error(
            "Không thể dọn tài khoản freelancer chưa hoàn tất:",
            cleanupError,
          );
        }
      }
      if (provisioningAuth) {
        await signOut(provisioningAuth).catch(() => undefined);
      }
      setError(
        createError instanceof Error
          ? createError.message
          : "Không thể tạo tài khoản freelancer.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user || !isAdminEmail(user.email)) {
    return null;
  }

  return (
    <div className="container dashboard-shell">
      <div className="dashboard-top">
        <div>
          <Link href="/dashboard" className="text-link">
            <ArrowLeft size={14} /> Quay trở lại
          </Link>
          <span className="eyebrow" style={{ display: "block", marginTop: 18 }}>
            ADMIN · TÀI KHOẢN FREELANCER
          </span>
          <h1>Quản lý freelancer</h1>
          <Link href="/admin/applications" className="button button-secondary">Phê duyệt hồ sơ</Link>
        </div>
      </div>

      {bookingStatsError && <div className="auth-error" role="alert" style={{ marginBottom: 16 }}>
        {bookingStatsError} <button type="button" className="text-link" onClick={() => void loadBookingStats()}>Thử tải lại</button>
      </div>}
      <section className="dashboard-stats" aria-label="Thống kê đơn hàng">
        <article className="dashboard-stat checkout-panel">
          <div><span>ĐƠN ĐANG THỰC HIỆN</span><strong>{bookingsLoading ? "—" : bookingStats.ongoing}</strong></div>
        </article>
        <article className="dashboard-stat checkout-panel">
          <div><span>ĐƠN ĐÃ HOÀN THÀNH</span><strong>{bookingsLoading ? "—" : bookingStats.completed}</strong></div>
        </article>
        <article className="dashboard-stat checkout-panel">
          <div><span>DOANH THU ĐƠN HOÀN TẤT</span><strong>{bookingsLoading ? "—" : formatPrice(bookingStats.revenue)}</strong></div>
        </article>
      </section>
      <section className="checkout-panel" style={{ marginBottom: 28 }}>
        <h2>Freelancer đã tạo ({accounts.length})</h2>
        {accounts.length === 0 ? (
          <p className="muted">Chưa có tài khoản freelancer nào.</p>
        ) : (
          <div className="package-list">
            {accounts.map((account) => (
              <div className="package-row" key={account.uid}>
                <div style={{ flex: 1 }}>
                  <strong>{account.fullName}</strong>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {account.email}
                  </div>
                </div>
                <Link
                  className="button button-secondary button-small"
                  href={`/artist/${account.uid}`}
                >
                  Xem portfolio
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      <form
        className="onboarding-shell"
        style={{ maxWidth: 1000, margin: "0 auto" }}
        onSubmit={createFreelancer}
      >
        <section className="checkout-panel">
          <h2>Tài khoản đăng nhập</h2>
          <div className="form-grid">
            <div className="form-field">
              <label>Họ tên chủ tài khoản</label>
              <input
                value={form.fullName}
                onChange={(event) => update("fullName", event.target.value)}
                autoComplete="name"
                required
              />
            </div>
            <div className="form-field">
              <label>Email đăng nhập</label>
              <input
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <div className="form-field">
              <label>Mật khẩu tạm thời</label>
              <input
                type="password"
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                autoComplete="new-password"
                minLength={6}
                required
              />
            </div>
            <div className="form-field">
              <label>Số điện thoại</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="checkout-panel">
          <h2>Profile details</h2>
          <div className="form-grid">
            <div className="form-field">
              <label>Tên hiển thị / nghệ danh</label>
              <input
                value={form.stageName}
                onChange={(event) => update("stageName", event.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label>Slug</label>
              <input
                value={form.slug}
                onChange={(event) => update("slug", event.target.value)}
                placeholder="Tự tạo từ nghệ danh nếu để trống"
              />
            </div>
            <ImageKitUpload
              label="Ảnh đại diện"
              value={form.avatarUrl}
              onChange={(url) => update("avatarUrl", url)}
            />
            <ImageKitUpload
              label="Ảnh bìa"
              value={form.coverUrl}
              onChange={(url) => update("coverUrl", url)}
            />
            <div className="form-field">
              <label>Thành phố</label>
              <input
                value={form.city}
                onChange={(event) => update("city", event.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label>Quận / huyện</label>
              <input
                value={form.district}
                onChange={(event) => update("district", event.target.value)}
              />
            </div>
            <div className="form-field full">
              <label>Giới thiệu</label>
              <textarea
                value={form.bio}
                onChange={(event) => update("bio", event.target.value)}
                rows={4}
              />
            </div>
            <div className="form-field full">
              <label>Phong cách</label>
              <div className="style-choice-grid">
                {STYLE_OPTIONS.map((style) => (
                  <button
                    type="button"
                    key={style}
                    className={`style-choice ${form.styles.includes(style) ? "selected" : ""}`}
                    onClick={() => toggleStyle(style)}
                  >
                    <strong>{style}</strong>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <label>Dịch vụ</label>
          <div className="role-grid">
            {serviceOptions.map((service) => (
              <button
                type="button"
                key={service.value}
                className={`role-card ${form.services.includes(service.value) ? "selected" : ""}`}
                onClick={() => toggleService(service.value)}
              >
                <strong>{service.label}</strong>
              </button>
            ))}
          </div>
          <div className="form-field full">
            <label>Lịch trống hàng tuần</label>
            <AvailabilityEditor
              value={form.availability}
              onChange={(availability) =>
                update(
                  "availability",
                  availability ?? {
                    weekdays: [],
                    startTime: "09:00",
                    endTime: "17:00",
                    slotDurationMinutes: 60,
                  },
                )
              }
            />
          </div>
        </section>

        <section className="checkout-panel">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 15,
            }}
          >
            <h2 style={{ margin: 0 }}>Service packages</h2>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() =>
                update("packages", [
                  ...form.packages,
                  {
                    id: `package-${crypto.randomUUID()}`,
                    name: "",
                    description: "",
                    price: 0,
                  },
                ])
              }
            >
              <Plus size={14} /> Thêm gói
            </button>
          </div>
          {form.packages.map((item) => (
            <div
              className="package-row"
              key={item.id}
              style={{ alignItems: "flex-start" }}
            >
              <div style={{ flex: 1, display: "grid", gap: 8 }}>
                <input
                  className="auth-input"
                  value={item.name}
                  onChange={(event) =>
                    updatePackage(item.id, { name: event.target.value })
                  }
                  placeholder="Tên gói"
                  required
                />
                <input
                  className="auth-input"
                  value={item.description}
                  onChange={(event) =>
                    updatePackage(item.id, { description: event.target.value })
                  }
                  placeholder="Mô tả dịch vụ"
                />
                <div className="form-grid">
                  <div className="form-field">
                    <label>Giá (VND)</label>
                    <input
                      type="number"
                      min="0"
                      value={item.price}
                      onChange={(event) =>
                        updatePackage(item.id, {
                          price: Number(event.target.value),
                        })
                      }
                      required
                    />
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Xóa gói"
                onClick={() =>
                  update(
                    "packages",
                    form.packages.filter((pkg) => pkg.id !== item.id),
                  )
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </section>

        <section className="checkout-panel">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 15,
            }}
          >
            <h2 style={{ margin: 0 }}>Add-ons</h2>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() =>
                update("addons", [
                  ...form.addons,
                  { id: `addon-${crypto.randomUUID()}`, name: "", price: 0 },
                ])
              }
            >
              <Plus size={14} /> Thêm dịch vụ phụ
            </button>
          </div>
          {form.addons.map((item) => (
            <div className="package-row" key={item.id}>
              <input
                className="auth-input"
                style={{ flex: 1 }}
                value={item.name}
                onChange={(event) =>
                  updateAddon(item.id, { name: event.target.value })
                }
                placeholder="Tên dịch vụ phụ"
                required
              />
              <input
                className="auth-input"
                style={{ width: 140 }}
                type="number"
                min="0"
                value={item.price}
                onChange={(event) =>
                  updateAddon(item.id, { price: Number(event.target.value) })
                }
                aria-label="Giá add-on"
                required
              />
              <button
                type="button"
                className="icon-button"
                aria-label="Xóa dịch vụ phụ"
                onClick={() =>
                  update(
                    "addons",
                    form.addons.filter((addon) => addon.id !== item.id),
                  )
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </section>

        <section className="checkout-panel">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 15,
            }}
          >
            <h2 style={{ margin: 0 }}>Portfolio</h2>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={() =>
                update("portfolio", [
                  ...form.portfolio,
                  {
                    id: `work-${crypto.randomUUID()}`,
                    title: "",
                    imageUrl: "",
                  },
                ])
              }
            >
              <Plus size={14} /> Thêm tác phẩm
            </button>
          </div>
          {form.portfolio.map((item) => (
            <div
              className="package-row"
              key={item.id}
              style={{ alignItems: "flex-start" }}
            >
              <div className="form-grid" style={{ flex: 1 }}>
                <div className="form-field">
                  <label>Tên tác phẩm</label>
                  <input
                    value={item.title}
                    onChange={(event) =>
                      updatePortfolio(item.id, { title: event.target.value })
                    }
                    required
                  />
                </div>
                <ImageKitUpload
                  label="Ảnh tác phẩm"
                  value={item.imageUrl}
                  onChange={(url) =>
                    updatePortfolio(item.id, { imageUrl: url })
                  }
                  folder="portfolio"
                  className="full"
                />
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Xóa tác phẩm"
                onClick={() =>
                  update(
                    "portfolio",
                    form.portfolio.filter((work) => work.id !== item.id),
                  )
                }
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </section>

        {error && (
          <div className="auth-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}
        {message && (
          <div className="toast-inline" style={{ marginBottom: 14 }}>
            {message}
          </div>
        )}
        <button className="button button-primary button-full" disabled={busy}>
          {busy ? "Đang tạo tài khoản..." : "Tạo tài khoản và portfolio"}{" "}
          <UserPlus size={16} />
        </button>
      </form>
    </div>
  );
}
