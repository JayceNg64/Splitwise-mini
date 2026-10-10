import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useApp } from "../providers";
import { Avatar, Icon, ScreenContext } from "../../shared/ui";
import { ThemeToggle } from "../../shared/ui/ThemeToggle";
const links = [
  ["", "Tổng quan", "Grid2X2"],
  ["members", "Nhóm", "Users"],
  ["expenses", "Khoản chi", "ReceiptText"],
  ["balances", "Sổ số dư", "BookOpen"],
  ["settlements", "Hoàn trả", "ArrowLeftRight"],
  ["pending", "Chờ duyệt", "Clock3"],
  ["reports", "Báo cáo", "BarChart3"],
];
export function AppLayout() {
  const { group, state, user, logout, refresh, error, setNotice } = useApp();
  const [busy, setBusy] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState("");
  const base = `/groups/${group.id}`;
  const path = location.pathname;
  const active =
    path === "/account" ? "account" : path === "/groups" || path === "/groups/new" || path.includes("members")
      ? "members"
      : path.includes("expenses")
        ? "expenses"
        : path.includes("balances")
          ? "balances"
          : path.includes("settlements")
            ? "settlements"
            : path.includes("pending")
              ? "pending"
              : path.includes("reports")
                ? "reports"
                : "";
  const screen =
    path === "/groups/new"
      ? "15:16559"
      : path.includes("/expenses/new") || path.endsWith("/edit")
        ? "15:16873"
        : /\/expenses\/[^/]+$/.test(path)
          ? "15:17036"
          : path.endsWith("/settlements/new")
            ? "15:17671"
            : path.includes("/collector")
              ? "15:17534"
              : active === "settlements"
                ? "15:17358"
                : active === "pending"
                  ? "15:17809"
                  : active === "members"
                    ? "15:17954"
                    : "15:16697";
  const actor = group.members.find((m) => m.id === state.actorId) ?? {
    id: user!.id,
    name: user!.name,
    email: user!.email,
  };
  return (
    <ScreenContext.Provider value={screen}>
      <div className="app-shell">
        <aside className={`sidebar ${mobile ? "open" : ""}`}>
          <Link to="/groups" className="brand" onClick={() => setMobile(false)}>
            <span className="brand-mark">
              <Icon name="Split" />
            </span>
            Splitwise-mini
          </Link>
          <Link
            className="current-group"
            to="/groups"
            onClick={() => setMobile(false)}
          >
            <small>Nhóm hiện tại</small>
            {group.name}
            <p>{group.members.length} thành viên · VND</p>
          </Link>
          <nav className="nav" aria-label="Điều hướng chính">
            {links
              .filter(([to]) => group.id || to === "members")
              .map(([to, label, icon]) => (
                <NavLink
                  key={to}
                  to={
                    to === "members"
                      ? "/groups"
                      : `${base}${to ? "/" + to : ""}`
                  }
                  end={!to}
                  onClick={() => setMobile(false)}
                  className={() => (active === to ? "active" : "")}
                >
                  <Icon name={icon} />
                  {label}
                </NavLink>
              ))}
          </nav>
          <div className="account">
            <Link className="account-profile-link" to="/account" onClick={() => setMobile(false)} aria-label="Thông tin tài khoản">
            <Avatar member={actor} />
            <div>
              <p>{actor.name}</p>
              <small>{actor.email}</small>
            </div>
            </Link>
            <button
              className="button ghost"
              title="Đăng xuất"
              aria-label="Đăng xuất"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await logout();
                  navigate("/login", { replace: true });
                } catch (e) {
                  setNotice((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Icon name="LogOut" />
            </button>
          </div>
          {mobile && (
            <button className="button ghost" onClick={() => setMobile(false)}>
              Đóng menu
            </button>
          )}
        </aside>
        <div className="workspace">
          <div className="demo-strip">
            <span>
              Đã đăng nhập · {user?.guest ? "Phiên khách" : user?.email}
            </span>
            <button
              className="button ghost"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await refresh();
                  setNotice("Đã tải lại dữ liệu.");
                } catch (e) {
                  setNotice((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Làm mới
            </button>
          </div>
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="mobile-menu"
                aria-label="Mở menu"
                onClick={() => setMobile(!mobile)}
              >
                ☰
              </button>
              <Link to="/groups" className="muted">
                {path === "/account" ? "Splitwise-mini" : group.name}
              </Link>
              <Icon name="ChevronRight" />
              <span>{path === "/account" ? "Tài khoản" : links.find((l) => l[0] === active)?.[1]}</span>
            </div>
            <div className="actions">
              <ThemeToggle />
              {group.id && (
                <form
                  className="search"
                  onSubmit={(e) => {
                    e.preventDefault();
                    navigate(`${base}/expenses?q=${encodeURIComponent(query)}`);
                  }}
                >
                  <Icon name="Search" />
                  <input
                    aria-label="Tìm giao dịch"
                    placeholder="Tìm giao dịch…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </form>
              )}
              {group.id && (
                <Link
                  className="bell"
                  to={`${base}/pending`}
                  title="Giao dịch chờ"
                >
                  <Icon name="Bell" />
                </Link>
              )}
            </div>
          </header>
          <main className="content">
            {error && <p role="alert">{error}</p>}
            <Outlet />
          </main>
        </div>
      </div>
    </ScreenContext.Provider>
  );
}
