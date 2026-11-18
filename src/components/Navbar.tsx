"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, Moon, Sun, UserRound, X } from "lucide-react";
import Logo from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import AccountModal from "@/components/AccountModal";

export default function Navbar() {
  const { user, logout } = useAuth();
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

  const links = [
    { href: "/explore", label: "Khám phá" },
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
                <button
                  className="nav-logout"
                  onClick={async () => {
                    await logout();
                    router.push("/");
                  }}
                >
                  Đăng xuất
                </button>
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
