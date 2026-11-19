"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { signIn, signUp, signInGoogle } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email, password);
      } else {
        await signUp(name, email, password);
      }
      const redirectTo = new URLSearchParams(window.location.search).get(
        "redirect",
      );
      router.replace(redirectTo?.startsWith("/") ? redirectTo : "/");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Không thể đăng nhập. Vui lòng thử lại.";
      if (
        message.includes("xác thực email") ||
        message.includes("Email chưa được xác thực")
      ) {
        setNotice(message);
        setMode("login");
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await signInGoogle();
      const redirectTo = new URLSearchParams(window.location.search).get(
        "redirect",
      );
      router.replace(redirectTo?.startsWith("/") ? redirectTo : "/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google Sign-In chưa khả dụng.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <img
          src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=1200&auto=format&fit=crop&q=85"
          alt="Portrait photography"
        />
        <div className="auth-visual-copy">
          <span className="eyebrow">YOUR CREATIVE SPACE</span>
          <h2>
            Find the people
            <br />
            behind the picture.
          </h2>
          <p>
            Meet independent creatives, book with clarity, and keep every detail
            in one place.
          </p>
        </div>
      </div>
      <div className="auth-side">
        <div className="auth-card">
          <div className="auth-mode">
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
                setNotice("");
              }}
            >
              Đăng nhập
            </button>
            <button
              className={mode === "signup" ? "active" : ""}
              onClick={() => {
                setMode("signup");
                setError("");
                setNotice("");
              }}
            >
              Tạo tài khoản
            </button>
          </div>
          <form className="auth-form" onSubmit={submit}>
            {mode === "signup" && (
              <div className="form-field">
                <label>Họ và tên</label>
                <input
                  className="auth-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tên hiển thị"
                  autoComplete="name"
                  required
                />
              </div>
            )}
            <div className="form-field">
              <label>Email</label>
              <input
                className="auth-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@email.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="form-field">
              <label>Mật khẩu</label>
              <div style={{ position: "relative" }}>
                <input
                  className="auth-input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Hiện mật khẩu"
                  style={{
                    position: "absolute",
                    right: 13,
                    top: 13,
                    border: 0,
                    background: "transparent",
                    color: "var(--muted)",
                    cursor: "pointer",
                  }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {error && <div className="auth-error">{error}</div>}
            {notice && (
              <div className="toast-inline" role="status">
                {notice}
              </div>
            )}
            <button
              className="button button-primary button-full"
              disabled={busy}
            >
              {busy
                ? "Đang xử lý..."
                : mode === "login"
                  ? "Đăng nhập"
                  : "Tạo tài khoản"}
            </button>
          </form>
          <div className="auth-split">hoặc tiếp tục với</div>
          <button className="google-button" onClick={google} disabled={busy}>
            <span className="google-g">G</span> Google
          </button>
        </div>
      </div>
    </div>
  );
}
