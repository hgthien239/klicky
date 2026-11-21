import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Camera,
  HeartHandshake,
  Image as ImageIcon,
  MessageCircle,
} from "lucide-react";
import SectionHeading from "@/components/SectionHeading";
import FeaturedArtists from "@/components/FeaturedArtists";
import MotionReveal from "@/components/MotionReveal";

export const metadata: Metadata = {
  title: "Đặt lịch Photographer, Makeup & Retouch tại Việt Nam",
  description:
    "Tìm photographer, makeup artist và retoucher phù hợp với phong cách, khu vực và ngân sách của bạn. Xem portfolio và đặt lịch trên Klicky.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Đặt lịch Photographer, Makeup & Retouch tại Việt Nam | Klicky",
    description:
      "Tìm nghệ sĩ sáng tạo phù hợp, xem portfolio và đặt lịch dịch vụ chụp ảnh, makeup, retouch trên Klicky.",
    url: "/",
  },
};

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="hero-grid">
            <MotionReveal className="hero-copy">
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
            </MotionReveal>
            <MotionReveal className="hero-visual" delay={0.12}>
              <div className="hero-image-main">
                <img
                  src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1200&auto=format&fit=crop&q=90"
                  alt="Editorial portrait photography"
                />
              </div>
              <div className="hero-image-small">
                <img
                  src="https://i.pinimg.com/736x/00/af/b5/00afb527bfd319c2360e0a4df964f88f.jpg"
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
            </MotionReveal>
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
            <MotionReveal className="step-card">
              <span className="step-number">01: TÌM KIẾM</span>
              <h3>Tìm đúng người</h3>
              <p>
                Lọc theo dịch vụ, phong cách, khu vực và ngân sách. Xem
                portfolio cùng các gói dịch vụ của nghệ sĩ trước khi quyết định.
              </p>
              <div className="step-icon">
                <Camera size={20} />
              </div>
            </MotionReveal>
            <MotionReveal className="step-card" delay={0.08}>
              <span className="step-number">02: NHẮN TIN</span>
              <h3>Trao đổi cùng nghệ sĩ</h3>
              <p>
                Nhắn tin trực tiếp để trao đổi nhu cầu và thống nhất các chi
                tiết trước khi đặt lịch.
              </p>
              <div className="step-icon">
                <MessageCircle size={20} />
              </div>
            </MotionReveal>
            <MotionReveal className="step-card" delay={0.16}>
              <span className="step-number">03: ĐẶT LỊCH</span>
              <h3>Đặt lịch rõ ràng</h3>
              <p>Chọn gói, ngày, khung giờ phù hợp và đặt cọc trước 30%.</p>
              <div className="step-icon">
                <HeartHandshake size={20} />
              </div>
            </MotionReveal>
            <MotionReveal className="step-card" delay={0.24}>
              <span className="step-number">04: GẶP MẶT & LÀM VIỆC</span>
              <h3>Làm việc trực tiếp</h3>
              <p>Gặp gỡ nghệ sĩ và có một buổi làm việc tuyệt vời!</p>
              <div className="step-icon">
                <ImageIcon size={20} />
              </div>
            </MotionReveal>
          </div>
        </div>
      </section>

      <FeaturedArtists />
    </>
  );
}
