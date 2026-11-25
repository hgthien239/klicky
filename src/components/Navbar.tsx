"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Menu,
  MessageCircle,
  Moon,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import Logo from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import AccountModal from "@/components/AccountModal";
import { useMessaging, readLastConversationId } from "@/context/MessagingContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { unreadCount, conversations } = useMessaging();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const openAccount = () => setAccountOpen(true);
    window.addEventListener("klicky:open-account", openAccount);
    return () => window.removeEventListener("klicky:open-account", openAccount);
  }, []);

  async function signOutFromAccount() {
    await logout();
    setAccountOpen(false);
    router.push("/");
  }

  // Nút tin nhắn: ưu tiên cuộc trò chuyện gần nhất (live → cache)
  function handleMessagesClick(e: React.MouseEvent) {
    e.preventDefault();
    setOpen(false);
    if (window.matchMedia("(max-width: 760px)").matches) {
      router.push("/messages");
      return;
    }
    const liveId = conversations[0]?.id;
    const cachedId = readLastConversationId();
    const target = liveId ?? cachedId;
    if (target) {
      router.push(`/messages/${target}`);
    } else {
      router.push("/messages");
    }
  }

  const links = [
    { href: "/explore", label: "Khám phá" },
    { href: "/news", label: "Tin tức" },
    { href: "/freelancer", label: "Trở thành Freelancer" },
  ];
  return (
    <>
      <header className="site-header">
        <div className="nav-shell">
          <Logo />
          <nav className={`nav-links ${open ? "nav-links-open" : ""}`}>
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={
                  pathname === item.href ||
                  (item.href === "/news" && pathname.startsWith("/news")) ||
                  (item.href === "/freelancer" &&
                    pathname.startsWith("/freelancer"))
                    ? "active"
                    : ""
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="nav-actions">
            <button
              className="icon-button theme-toggle"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Chuyển sang giao diện sáng"
                  : "Chuyển sang giao diện tối"
              }
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <a
              href="/messages"
              className={`icon-button nav-messages ${pathname.startsWith("/messages") ? "active" : ""}`}
              aria-label={
                unreadCount > 0
                  ? `Tin nhắn, ${unreadCount} tin chưa đọc`
                  : "Tin nhắn"
              }
              onClick={handleMessagesClick}
            >
              <MessageCircle size={18} />
              {unreadCount > 0 && (
                <span className="nav-unread-badge">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </a>
            {user ? (
              <div className="nav-user-wrap">
                <Link href="/dashboard" className="nav-account">
                  <span className="avatar-mini">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" />
                    ) : (
                      <UserRound size={16} />
                    )}
                  </span>
                  <span>{user.fullName.split(" ").slice(-2).join(" ")}</span>
                </Link>
              </div>
            ) : (
              <Link href="/login" className="nav-login">
                Đăng nhập <ArrowUpRight size={15} />
              </Link>
            )}
            <button
              className="icon-button mobile-menu"
              onClick={() => setOpen(!open)}
              aria-label="Mở menu"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
      {accountOpen && user && (
        <AccountModal
          user={user}
          onClose={() => setAccountOpen(false)}
          onLogout={signOutFromAccount}
        />
      )}
    </>
  );
}

