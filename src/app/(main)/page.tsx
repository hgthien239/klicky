import Link from "next/link";
import {
  ArrowUpRight,
  Camera,
  Check,
  HeartHandshake,
  Image as ImageIcon,
} from "lucide-react";
import SearchBar from "@/components/SearchBar";
import SectionHeading from "@/components/SectionHeading";
import ArtistCard from "@/components/ArtistCard";
import { seedArtists } from "@/lib/seedData";

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <div className="hero-copy">
              <h1>
                Tìm kiếm nghệ sĩ
                <br />
                <em>phù hợp</em> với bạn.
              </h1>
              <div className="hero-cta-row">
                <Link href="/explore" className="button button-primary">
                  Tìm freelancer <ArrowUpRight size={17} />
                </Link>
              </div>
            </div>
            <div className="hero-visual">
              <div className="hero-image-main">
                <img
                  src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&auto=format&fit=crop&q=90"
                  alt="Editorial portrait photography"
                />
              </div>
              <div className="hero-image-small">
                <img
                  src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=700&auto=format&fit=crop&q=85"
                  alt="Beauty portrait"
                />
              </div>
              <div className="hero-stamp">
                GOOD
                <br />
                WORK
                <br />
                FEELS
                <br />
                LIKE YOU
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-soft" id="how-it-works">
        <div className="container">
          <SectionHeading
            eyebrow="CÁCH BẠN TÌM THẤY NGHỆ SĨ CỦA MÌNH"
            title="Quy trình tại Klicky"
          />
          <div className="step-grid">
            <div className="step-card">
              <span className="step-number">01: TÌM KIẾM</span>
              <h3>Tìm đúng người</h3>
              <p>
                Lọc theo dịch vụ, phong cách, khu vực và ngân sách. Xem
                portfolio cùng các gói dịch vụ của nghệ sĩ trước khi quyết định.
              </p>
              <div className="step-icon">
                <Camera size={20} />
              </div>
            </div>
            <div className="step-card">
              <span className="step-number">02: ĐẶT LỊCH</span>
              <h3>Đặt lịch rõ ràng</h3>
              <p>Chọn gói, ngày, khung giờ phù hợp và đặt cọc trước 30%.</p>
              <div className="step-icon">
                <HeartHandshake size={20} />
              </div>
            </div>
            <div className="step-card">
              <span className="step-number">03: GẶP MẶT & LÀM VIỆC</span>
              <h3>Làm việc trực tiếp</h3>
              <p>Gặp gỡ nghệ sĩ và có một buổi làm việc tuyệt vời!</p>
              <div className="step-icon">
                <ImageIcon size={20} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-soft">
        <div className="container">
          <SectionHeading
            eyebrow="Có thể bạn sẽ quan tâm"
            title="Một vài nghệ sĩ đang được yêu thích trên Klicky"
            link="/explore"
          />
          <div className="artist-grid">
            {seedArtists.slice(0, 3).map((artist) => (
              <ArtistCard key={artist.uid} artist={artist} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
