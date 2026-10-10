import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthView } from "../features/auth/AuthView";
import { Button, Notice } from "../shared/ui";
import { useApp } from "../app/providers";

export function OtpPage() {
  const navigate = useNavigate();
  const email = sessionStorage.getItem("splitwise.login.email");
  const { verifyOtp, requestOtp } = useApp();
  const [busy, setBusy] = useState(false);
  const [digits, setDigits] = useState(Array<string>(6).fill(""));
  const [error, setError] = useState("");
  const [until, setUntil] = useState(
    () => Number(sessionStorage.getItem("splitwise.login.retryAt")) || 0,
  );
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
            onSubmit={async (e) => {
              e.preventDefault();
              if (!email || busy) return;
              if (digits.join("").length !== 6) {
                setError("Mã chưa đủ 6 chữ số. Vui lòng kiểm tra lại.");
                refs.current[digits.findIndex((d) => !d)]?.focus();
                return;
              }
              setBusy(true);
              setError("");
              try {
                await verifyOtp(email, digits.join(""));
                const target =
                  sessionStorage.getItem("splitwise.login.returnTo") ||
                  "/groups";
                sessionStorage.removeItem("splitwise.login.returnTo");
                navigate(
                  target.startsWith("/") && !target.startsWith("//")
                    ? target
                    : "/groups",
                  { replace: true },
                );
              } catch (error) {
                setError((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset className="otp-fieldset" disabled={!email || busy}>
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
                  title="Chưa đăng nhập được"
                >
                  {error}
                </Notice>
              </div>
            )}
            <Button type="submit" variant="full" disabled={!email || busy}>
              {busy ? "Đang xác minh…" : "Xác nhận và đăng nhập"}
            </Button>
            <div className="row between otp-resend">
              <span>Không nhận được mã?</span>
              <Button
                variant="ghost"
                disabled={seconds > 0 || !email || busy}
                onClick={async () => {
                  if (!email) return;
                  setBusy(true);
                  setError("");
                  try {
                    await requestOtp(email);
                    setUntil(
                      Number(sessionStorage.getItem("splitwise.login.retryAt")),
                    );
                    setNow(Date.now());
                    setDigits(Array(6).fill(""));
                    refs.current[0]?.focus();
                  } catch (error) {
                    setError((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Gửi lại mã
                {seconds > 0 ? ` · 00:${String(seconds).padStart(2, "0")}` : ""}
              </Button>
            </div>
            <Link className="button ghost full" to="/login">
              Thay đổi email
            </Link>
          </form>
        </>
      }
    />
  );
}
