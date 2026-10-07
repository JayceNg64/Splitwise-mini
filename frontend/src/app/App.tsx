import { useEffect } from "react";
import {
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
  useParams,
  useLocation,
} from "react-router-dom";
import { useDemo } from "./providers";
import { AppLayout } from "./layouts/AppLayout";
import { WelcomePage } from "../pages/WelcomePage";
import { EmailLoginPage } from "../pages/EmailLoginPage";
import { OtpPage } from "../pages/OtpPage";
import { CollectorPlanPage } from "../pages/CollectorPlanPage";
import { GroupOverviewPage } from "../pages/GroupOverviewPage";
import { GroupsPage } from "../pages/GroupsPage";
import { ExpensesPage } from "../pages/ExpensesPage";
import { BalancesPage } from "../pages/BalancesPage";
import { CreateGroupPage } from "../pages/CreateGroupPage";
import { MembersPage } from "../pages/MembersPage";
import { ExpenseFormPage } from "../pages/ExpenseFormPage";
import { ExpenseDetailPage } from "../pages/ExpenseDetailPage";
import { SettlementPlanPage } from "../pages/SettlementPlanPage";
import { SettlementFormPage } from "../pages/SettlementFormPage";
import { PendingPage } from "../pages/PendingPage";
import { ReportsPage } from "../pages/ReportsPage";
function GroupScope() {
  const { groupId } = useParams();
  const { state, update } = useDemo();
  const exists = state.groups.find((g) => g.id === groupId);
  useEffect(() => {
    if (exists && state.selectedGroupId !== groupId)
      update((s) => ({
        ...s,
        selectedGroupId: exists.id,
        actorId: exists.members.some((m) => m.id === s.actorId)
          ? s.actorId
          : exists.members[0].id,
      }));
  }, [groupId, state.selectedGroupId]);
  if (!exists) return <Navigate to="/groups" replace />;
  if (state.selectedGroupId !== groupId) return null;
  return <Outlet key={groupId} />;
}
export function App() {
  const { notice, setNotice } = useDemo();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice, setNotice]);
  return (
    <>
      <Routes>
        <Route path="/" element={<Navigate to="/welcome" replace />} />
        <Route path="/welcome" element={<WelcomePage />} />
        <Route path="/login" element={<EmailLoginPage />} />
        <Route path="/login/otp" element={<OtpPage />} />
        <Route element={<AppLayout />}>
          <Route path="/groups" element={<GroupsPage />} />
          <Route path="/groups/new" element={<CreateGroupPage />} />
          <Route path="/groups/:groupId" element={<GroupScope />}>
            <Route index element={<GroupOverviewPage />} />
            <Route path="members" element={<MembersPage />} />
            <Route path="expenses" element={<ExpensesPage />} />
            <Route
              path="expenses/new"
              element={<ExpenseFormPage key="new" />}
            />
            <Route path="expenses/:expenseId" element={<ExpenseDetailPage />} />
            <Route
              path="expenses/:expenseId/edit"
              element={<ExpenseFormPage key="edit" />}
            />
            <Route path="balances" element={<BalancesPage />} />
            <Route path="settlements" element={<SettlementPlanPage />} />
            <Route
              path="settlements/collector"
              element={<CollectorPlanPage />}
            />
            <Route path="settlements/new" element={<SettlementFormPage />} />
            <Route path="pending" element={<PendingPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>
        </Route>
        <Route
          path="*"
          element={
            <div className="empty">
              <h1>Không tìm thấy trang</h1>
              <Link className="button" to="/groups">
                Về danh sách nhóm
              </Link>
            </div>
          }
        />
      </Routes>
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}
    </>
  );
}
