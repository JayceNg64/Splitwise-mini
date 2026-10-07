import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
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
                  "Đây là bản frontend demo. Chọn “Khám phá bản demo” để thử quản lý chi phí trên trình duyệt.",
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
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sessionStorage.setItem(
                        "splitwise-demo-email",
                        value.trim(),
                      );
                      navigate("/login/otp");
                    }}
                  >
                    <Field
                      label="Địa chỉ email"
                      hint="Mã có hiệu lực trong 10 phút khi dịch vụ xác thực được kết nối."
                    >
                      <input
                        type="email"
                        required
                        placeholder="minh@chianhe.vn"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                      />
                    </Field>
                    <Button type="submit" variant="full" icon="ArrowRight1">
                      Tiếp tục nhập mã demo
                    </Button>
                    <Notice title="Bảo mật không mật khẩu">
                      Mã chỉ dùng một lần và không bao giờ được yêu cầu qua điện
                      thoại.
                    </Notice>
                    <Link className="button ghost full" to="/welcome">
                      <Icon name="ArrowLeft" />
                      Quay lại lựa chọn đăng nhập
                    </Link>
                  </form>
                ) : (
                  <>
                    <Button
                      variant="secondary full"
                      icon="Chrome"
                      onClick={() =>
                        setMessage(
                          "Đăng nhập Google chưa được kết nối backend. Bạn có thể khám phá bản demo bên dưới.",
                        )
                      }
                    >
                      Tiếp tục với Google
                    </Button>
                    <div className="or">HOẶC</div>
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
            {!otp && (
              <div className="demo-entry">
                <Button
                  variant="ghost full"
                  onClick={() => navigate("/groups/da-lat")}
                >
                  Khám phá bản demo →
                </Button>
                <p className="subtle" style={{ textAlign: "center" }}>
                  Chưa kết nối đăng nhập · Dữ liệu chỉ lưu trên máy này
                </p>
              </div>
            )}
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
