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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"success" | "error" | "">("");
  const [message, setMessage] = useState("");

  function updateField(name: keyof typeof initialForm, value: string) {
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: "" }));
    setStatus("");
    setMessage("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requiredFields = ["fullName", "email", "phone", "city", "experience", "startingPrice", "portfolioUrl", "bio"] as const;
    const errors: Record<string, string> = {};
    for (const field of requiredFields) {
      if (!form[field].trim()) errors[field] = "Vui lòng điền thông tin này.";
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errors.email = "Vui lòng nhập địa chỉ email hợp lệ.";
    }
    if (form.bio.trim() && form.bio.trim().length < 30) {
      errors.bio = "Phần giới thiệu cần có ít nhất 30 ký tự.";
    }
    for (const field of ["portfolioUrl", "socialUrl"] as const) {
      const value = form[field].trim();
      if (value) {
        try {
          const url = new URL(value);
          if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
        } catch {
          errors[field] = "Vui lòng nhập đường dẫn hợp lệ bắt đầu bằng http:// hoặc https://.";
        }
      }
    }
    if (!form.services.length) errors.services = "Vui lòng chọn ít nhất một dịch vụ.";
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setStatus("");
      setMessage("");
      const firstInvalid = document.getElementById(Object.keys(errors)[0]);
      firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (firstInvalid instanceof HTMLElement) window.setTimeout(() => firstInvalid.focus(), 250);
      return;
    }
    setBusy(true);
    setFieldErrors({});
    setStatus("");
    setMessage("");

    try {
      const response = await fetch("/api/freelancer-application", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = (await response.json()) as { error?: string; field?: string };
      if (!response.ok) {
        if (result.field) {
          setFieldErrors({ [result.field]: result.error ?? "Vui lòng kiểm tra lại thông tin này." });
          document.getElementById(result.field)?.scrollIntoView({ behavior: "smooth", block: "center" });
          window.setTimeout(() => document.getElementById(result.field!)?.focus(), 250);
          setBusy(false);
          return;
        }
        throw new Error(
          result.error ?? "Chưa thể gửi hồ sơ. Vui lòng thử lại.",
        );
      }
      setStatus("success");
      setMessage("Hồ sơ đã được gửi! Klicky sẽ liên hệ bạn sớm nhất.");
      setForm(initialForm);
      setFieldErrors({});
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
              src="https://i.pinimg.com/1200x/7c/6d/e8/7c6de8df82e49dc9e4d76f303a8081a6.jpg"
              alt="Nghệ sĩ sáng tạo đang làm việc"
            />
          </div>
        </div>
      </section>

      <section className="freelancer-form-section" id="apply">
        <form className="freelancer-form" onSubmit={submit} noValidate>
          <div className="freelancer-form-heading">
            <h3>Đăng ký hồ sơ freelancer</h3>
          </div>

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="fullName">Họ và tên</label>
              <input
                id="fullName"
                aria-invalid={!!fieldErrors.fullName}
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
              {fieldErrors.fullName && <p className="freelancer-field-error">{fieldErrors.fullName}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="email">Email liên hệ</label>
              <input
                id="email"
                aria-invalid={!!fieldErrors.email}
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                placeholder="ban@email.com"
              />
              {fieldErrors.email && <p className="freelancer-field-error">{fieldErrors.email}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="phone">Số điện thoại</label>
              <input
                id="phone"
                aria-invalid={!!fieldErrors.phone}
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="09xx xxx xxx"
              />
              {fieldErrors.phone && <p className="freelancer-field-error">{fieldErrors.phone}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="city">Thành phố / khu vực</label>
              <input
                id="city"
                aria-invalid={!!fieldErrors.city}
                name="city"
                required
                maxLength={100}
                value={form.city}
                onChange={(event) => updateField("city", event.target.value)}
                placeholder="TP. Hồ Chí Minh"
              />
              {fieldErrors.city && <p className="freelancer-field-error">{fieldErrors.city}</p>}
            </div>
            <div className="form-field form-field-wide">
              <label>Dịch vụ</label>
              <div className="role-grid">
                {[
                  ["PHOTOGRAPHY", "Chụp ảnh"],
                  ["MAKEUP", "Makeup"],
                  ["RETOUCH", "Retouch"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    id={value === "PHOTOGRAPHY" ? "services" : undefined}
                    key={value}
                    className={`role-card ${form.services.includes(label) ? "selected" : ""}`}
                    aria-pressed={form.services.includes(label)}
                    onClick={() => {
                      setForm((current) => ({
                        ...current,
                        services: current.services.includes(label)
                          ? current.services.filter(
                              (service) => service !== label,
                            )
                          : [...current.services, label],
                      }));
                      setFieldErrors((current) => ({ ...current, services: "" }));
                      setStatus("");
                      setMessage("");
                    }}
                  >
                    <strong>{label}</strong>
                  </button>
                ))}
              </div>
              {fieldErrors.services && <p className="freelancer-field-error">{fieldErrors.services}</p>}
            </div>
            <div className="form-field form-field-wide">
              <label>Phong cách</label>
              <div className="style-choice-grid">
                {STYLE_OPTIONS.map((style) => (
                  <button
                    type="button"
                    key={style}
                    className={`style-choice ${form.styles.includes(style) ? "selected" : ""}`}
                    aria-pressed={form.styles.includes(style)}
                    onClick={() => {
                      setForm((current) => ({
                        ...current,
                        styles: current.styles.includes(style)
                          ? current.styles.filter((item) => item !== style)
                          : [...current.styles, style],
                      }));
                      setStatus("");
                      setMessage("");
                    }}
                  >
                    <strong>{style}</strong>
                  </button>
                ))}
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="experience">Kinh nghiệm</label>
              <input
                id="experience"
                aria-invalid={!!fieldErrors.experience}
                name="experience"
                required
                maxLength={100}
                value={form.experience}
                onChange={(event) =>
                  updateField("experience", event.target.value)
                }
                placeholder="Ví dụ: 3 năm, 20 dự án"
              />
              {fieldErrors.experience && <p className="freelancer-field-error">{fieldErrors.experience}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="startingPrice">Mức giá khởi điểm (VNĐ)</label>
              <input
                id="startingPrice"
                aria-invalid={!!fieldErrors.startingPrice}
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
              {fieldErrors.startingPrice && <p className="freelancer-field-error">{fieldErrors.startingPrice}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="portfolioUrl">Link portfolio / CV</label>
              <input
                id="portfolioUrl"
                aria-invalid={!!fieldErrors.portfolioUrl}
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
              {fieldErrors.portfolioUrl && <p className="freelancer-field-error">{fieldErrors.portfolioUrl}</p>}
            </div>
            <div className="form-field">
              <label htmlFor="socialUrl">Facebook / Instagram</label>
              <input
                id="socialUrl"
                aria-invalid={!!fieldErrors.socialUrl}
                name="socialUrl"
                type="url"
                maxLength={500}
                value={form.socialUrl}
                onChange={(event) =>
                  updateField("socialUrl", event.target.value)
                }
                placeholder="https://instagram.com/..."
              />
              {fieldErrors.socialUrl && <p className="freelancer-field-error">{fieldErrors.socialUrl}</p>}
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="bio">
                Giới thiệu về bạn và phong cách làm việc
              </label>
              <textarea
                id="bio"
                aria-invalid={!!fieldErrors.bio}
                name="bio"
                required
                minLength={0}
                maxLength={2000}
                rows={5}
                value={form.bio}
                onChange={(event) => updateField("bio", event.target.value)}
                placeholder="Bạn thường làm những dự án nào? Phong cách sáng tạo của bạn là gì?"
              />
              {fieldErrors.bio && <p className="freelancer-field-error">{fieldErrors.bio}</p>}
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
