"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { signIn, signUp, signInGoogle } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    success?: boolean;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setDialog(null);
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
      const code = (err as { code?: string })?.code;
      if (
        code === "auth/email-not-verified" ||
        code === "auth/verification-email-sent"
      ) {
        setDialog({
          title:
            code === "auth/email-not-verified"
              ? "Email chưa được xác thực"
              : "Kiểm tra email của bạn",
          message:
            code === "auth/email-not-verified"
              ? "Klicky đã gửi lại liên kết xác thực. Hãy kiểm tra hộp thư và xác thực email trước khi đăng nhập."
              : "Tài khoản đã được tạo. Hãy mở liên kết xác thực trong email trước khi đăng nhập.",
          success: code === "auth/verification-email-sent",
        });
        setMode("login");
      } else {
        const messages: Record<string, string> = {
          "auth/invalid-credential":
            "Email hoặc mật khẩu chưa chính xác. Vui lòng kiểm tra lại.",
          "auth/user-not-found": "Không tìm thấy tài khoản với email này.",
          "auth/wrong-password": "Mật khẩu chưa chính xác. Vui lòng thử lại.",
          "auth/invalid-email": "Địa chỉ email chưa hợp lệ.",
          "auth/user-disabled": "Tài khoản này hiện đã bị vô hiệu hóa.",
          "auth/too-many-requests":
            "Bạn đã thử quá nhiều lần. Vui lòng đợi một chút rồi thử lại.",
          "auth/network-request-failed":
            "Không thể kết nối. Vui lòng kiểm tra mạng và thử lại.",
          "auth/email-already-in-use":
            "Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.",
          "auth/weak-password":
            "Mật khẩu chưa đủ mạnh. Hãy dùng ít nhất 6 ký tự.",
          "auth/popup-closed-by-user":
            "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.",
          "auth/popup-blocked":
            "Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.",
        };
        setDialog({
          title:
            mode === "login"
              ? "Không thể đăng nhập"
              : "Không thể tạo tài khoản",
          message:
            messages[code ?? ""] ??
            "Đã xảy ra lỗi. Vui lòng kiểm tra thông tin và thử lại.",
        });
      }
    } finally {
      setBusy(false);
    }
  }
  async function google() {
    setDialog(null);
    setBusy(true);
    try {
      await signInGoogle();
      const redirectTo = new URLSearchParams(window.location.search).get(
        "redirect",
      );
      router.replace(redirectTo?.startsWith("/") ? redirectTo : "/");
    } catch (err) {
      const code = (err as { code?: string })?.code;
      setDialog({
        title: "Không thể đăng nhập bằng Google",
        message:
          code === "auth/popup-closed-by-user"
            ? "Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất."
            : code === "auth/popup-blocked"
              ? "Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại."
              : code === "auth/network-request-failed"
                ? "Không thể kết nối. Vui lòng kiểm tra mạng và thử lại."
                : "Đăng nhập Google chưa khả dụng. Vui lòng thử lại sau.",
      });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <img
          src="https://i.pinimg.com/1200x/81/84/69/818469bc3ecbff80b4e3063601a5d689.jpg"
          alt="Portrait photography"
        />
        <div className="auth-visual-copy">
          <span className="eyebrow">KHÔNG GIAN SÁNG TẠO</span>
          <h2>
            Tìm những người đằng
            <br />
            sau từng khung hình
          </h2>
          <p>
            Kết nối với nghệ sĩ hình ảnh tự do, đặt lịch rõ ràng và lưu giữ mọi
            chi tiết tại cùng một nơi.
          </p>
        </div>{" "}
      </div>
      <div className="auth-side">
        <div className="auth-card">
          <div className="auth-mode">
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setDialog(null);
              }}
            >
              Đăng nhập
            </button>
            <button
              className={mode === "signup" ? "active" : ""}
              onClick={() => {
                setMode("signup");
                setDialog(null);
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
      {dialog && (
        <div
          className="auth-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialog(null);
          }}
        >
          <section
            className="auth-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="auth-dialog-title"
            aria-describedby="auth-dialog-message"
          >
            <button
              className="auth-dialog-close"
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setDialog(null)}
            >
              <X size={18} />
            </button>
            <span
              className={`auth-dialog-icon ${dialog.success ? "success" : "error"}`}
            >
              {dialog.success ? (
                <CheckCircle2 size={23} />
              ) : (
                <AlertCircle size={23} />
              )}
            </span>
            <h2 id="auth-dialog-title">{dialog.title}</h2>
            <p id="auth-dialog-message">{dialog.message}</p>
            <button
              className="button button-primary button-full"
              type="button"
              onClick={() => setDialog(null)}
            >
              Đã hiểu
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
