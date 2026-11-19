import Link from "next/link";
import Logo from "@/components/Logo";
import { Instagram, Facebook, ArrowUpRight } from "lucide-react";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Logo />
          <p>Nền tảng kết nối khách hàng với các nghệ sĩ hình ảnh độc lập.</p>
          <div className="social-row">
            <a href="https://instagram.com" aria-label="Instagram">
              <Instagram size={18} />
            </a>
            <a href="https://facebook.com" aria-label="Facebook">
              <Facebook size={18} />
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
          <Link href="/#how-it-works">Cách hoạt động</Link>
          <Link href="/dashboard">Quản lý lịch hẹn</Link>
          <Link href="/freelancer">Trở thành freelancer</Link>
        </div>
        <div className="footer-contact">
          <span className="footer-heading">Về chúng tôi</span>
          <a href="mailto:hello@klicky.vn">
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
