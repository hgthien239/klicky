"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, Camera, SlidersHorizontal } from "lucide-react";
import { STYLE_OPTIONS } from "@/lib/options";

const serviceOptions = [
  { value: "PHOTOGRAPHY", label: "Chụp ảnh" },
  { value: "MAKEUP", label: "Makeup" },
  { value: "RETOUCH", label: "Retouch" },
];

export default function SearchBar({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [services, setServices] = useState<string[]>([]);
  const [styles, setStyles] = useState<string[]>([]);
  const [district, setDistrict] = useState("");
  const [budget, setBudget] = useState("");
  function submit(event: React.FormEvent) {
    event.preventDefault();
    const query = new URLSearchParams();
    services.forEach((service) => query.append("service", service));
    styles.forEach((style) => query.append("style", style));
    if (district) query.set("district", district);
    if (budget) query.set("budget", budget);
    router.push(`/explore${query.size ? `?${query.toString()}` : ""}`);
  }
  return (
    <form
      className={`search-panel ${compact ? "search-panel-compact" : ""}`}
      onSubmit={submit}
    >
      <details className="search-field service-filter">
        <summary aria-label="Chọn dịch vụ">
          <span className="search-icon">
            <Camera size={17} />
          </span>
          <span className="service-filter-summary-content">
            <span className="search-field-label">Dịch vụ</span>
            <span className="service-filter-value">
              {services.length
                ? `Đã chọn ${services.length}`
                : "Tất cả dịch vụ"}
            </span>
          </span>
        </summary>
        <div className="service-filter-options">
          {serviceOptions.map((option) => (
            <label className="filter-check" key={option.value}>
              <input
                type="checkbox"
                checked={services.includes(option.value)}
                onChange={(event) =>
                  setServices((current) =>
                    event.target.checked
                      ? [...current, option.value]
                      : current.filter((service) => service !== option.value),
                  )
                }
              />
              {option.label}
            </label>
          ))}
        </div>
      </details>
      <span className="search-divider" />
      <details className="search-field service-filter">
        <summary aria-label="Chọn phong cách">
          <span className="search-icon">
            <SlidersHorizontal size={17} />
          </span>
          <span className="service-filter-summary-content">
            <span className="search-field-label">Phong cách</span>
            <span className="service-filter-value">
              {styles.length ? `Đã chọn ${styles.length}` : "Tất cả phong cách"}
            </span>
          </span>
        </summary>
        <div className="service-filter-options style-filter-options">
          {STYLE_OPTIONS.map((style) => (
            <label className="filter-check" key={style}>
              <input
                type="checkbox"
                checked={styles.includes(style)}
                onChange={(event) =>
                  setStyles((current) =>
                    event.target.checked
                      ? [...current, style]
                      : current.filter((item) => item !== style),
                  )
                }
              />
              {style}
            </label>
          ))}
        </div>
      </details>
      <span className="search-divider" />
      <label className="search-field">
        <span className="search-icon">
          <MapPin size={17} />
        </span>
        <span className="search-field-content">
          <span className="search-field-label">Khu vực</span>
          <select
            aria-label="Khu vực"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          >
            <option value="">TP. Hồ Chí Minh</option>
            {[
              "Bình Thạnh",
              "Quận 1",
              "Quận 3",
              "Phú Nhuận",
              "Thủ Đức",
              "Tân Bình",
            ].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </span>
      </label>
      <span className="search-divider" />
      <label className="search-field search-budget">
        <span className="search-field-content">
          <span className="search-field-label">Ngân sách</span>
          <select
            aria-label="Ngân sách"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
          >
            <option value="">Mọi mức giá</option>
            <option value="under500">Dưới 500.000đ</option>
            <option value="500-1500">500.000đ – 1,5tr</option>
            <option value="1500-3000">1,5tr – 3tr</option>
            <option value="over3000">Trên 3tr</option>
          </select>
        </span>
      </label>
      <button className="search-submit" type="submit" aria-label="Tìm kiếm">
        <Search size={19} />
      </button>
    </form>
  );
}
