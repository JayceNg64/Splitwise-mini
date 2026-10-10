import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { api } from "../../shared/lib/api";
import { useApp } from "../../app/providers";
import { ThemeToggle } from "../../shared/ui/ThemeToggle";
import {
  Avatar,
  Badge,
  Button,
  ErrorText,
  Field,
  Icon,
  Notice,
  ScreenContext,
} from "../../shared/ui";
export function AuthView({
  email = false,
  otp,
}: {
  email?: boolean;
  otp?: ReactNode;
}) {
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    void api<{ enabled: boolean }>("/auth/google/status")
      .then((r) => setGoogle(r.enabled))
      .catch(() => {});
  }, []);
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { requestOtp } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    const returnTo = location.state?.returnTo;
    if (
      typeof returnTo === "string" &&
      returnTo.startsWith("/") &&
      !returnTo.startsWith("//")
    )
      sessionStorage.setItem("splitwise.login.returnTo", returnTo);
  }, [location.state]);
  return (
    <ScreenContext.Provider value={email ? "15:16238" : "15:16164"}>
      <div className="auth">
        <section className="auth-intro">
          <Link to="/welcome" className="brand">
            <span className="brand-mark">
              <Icon name="Split" />
            </span>
            Splitwise-mini
          </Link>
          <div className="auth-message">
            <div>
              <Badge icon="Sparkles">TÀI CHÍNH NHÓM, NHẸ NHÀNG HƠN</Badge>
            </div>
            <h1>Chia chi phí rõ ràng. Giữ chuyến đi vui vẻ.</h1>
            <p>
              Theo dõi ai đã trả, ai còn nợ và hoàn trả minh bạch — không cần
              bảng tính rối rắm.
            </p>
            <div className="auth-illustration">
              <div className="auth-friends">
                <small>ĐÀ LẠT THÁNG 10</small>
                <div className="avatar-stack">
                  {["Minh", "Lan", "Huy", "An"].map((name) => (
                    <Avatar
                      key={name}
                      member={{ id: name.toLowerCase(), name }}
                    />
                  ))}
                </div>
                <p>6.435.000 ₫</p>
                <span>đã được ghi nhận cùng nhau</span>
              </div>
              <div className="auth-transfers">
                {[
                  ["Huy", "Minh", "500.000"],
                  ["An", "Minh", "375.000"],
                  ["An", "Lan", "200.000"],
                ].map(([from, to, amount], i) => (
                  <div className="auth-transfer" key={i}>
                    <span className="avatar small sand">{from[0]}</span>
                    <span>{from}</span>
                    <Icon name="ArrowRight" />
                    <span>{to}</span>
                    <span className="amount">{amount} ₫</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <footer>© 2026 Splitwise-mini · Riêng tư và minh bạch</footer>
        </section>
        <section className="auth-form-side">
          <div className="auth-step">
            <ThemeToggle />
            <span>{otp ? "BƯỚC 2 / 2" : email ? "BƯỚC 1 / 2" : "BẮT ĐẦU"}</span>
            <button
              className="button ghost"
              onClick={() =>
                setMessage(
                  "Nhập email để nhận mã đăng nhập. Nếu không thấy thư, kiểm tra mục thư rác hoặc yêu cầu gửi lại mã.",
                )
              }
            >
              <Badge tone="cyan" icon="CircleHelp">
                HỖ TRỢ
              </Badge>
            </button>
          </div>
          <div className="auth-form">
            {otp || (
              <>
                <h1>{email ? "Nhập email của bạn" : "Chào mừng bạn"}</h1>
                <p>
                  {email
                    ? "Chúng tôi sẽ gửi mã đăng nhập gồm 6 chữ số. Không cần mật khẩu."
                    : "Đăng nhập để tiếp tục quản lý chi phí cùng bạn bè và gia đình."}
                </p>
                {email ? (
                  <>
                    {google && (
                      <div className="auth-google-option">
                      <a
                        className="button secondary auth-google-button"
                        href={`${import.meta.env.VITE_API_URL || "/api"}/auth/google/start`}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                          <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.89-1.74 2.98-4.3 2.98-7.36Z" />
                          <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.12H3.05v2.59A10 10 0 0 0 12 22Z" />
                          <path fill="#FBBC05" d="M6.39 13.92a6 6 0 0 1 0-3.84V7.49H3.05a10 10 0 0 0 0 9.02l3.34-2.59Z" />
                          <path fill="#EA4335" d="M12 5.96c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.34 2.59C7.18 7.72 9.39 5.96 12 5.96Z" />
                        </svg>
                        Đăng nhập với Google
                      </a>
                      <div className="auth-method-divider"><span>hoặc tiếp tục với email</span></div>
                      </div>
                    )}
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (busy) return;
                        setBusy(true);
                        setMessage("");
                        try {
                          await requestOtp(value.trim().toLowerCase());
                          navigate("/login/otp");
                        } catch (error) {
                          setMessage((error as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      <Field
                        label="Địa chỉ email"
                        hint="Mã có hiệu lực trong 5 phút và chỉ dùng một lần."
                      >
                        <input
                          type="email"
                          required
                          placeholder="minh@chianhe.vn"
                          value={value}
                          onChange={(e) => setValue(e.target.value)}
                        />
                      </Field>
                      <Button
                        type="submit"
                        variant="full"
                        icon="ArrowRight1"
                        disabled={busy}
                      >
                        {busy ? "Đang gửi mã…" : "Gửi mã đăng nhập"}
                      </Button>
                      <Notice title="Bảo mật không mật khẩu">
                        Mã chỉ dùng một lần và không bao giờ được yêu cầu qua
                        điện thoại.
                      </Notice>
                      <Link className="button ghost full" to="/welcome">
                        <Icon name="ArrowLeft" />
                        Quay lại lựa chọn đăng nhập
                      </Link>
                    </form>
                  </>
                ) : (
                  <>
                    <Link className="button full" to="/login">
                      <Icon name="Mail" />
                      Tiếp tục với email
                    </Link>
                    <p className="note">
                      Chưa có tài khoản? Chúng tôi sẽ tạo tự động.
                    </p>
                  </>
                )}
              </>
            )}
            {message && <ErrorText message={message} />}
          </div>
          <footer>
            Bằng cách tiếp tục, bạn đồng ý với Điều khoản và Chính sách quyền
            riêng tư.
          </footer>
        </section>
      </div>
    </ScreenContext.Provider>
  );
}
