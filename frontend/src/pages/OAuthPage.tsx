import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../app/providers";
import { setSessionToken } from "../shared/lib/api";
export function OAuthPage() {
  const { refresh } = useApp(),
    navigate = useNavigate(),
    [error, setError] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = new URLSearchParams(window.location.hash.slice(1)).get(
      "token",
    );
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setError("Không nhận được phiên Google hợp lệ.");
      return;
    }
    history.replaceState(null, "", "/oauth");
    setSessionToken(token);
    void refresh()
      .then(() => {
        const target =
          sessionStorage.getItem("splitwise.login.returnTo") || "/groups";
        sessionStorage.removeItem("splitwise.login.returnTo");
        navigate(
          target.startsWith("/") && !target.startsWith("//")
            ? target
            : "/groups",
          { replace: true },
        );
      })
      .catch((e) => setError(e.message));
  }, []);
  return (
    <main className="empty">{error || "Đang hoàn tất đăng nhập Google…"}</main>
  );
}
