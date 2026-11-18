"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Instagram,
  Palette,
  Send,
} from "lucide-react";
import { STYLE_OPTIONS } from "@/lib/options";

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  stageName: "",
  city: "",
  services: [] as string[],
  styles: [] as string[],
  experience: "",
  startingPrice: "",
  portfolioUrl: "",
  socialUrl: "",
  bio: "",
  honeypot: "",
};

export default function FreelancerPage() {
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"success" | "error" | "">("");
  const [message, setMessage] = useState("");

  function updateField(name: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
    setStatus("");
    setMessage("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.services.length === 0) {
      setStatus("error");
      setMessage("Vui lòng chọn ít nhất một dịch vụ.");
      return;
    }
    setBusy(true);
    setStatus("");
    setMessage("");

    try {
      const response = await fetch("/api/freelancer-application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(
          result.error ?? "Chưa thể gửi hồ sơ. Vui lòng thử lại.",
        );
      }
      setStatus("success");
      setMessage("Hồ sơ đã được gửi! Klicky sẽ liên hệ bạn sớm nhất.");
      setForm(initialForm);
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Đã có lỗi xảy ra. Vui lòng thử lại sau.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="freelancer-hero">
        <div className="container freelancer-hero-grid">
          <div className="freelancer-hero-copy">
            <span className="eyebrow">Dành cho các nghệ sĩ tự do</span>
            <h1>Hãy để bạn được nhiều người biết đến!</h1>
            <a className="button button-primary" href="#apply">
              Gửi hồ sơ ngay <ArrowRight size={16} />
            </a>
          </div>
          <div className="freelancer-hero-image">
            <img
              src="https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=1200&auto=format&fit=crop&q=85"
              alt="Nghệ sĩ sáng tạo đang làm việc"
            />
          </div>
        </div>
      </section>

      <section className="freelancer-form-section" id="apply">
        <form className="freelancer-form" onSubmit={submit}>
          <div className="freelancer-form-heading">
            <h3>Đăng ký hồ sơ freelancer</h3>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="fullName">Họ và tên</label>
              <input
                id="fullName"
                name="fullName"
                autoComplete="name"
                required
                maxLength={100}
                value={form.fullName}
                onChange={(event) =>
                  updateField("fullName", event.target.value)
                }
                placeholder="Nguyễn Minh Anh"
              />
            </div>
            <div className="form-field">
              <label htmlFor="stageName">Tên hiển thị / nghệ danh</label>
              <input
                id="stageName"
                name="stageName"
                required
                maxLength={80}
                value={form.stageName}
                onChange={(event) =>
                  updateField("stageName", event.target.value)
                }
                placeholder="Tên bạn muốn xuất hiện trên Klicky"
              />
            </div>
            <div className="form-field">
              <label htmlFor="email">Email liên hệ</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                placeholder="ban@email.com"
              />
            </div>
            <div className="form-field">
              <label htmlFor="phone">Số điện thoại</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="09xx xxx xxx"
              />
            </div>
            <div className="form-field">
              <label htmlFor="city">Thành phố / khu vực</label>
              <input
                id="city"
                name="city"
                required
                maxLength={100}
                value={form.city}
                onChange={(event) => updateField("city", event.target.value)}
                placeholder="TP. Hồ Chí Minh"
              />
            </div>
            <div className="form-field form-field-wide">
              <label>Dịch vụ (có thể chọn nhiều)</label>
              {[
                ["PHOTOGRAPHY", "Chụp ảnh"],
                ["MAKEUP", "Makeup"],
                ["RETOUCH", "Retouch"],
              ].map(([value, label]) => (
                <label className="filter-check" key={value}>
                  <input
                    type="checkbox"
                    checked={form.services.includes(label)}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        services: event.target.checked
                          ? [...current.services, label]
                          : current.services.filter(
                              (service) => service !== label,
                            ),
                      }));
                      setStatus("");
                      setMessage("");
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="form-field form-field-wide">
              <label>Phong cách (có thể chọn nhiều)</label>
              {STYLE_OPTIONS.map((style) => (
                <label className="filter-check" key={style}>
                  <input
                    type="checkbox"
                    checked={form.styles.includes(style)}
                    onChange={(event) => {
                      setForm((current) => ({
                        ...current,
                        styles: event.target.checked
                          ? [...current.styles, style]
                          : current.styles.filter((item) => item !== style),
                      }));
                      setStatus("");
                      setMessage("");
                    }}
                  />
                  {style}
                </label>
              ))}
            </div>
            <div className="form-field">
              <label htmlFor="experience">Kinh nghiệm</label>
              <input
                id="experience"
                name="experience"
                required
                maxLength={100}
                value={form.experience}
                onChange={(event) =>
                  updateField("experience", event.target.value)
                }
                placeholder="Ví dụ: 3 năm, 20 dự án"
              />
            </div>
            <div className="form-field">
              <label htmlFor="startingPrice">Mức giá khởi điểm (VNĐ)</label>
              <input
                id="startingPrice"
                name="startingPrice"
                inputMode="numeric"
                required
                maxLength={40}
                value={form.startingPrice}
                onChange={(event) =>
                  updateField("startingPrice", event.target.value)
                }
                placeholder="Ví dụ: 1.500.000 / buổi"
              />
            </div>
            <div className="form-field">
              <label htmlFor="portfolioUrl">Link portfolio / CV</label>
              <input
                id="portfolioUrl"
                name="portfolioUrl"
                type="url"
                required
                maxLength={500}
                value={form.portfolioUrl}
                onChange={(event) =>
                  updateField("portfolioUrl", event.target.value)
                }
                placeholder="https://..."
              />
            </div>
            <div className="form-field">
              <label htmlFor="socialUrl">Facebook / Instagram</label>
              <input
                id="socialUrl"
                name="socialUrl"
                type="url"
                maxLength={500}
                value={form.socialUrl}
                onChange={(event) =>
                  updateField("socialUrl", event.target.value)
                }
                placeholder="https://instagram.com/..."
              />
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="bio">
                Giới thiệu về bạn và phong cách làm việc
              </label>
              <textarea
                id="bio"
                name="bio"
                required
                minLength={0}
                maxLength={2000}
                rows={5}
                value={form.bio}
                onChange={(event) => updateField("bio", event.target.value)}
                placeholder="Bạn thường làm những dự án nào? Phong cách sáng tạo của bạn là gì?"
              />
            </div>
          </div>

          <input
            className="freelancer-honeypot"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={form.honeypot}
            onChange={(event) => updateField("honeypot", event.target.value)}
          />

          {message && (
            <div className={`freelancer-form-message ${status}`} role="status">
              {status === "success" && <CheckCircle2 size={18} />}
              <span>{message}</span>
            </div>
          )}
          <button
            className="button button-primary freelancer-submit"
            type="submit"
            disabled={busy}
          >
            {busy ? "Đang gửi hồ sơ..." : "Gửi hồ sơ freelancer"}
            <Send size={16} />
          </button>
          <p className="freelancer-form-footnote">
            Bằng việc gửi hồ sơ, bạn đồng ý để Klicky liên hệ về cơ hội hợp tác.
          </p>
        </form>
      </section>
    </>
  );
}
