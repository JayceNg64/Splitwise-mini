import { useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  const label = dark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={label}
      title={label}
      onClick={() => {
        const next = !dark;
        document.documentElement.dataset.theme = next ? "dark" : "light";
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute("content", next ? "#14201c" : "#35534a");
        try {
          localStorage.setItem("splitwise-mini.theme", next ? "dark" : "light");
        } catch {
          /* The switch still works when storage is unavailable. */
        }
        setDark(next);
      }}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5" />
          </>
        ) : (
          <path d="M20.6 13.5A9 9 0 0 1 10.5 3.4a9 9 0 1 0 10.1 10.1Z" />
        )}
      </svg>
    </button>
  );
}
