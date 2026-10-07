import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthView } from "../features/auth/AuthView";
import { Button, Notice } from "../shared/ui";

export function OtpPage() {
  const navigate = useNavigate();
  const email = sessionStorage.getItem("splitwise-demo-email");
  const [digits, setDigits] = useState(Array<string>(6).fill(""));
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(5);
  const [until, setUntil] = useState(() => Date.now() + 30000);
  const [now, setNow] = useState(Date.now);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const seconds = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  function enter(value: string, index: number) {
    const clean = value.replace(/\D/g, "").slice(0, 6 - index);
    setDigits((old) => {
      const next = [...old];
      if (!clean) next[index] = "";
      else [...clean].forEach((d, i) => (next[index + i] = d));
      return next;
    });
    setError("");
    if (clean) refs.current[Math.min(5, index + clean.length)]?.focus();
  }
  return (
    <AuthView
      otp={
        <>
          <h1>Kiểm tra hộp thư</h1>
          <p>
            {email
              ? `Nhập mã gồm 6 chữ số cho ${email} để tiếp tục.`
              : "Nhập email trước khi thử luồng xác thực."}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!email || !attempts) return;
              if (digits.join("").length !== 6) {
                setError("Mã chưa đủ 6 chữ số. Vui lòng kiểm tra lại.");
                refs.current[digits.findIndex((d) => !d)]?.focus();
                return;
              }
              if (digits.join("") !== "482190") {
                setAttempts((a) => a - 1);
                setError("Mã chưa đúng. Vui lòng kiểm tra lại 6 chữ số.");
                return;
              }
              navigate("/groups");
            }}
          >
            <fieldset
              className="otp-fieldset"
              disabled={!email || attempts === 0}
            >
              <legend>Mã gồm 6 chữ số</legend>
              <div className="otp-inputs">
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      refs.current[i] = el;
                    }}
                    aria-label={`Chữ số ${i + 1}`}
                    aria-invalid={!!error}
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    value={digit}
                    onChange={(e) => enter(e.target.value, i)}
                    onFocus={(e) => e.target.select()}
                    onPaste={(e) => {
                      e.preventDefault();
                      enter(e.clipboardData.getData("text"), i);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !digit && i > 0)
                        refs.current[i - 1]?.focus();
                      if (e.key === "ArrowLeft" && i > 0)
                        refs.current[i - 1]?.focus();
                      if (e.key === "ArrowRight" && i < 5)
                        refs.current[i + 1]?.focus();
                    }}
                  />
                ))}
              </div>
            </fieldset>
            {error && (
              <div role="alert">
                <Notice
                  icon="TriangleAlert"
                  tone="red"
                  title={
                    attempts ? "Mã chưa đúng hoặc chưa đủ" : "Đã hết lượt thử"
                  }
                >
                  {error}{" "}
                  {attempts
                    ? `Bạn còn ${attempts} lần thử.`
                    : "Chọn gửi lại mã để bắt đầu lượt demo mới."}
                </Notice>
              </div>
            )}
            <Button type="submit" variant="full" disabled={!email || !attempts}>
              Xác nhận và đăng nhập
            </Button>
            <div className="row between otp-resend">
              <span>Không nhận được mã?</span>
              <Button
                variant="ghost"
                disabled={seconds > 0 || !email}
                onClick={() => {
                  setUntil(Date.now() + 30000);
                  setNow(Date.now());
                  setAttempts(5);
                  setDigits(Array(6).fill(""));
                  setError("");
                  refs.current[0]?.focus();
                }}
              >
                Gửi lại mã
                {seconds > 0 ? ` · 00:${String(seconds).padStart(2, "0")}` : ""}
              </Button>
            </div>
            <Notice title="Chế độ demo · mã thử 482190">
              Chưa gửi email hay xác thực tài khoản thật. Mã này chỉ mở dữ liệu
              demo trên trình duyệt.
            </Notice>
            <Link className="button ghost full" to="/login">
              Thay đổi email
            </Link>
          </form>
        </>
      }
    />
  );
}
