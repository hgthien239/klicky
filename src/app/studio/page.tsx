"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, Plus, Save, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLoadingProgress } from "@/context/LoadingProgressContext";
import { getArtistBySlug, saveArtistProfile } from "@/lib/data";
import { STYLE_OPTIONS } from "@/lib/options";
import { formatPrice } from "@/lib/format";
import ImageKitUpload from "@/components/ImageKitUpload";
import AvailabilityEditor from "@/components/AvailabilityEditor";
import type { Artist, PackageItem, ServiceType } from "@/types";

const services: { value: ServiceType; label: string }[] = [
  { value: "PHOTOGRAPHY", label: "Photography" },
  { value: "MAKEUP", label: "Makeup" },
  { value: "RETOUCH", label: "Retouch" },
];
const freshPackage: PackageItem = {
  id: "package-" + Date.now(),
  name: "New package",
  description: "Mô tả dịch vụ",
  price: 500000,
};
function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
export default function StudioPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<Artist | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [portfolioTitle, setPortfolioTitle] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  useLoadingProgress(loading || (user?.role === "ARTIST" && profileLoading));
  useEffect(() => {
    if (!loading && !user) router.push("/login");
    else if (user && user.role !== "ARTIST") router.push("/dashboard");
    else if (user?.role === "ARTIST") {
      void getArtistBySlug(user.uid)
        .then((found) => {
          if (found) {
            setProfile(found);
          } else {
            setProfile({
              uid: user.uid,
              slug: slugify(user.fullName),
              stageName: user.fullName,
              avatarUrl: user.avatarUrl ?? "",
              coverUrl: "",
              bio: "",
              city: user.city ?? "TP. Hồ Chí Minh",
              district: user.district ?? "",
              services: [],
              styles: [],
              startingPrice: 0,
              ratingAvg: 0,
              reviewCount: 0,
              packages: [freshPackage],
              addons: [],
              portfolio: [],
              bookedSlots: [],
              availability: {
                weekdays: [],
                startTime: "09:00",
                endTime: "17:00",
                slotDurationMinutes: 60,
              },
            });
          }
        })
        .finally(() => setProfileLoading(false));
    }
  }, [loading, user, router]);
  const update = (patch: Partial<Artist>) =>
    setProfile((current) => (current ? { ...current, ...patch } : current));
  const updatePackage = (id: string, patch: Partial<PackageItem>) =>
    update({
      packages:
        profile?.packages.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ) ?? [],
    });
  const toggleService = (service: ServiceType) => {
    if (!profile) return;
    update({
      services: profile.services.includes(service)
        ? profile.services.filter((item) => item !== service)
        : [...profile.services, service],
    });
  };
  const toggleStyle = (style: string) => {
    if (!profile) return;
    update({
      styles: profile.styles.includes(style)
        ? profile.styles.filter((item) => item !== style)
        : [...profile.styles, style],
    });
  };
  const updateAddon = (id: string, patch: Partial<Artist["addons"][number]>) =>
    update({
      addons:
        profile?.addons.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ) ?? [],
    });
  function addPortfolio() {
    if (!profile || !portfolioTitle.trim() || !portfolioUrl.trim()) return;
    update({
      portfolio: [
        ...profile.portfolio,
        {
          id: "work-" + crypto.randomUUID(),
          title: portfolioTitle.trim(),
          imageUrl: portfolioUrl.trim(),
        },
      ],
    });
    setPortfolioTitle("");
    setPortfolioUrl("");
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!profile || !user) return;
    setSaving(true);
    setMessage("");
    setError("");
    if (
      profile.availability &&
      profile.availability.endTime <= profile.availability.startTime
    ) {
      setError("Giờ kết thúc lịch trống cần sau giờ bắt đầu.");
      setSaving(false);
      return;
    }
    try {
      const next = {
        ...profile,
        slug: slugify(profile.stageName),
        styles: profile.styles,
        startingPrice: profile.packages.length
          ? Math.min(...profile.packages.map((item) => item.price))
          : profile.startingPrice,
      };
      await saveArtistProfile(next);
      setProfile(next);
      setMessage("Hồ sơ đã được lưu.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu hồ sơ.");
    } finally {
      setSaving(false);
    }
  }
  if (loading || !user || user.role !== "ARTIST" || !profile) return null;
  return (
    <div className="container">
      <div className="onboarding-shell" style={{ maxWidth: 850 }}>
        <Link href="/dashboard" className="text-link">
          <ArrowLeft size={14} /> Quay trở lại
        </Link>
        <span className="eyebrow" style={{ display: "block", marginTop: 22 }}>
          KLICKY CREATOR STUDIO
        </span>
        <h1>HỒ SƠ NGHỆ SĨ</h1>
        <p>Quản lý thông tin hiển thị, dịch vụ và bảng giá trên marketplace.</p>
        <form onSubmit={save}>
          <section className="checkout-panel">
            <h2>Profile details</h2>
            <div className="form-grid">
              <div className="form-field">
                <label>Tên hiển thị</label>
                <input
                  value={profile.stageName}
                  onChange={(e) => update({ stageName: e.target.value })}
                  required
                />
              </div>
              <div className="form-field">
                <label>Giá khởi điểm (VND)</label>
                <input
                  type="number"
                  min="0"
                  value={profile.startingPrice}
                  onChange={(e) =>
                    update({ startingPrice: Number(e.target.value) })
                  }
                />
              </div>
              <ImageKitUpload
                label="Ảnh đại diện"
                value={profile.avatarUrl}
                onChange={(url) => update({ avatarUrl: url })}
              />
              <ImageKitUpload
                label="Ảnh bìa"
                value={profile.coverUrl}
                onChange={(url) => update({ coverUrl: url })}
              />
              <div className="form-field">
                <label>Thành phố</label>
                <input
                  value={profile.city}
                  onChange={(e) => update({ city: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label>Quận / huyện</label>
                <input
                  value={profile.district}
                  onChange={(e) => update({ district: e.target.value })}
                />
              </div>
              <div className="form-field full">
                <label>Giới thiệu</label>
                <textarea
                  value={profile.bio}
                  onChange={(e) => update({ bio: e.target.value })}
                  placeholder="Giới thiệu kinh nghiệm, phong cách và cách bạn làm việc..."
                />
              </div>
              <div className="form-field full">
                <label>Phong cách</label>
                <div className="style-choice-grid">
                  {[...new Set([...STYLE_OPTIONS, ...profile.styles])].map(
                    (style) => (
                      <button
                        type="button"
                        key={style}
                        className={`style-choice ${profile.styles.includes(style) ? "selected" : ""}`}
                        onClick={() => toggleStyle(style)}
                      >
                        <strong>{style}</strong>
                      </button>
                    ),
                  )}
                </div>
              </div>
              <div className="form-field full">
                <label>Lịch trống</label>
                <AvailabilityEditor
                  value={profile.availability}
                  onChange={(availability) => update({ availability })}
                />
              </div>
            </div>
          </section>
          <section className="checkout-panel">
            <h2>Services</h2>
            <p className="muted">
              Chọn một hoặc nhiều dịch vụ để kết hợp trên cùng hồ sơ.
            </p>
            <div className="role-grid">
              {services.map((service) => (
                <button
                  type="button"
                  key={service.value}
                  className={`role-card ${profile.services.includes(service.value) ? "selected" : ""}`}
                  onClick={() => toggleService(service.value)}
                >
                  <strong>{service.label}</strong>
                </button>
              ))}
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
                className="button button-secondary button-small"
                type="button"
                onClick={() =>
                  update({
                    packages: [
                      ...profile.packages,
                      { ...freshPackage, id: "package-" + crypto.randomUUID() },
                    ],
                  })
                }
              >
                <Plus size={14} /> Thêm gói
              </button>
            </div>
            <div className="package-list">
              {profile.packages.map((item) => (
                <div
                  className="package-row"
                  key={item.id}
                  style={{ alignItems: "flex-start" }}
                >
                  <div style={{ flex: 1, display: "grid", gap: 8 }}>
                    <input
                      className="auth-input"
                      value={item.name}
                      onChange={(e) =>
                        updatePackage(item.id, { name: e.target.value })
                      }
                      placeholder="Tên gói"
                    />
                    <input
                      className="auth-input"
                      value={item.description}
                      onChange={(e) =>
                        updatePackage(item.id, { description: e.target.value })
                      }
                      placeholder="Mô tả"
                    />
                    <div className="form-grid">
                      <div className="form-field">
                        <label>Giá (VND)</label>
                        <input
                          type="number"
                          min="0"
                          value={item.price}
                          onChange={(e) =>
                            updatePackage(item.id, {
                              price: Number(e.target.value),
                            })
                          }
                        />
                      </div>
                    </div>
                    <strong style={{ color: "var(--coral)", fontSize: 12 }}>
                      {formatPrice(item.price)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Xóa gói"
                    onClick={() =>
                      update({
                        packages: profile.packages.filter(
                          (pkg) => pkg.id !== item.id,
                        ),
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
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
              <h2 style={{ margin: 0 }}>Add-ons</h2>
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() =>
                  update({
                    addons: [
                      ...profile.addons,
                      {
                        id: "addon-" + crypto.randomUUID(),
                        name: "New add-on",
                        price: 0,
                      },
                    ],
                  })
                }
              >
                <Plus size={14} /> Thêm dịch vụ phụ
              </button>
            </div>
            {profile.addons.map((item) => (
              <div className="package-row" key={item.id}>
                <input
                  className="auth-input"
                  style={{ flex: 1 }}
                  value={item.name}
                  onChange={(e) =>
                    updateAddon(item.id, { name: e.target.value })
                  }
                />
                <input
                  className="auth-input"
                  style={{ width: 130 }}
                  type="number"
                  min="0"
                  value={item.price}
                  onChange={(e) =>
                    updateAddon(item.id, { price: Number(e.target.value) })
                  }
                />
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Xóa add-on"
                  onClick={() =>
                    update({
                      addons: profile.addons.filter(
                        (addon) => addon.id !== item.id,
                      ),
                    })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </section>
          <section className="checkout-panel">
            <h2>Portfolio</h2>
            <div className="form-grid">
              <div className="form-field">
                <label>Tên tác phẩm</label>
                <input
                  value={portfolioTitle}
                  onChange={(e) => setPortfolioTitle(e.target.value)}
                  placeholder="Portrait session"
                />
              </div>
              <ImageKitUpload
                label="Ảnh tác phẩm"
                value={portfolioUrl}
                onChange={setPortfolioUrl}
                folder="portfolio"
                className="full"
              />
            </div>
            <button
              className="button button-secondary button-small"
              style={{ marginTop: 12 }}
              type="button"
              onClick={addPortfolio}
            >
              <Plus size={14} /> Thêm tác phẩm
            </button>
            <div className="file-grid">
              {profile.portfolio.map((item) => (
                <div className="file-thumb" key={item.id}>
                  <img src={item.imageUrl} alt={item.title} />
                  <span>{item.title}</span>
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        portfolio: profile.portfolio.filter(
                          (work) => work.id !== item.id,
                        ),
                      })
                    }
                    style={{
                      position: "absolute",
                      right: 7,
                      top: 7,
                      border: 0,
                      borderRadius: 20,
                      background: "#211b1bd0",
                      color: "white",
                      width: 23,
                      height: 23,
                      display: "grid",
                      placeItems: "center",
                      cursor: "pointer",
                    }}
                    aria-label="Xóa tác phẩm"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          {error && (
            <div className="auth-error" style={{ marginBottom: 12 }}>
              {error}
            </div>
          )}
          {message && (
            <div className="toast-inline" style={{ marginBottom: 12 }}>
              <Check size={15} />
              {message}
            </div>
          )}
          <button
            className="button button-primary button-full"
            disabled={saving}
          >
            {saving ? "Đang lưu..." : "Lưu hồ sơ"} <Save size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
