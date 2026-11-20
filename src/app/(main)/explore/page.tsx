"use client";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import ArtistCard from "@/components/ArtistCard";
import { getArtists } from "@/lib/data";
import { STYLE_OPTIONS } from "@/lib/options";
import type { Artist } from "@/types";
import { useLoadingProgress } from "@/context/LoadingProgressContext";

const serviceOptions = [
  { value: "PHOTOGRAPHY", label: "Chụp ảnh" },
  { value: "MAKEUP", label: "Makeup" },
  { value: "RETOUCH", label: "Retouch" },
];
const districts = [
  "Bình Thạnh",
  "Quận 1",
  "Quận 3",
  "Phú Nhuận",
  "Thủ Đức",
  "Tân Bình",
];
export default function ExplorePage() {
  const [artists, setArtists] = useState<Artist[]>([]);
  const [loading, setLoading] = useState(true);
  useLoadingProgress(loading);
  const [search, setSearch] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [styles, setStyles] = useState<string[]>([]);
  const [district, setDistrict] = useState("");
  const [budget, setBudget] = useState("");
  const [sort, setSort] = useState("recommended");
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setServices(params.getAll("service"));
    setStyles(params.getAll("style"));
    setDistrict(params.get("district") ?? "");
    setBudget(params.get("budget") ?? "");
    getArtists()
      .then(setArtists)
      .finally(() => setLoading(false));
  }, []);
  const filtered = useMemo(() => {
    let result = artists.filter((artist) => {
      const matchesSearch =
        !search ||
        `${artist.stageName} ${artist.bio} ${artist.styles.join(" ")}`
          .toLowerCase()
          .includes(search.toLowerCase());
      const matchesService = services.every((service) =>
        artist.services.includes(service as Artist["services"][number]),
      );
      const matchesStyle = styles.every((style) =>
        artist.styles.includes(style),
      );
      const matchesDistrict = !district || artist.district === district;
      const price = artist.startingPrice;
      const matchesBudget =
        !budget ||
        (budget === "under500"
          ? price < 500000
          : budget === "500-1500"
            ? price >= 500000 && price <= 1500000
            : budget === "1500-3000"
              ? price > 1500000 && price <= 3000000
              : price > 3000000);
      return (
        matchesSearch &&
        matchesService &&
        matchesStyle &&
        matchesDistrict &&
        matchesBudget
      );
    });
    if (sort === "price-low")
      result = [...result].sort((a, b) => a.startingPrice - b.startingPrice);
    if (sort === "price-high")
      result = [...result].sort((a, b) => b.startingPrice - a.startingPrice);
    if (sort === "rating")
      result = [...result].sort((a, b) => b.ratingAvg - a.ratingAvg);
    return result;
  }, [artists, search, services, styles, district, budget, sort]);
  function clearFilters() {
    setSearch("");
    setServices([]);
    setStyles([]);
    setDistrict("");
    setBudget("");
  }
  return (
    <div className="container">
      <div className="page-hero">
        <h1>Tìm kiếm nghệ sĩ của bạn</h1>
      </div>
      <div className="explore-layout">
        <aside className={`filter-panel${filtersOpen ? " filters-open" : ""}`}>
          <div className="filter-heading">
            <strong>
              <SlidersHorizontal
                size={14}
                style={{ display: "inline", marginRight: 7 }}
              />{" "}
              Bộ lọc
            </strong>
            <div className="filter-heading-actions">
              <button onClick={clearFilters}>Đặt lại</button>
              <button
                type="button"
                className="filter-toggle"
                aria-label={filtersOpen ? "Thu gọn bộ lọc" : "Mở bộ lọc"}
                aria-expanded={filtersOpen}
                aria-controls="explore-filter-options"
                onClick={() => setFiltersOpen((current) => !current)}
              >
                <ChevronDown size={18} />
              </button>
            </div>
          </div>
          <div className="filter-panel-content" id="explore-filter-options">
            <div className="filter-group">
              <h4>Dịch vụ</h4>
              <div className="filter-options">
                {serviceOptions.map((option) => (
                  <label className="filter-check" key={option.value}>
                    <input
                      type="checkbox"
                      checked={services.includes(option.value)}
                      onChange={(event) =>
                        setServices((current) =>
                          event.target.checked
                            ? [...current, option.value]
                            : current.filter(
                                (service) => service !== option.value,
                              ),
                        )
                      }
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <h4>Phong cách</h4>
              <div className="filter-options">
                {STYLE_OPTIONS.map((option) => (
                  <label className="filter-check" key={option}>
                    <input
                      type="checkbox"
                      checked={styles.includes(option)}
                      onChange={(event) =>
                        setStyles((current) =>
                          event.target.checked
                            ? [...current, option]
                            : current.filter((style) => style !== option),
                        )
                      }
                    />
                    {option}
                  </label>
                ))}
              </div>
            </div>
            <div className="filter-group">
              <h4>Khu vực</h4>
              <select
                className="filter-select"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              >
                <option value="">Tất cả khu vực</option>
                {districts.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <h4>Ngân sách</h4>
              <select
                className="filter-select"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              >
                <option value="">Mọi mức giá</option>
                <option value="under500">Dưới 500.000đ</option>
                <option value="500-1500">500.000đ – 1,5tr</option>
                <option value="1500-3000">1,5tr – 3tr</option>
                <option value="over3000">Trên 3tr</option>
              </select>
            </div>
          </div>
        </aside>
        <section>
          <div className="explore-results-head">
            <div>
              <h2>Freelancer</h2>
              <p>{!loading && `${filtered.length} hồ sơ phù hợp`}</p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <div className="search-field" style={{ padding: 0, width: 160 }}>
                <Search size={15} color="var(--muted)" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tên, phong cách..."
                  style={{
                    width: "100%",
                    border: 0,
                    outline: 0,
                    background: "transparent",
                    fontSize: 10,
                    color: "var(--ink)",
                  }}
                />
              </div>
              <select
                className="sort-select"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="recommended">Đề xuất</option>
                <option value="rating">Đánh giá cao</option>
                <option value="price-low">Giá thấp đến cao</option>
                <option value="price-high">Giá cao đến thấp</option>
              </select>
            </div>
          </div>
          {loading ? null : filtered.length ? (
            <div className="explore-grid">
              {filtered.map((artist) => (
                <ArtistCard key={artist.uid} artist={artist} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>Chưa tìm thấy hồ sơ phù hợp</h3>
              <p>Thử thay đổi một vài tiêu chí lọc.</p>
              <button
                className="button button-secondary button-small"
                onClick={clearFilters}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
