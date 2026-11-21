import Link from "next/link";
import Logo from "@/components/Logo";
import { Instagram, Facebook, ArrowUpRight } from "lucide-react";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Logo light />
          <p>Nền tảng kết nối khách hàng với các nghệ sĩ hình ảnh độc lập.</p>
          <div className="social-row">
            <a
              href="https://instagram.com/klicky.official"
              aria-label="Instagram"
            >
              <Instagram size={18} />
            </a>
            <a
              href="https://www.facebook.com/profile.php?id=61596341415650"
              aria-label="Facebook"
            >
              <Facebook size={18} />
            </a>
            <a
              href="https://www.tiktok.com/@klickyofficial"
              aria-label="TikTok"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
              </svg>
            </a>
          </div>
        </div>
        <div className="footer-col">
          <span className="footer-heading">Khám phá</span>
          <Link href="/explore?service=PHOTOGRAPHY">Chụp ảnh</Link>
          <Link href="/explore?service=MAKEUP">Makeup</Link>
          <Link href="/explore?service=RETOUCH">Retouch</Link>
        </div>
        <div className="footer-col">
          <span className="footer-heading">Klicky</span>
          <Link href="/news">Tin tức</Link>
          <Link href="/#how-it-works">Cách hoạt động</Link>
          <Link href="/dashboard">Quản lý lịch hẹn</Link>
          <Link href="/freelancer">Trở thành freelancer</Link>
        </div>
        <div className="footer-contact">
          <span className="footer-heading">Về chúng tôi</span>
          <a href="mailto:klicky.ftuhcmc@gmail.com">
            klicky.ftuhcmc@gmail.com <ArrowUpRight size={15} />
          </a>
          <span>+84 816 128 102</span>
          <span>15 D5, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh</span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 Klicky. All rights reserved.</span>
      </div>
    </footer>
  );
}
