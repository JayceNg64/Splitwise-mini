import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useMatch } from "react-router-dom";
import type { Expense, Group, Settlement } from "../features/groups/types";
import { fetchGroup, type User } from "../features/groups/api";
import {
  allPages,
  api,
  ApiError,
  mutate,
  sessionToken,
  setSessionToken,
} from "../shared/lib/api";

function useAppState() {
  const [user, setUser] = useState<User | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const generation = useRef(0);
  const uploaded = useRef(new Map<string, string>());
  const route = useMatch("/groups/:groupId/*");
  const refresh = useCallback(async () => {
    const sequence = ++generation.current,
      token = sessionToken();
    if (!token) {
      setGroups([]);
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const account = await api<User>("/auth/me");
      const list = await allPages<{ id: string }>("/groups");
      const records: Group[] = [];
      // Bound concurrent requests for users belonging to many groups.
      for (let i = 0; i < list.length; i += 4)
        records.push(
          ...(await Promise.all(
            list.slice(i, i + 4).map((g) => fetchGroup(g.id)),
          )),
        );
      if (sequence !== generation.current || token !== sessionToken()) return;
      setUser(account);
      setGroups(records);
      setError("");
    } catch (e) {
      if (sequence !== generation.current) return;
      setError((e as Error).message);
      if (!sessionToken()) {
        setGroups([]);
        setUser(null);
      }
      throw e;
    } finally {
      if (sequence === generation.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh().catch(() => {});
    const expired = () => {
      generation.current++;
      uploaded.current.clear();
      setUser(null);
      setGroups([]);
      setLoading(false);
      setError("");
      setNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    };
    window.addEventListener("session-expired", expired);
    return () => {
      generation.current++;
      window.removeEventListener("session-expired", expired);
    };
  }, [refresh]);
  const group = groups.find((g) => g.id === route?.params.groupId) ??
    groups[0] ?? {
      id: "",
      name: "Chưa có nhóm",
      kind: "",
      currency: "VND" as const,
      members: user
        ? [
            {
              id: user.id,
              userId: user.id,
              name: user.name,
              email: user.email,
              role: "owner" as const,
            },
          ]
        : [],
      expenses: [],
      settlements: [],
      version: 1,
      activity: [],
    };
  const actorId = group.members.find((m) => m.userId === user?.id)?.id ?? "";
  const state = { groups, selectedGroupId: group.id, actorId };
  async function write<T>(path: string, body: object, method = "POST") {
    try {
      const result = await mutate<T>(path, body, method);
      // A saved mutation stays successful if only the subsequent refresh fails.
      await refresh().catch(() => {
        setNotice("Đã lưu. Chưa tải lại được dữ liệu; hãy bấm Làm mới.");
      });
      return result;
    } catch (e) {
      if (e instanceof ApiError && e.code === "STALE_LEDGER")
        await refresh().catch(() => {});
      throw e;
    }
  }
  return {
    user,
    state,
    group,
    loading,
    error,
    notice,
    setNotice,
    refresh,
    async requestOtp(email: string) {
      const result = await api<{ retryAfterSeconds: number }>(
        "/auth/otp/request",
        { method: "POST", body: JSON.stringify({ email }) },
      );
      sessionStorage.setItem("splitwise.login.email", email);
      sessionStorage.setItem(
        "splitwise.login.retryAt",
        String(Date.now() + result.retryAfterSeconds * 1000),
      );
    },
    async verifyOtp(email: string, code: string) {
      const result = await api<{ accessToken: string; user: User }>(
        "/auth/otp/verify",
        { method: "POST", body: JSON.stringify({ email, code }) },
      );
      setSessionToken(result.accessToken);
      uploaded.current.clear();
      setUser(result.user);
      setLoading(true);
      await refresh().catch(() => {});
    },
    async logout() {
      await api("/auth/logout", { method: "POST" });
      setSessionToken(null);
      uploaded.current.clear();
      generation.current++;
      setUser(null);
      setGroups([]);
      setError("");
    },
    async createGroup(input: {
      name: string;
      kind: string;
      description?: string;
      members: { name: string }[];
    }) {
      return write<{ id: string }>("/groups", input);
    },
    async saveExpense(
      expense: Expense,
      isEdit: boolean,
      expectedVersion: number,
      reason?: string,
    ) {
      const { title, amountMinor, date, category, payers, split } = expense;
      return write<{ expense: { id: string } }>(
        `/groups/${group.id}/expenses${isEdit ? `/${expense.id}` : ""}`,
        {
          title,
          amountMinor,
          date,
          category,
          payers,
          split,
          expectedVersion,
          reason,
          ...(split === "equal"
            ? { participantIds: expense.shares.map((s) => s.memberId) }
            : split === "amount"
              ? { shares: expense.shares }
              : {
                  weights: expense.shares.map((s) => ({
                    memberId: s.memberId,
                    weight: expense.weights?.[s.memberId] ?? 0,
                  })),
                }),
        },
        isEdit ? "PATCH" : "POST",
      );
    },
    cancelExpense: (id: string, reason: string) =>
      write(`/groups/${group.id}/expenses/${id}/cancel`, {
        expectedVersion: group.version,
        reason,
      }),
    decideExpense: (
      id: string,
      revision: number,
      decision: "approve" | "reject" | "withdraw",
      reason?: string,
    ) =>
      write(`/groups/${group.id}/expenses/${id}/decision`, {
        revision,
        decision,
        reason,
      }),
    adjustSettlement: (
      id: string,
      action: "cancel" | "request" | "approve" | "reject" | "withdraw",
      reason?: string,
      adjustmentId?: string,
    ) =>
      write(`/groups/${group.id}/settlements/${id}/adjust`, {
        action,
        reason,
        adjustmentId,
        expectedVersion: group.version,
      }),
    lifecycle: (
      action: string,
      reason: string,
      memberId?: string,
      name?: string,
      acknowledgeBalance?: boolean,
    ) =>
      write(`/groups/${group.id}/lifecycle`, {
        action,
        reason,
        memberId,
        name,
        acknowledgeBalance,
        expectedVersion: group.version,
      }),
    async recordSettlement(
      settlement: Settlement,
      acknowledgeDuplicate = false,
      acknowledgeOverpayment = false,
    ) {
      const { from, to, amountMinor, date, note, ledgerVersion, attachment } =
        settlement;
      let attachmentId: string | undefined;
      if (attachment) {
        const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(
          attachment.data,
        );
        if (!match) throw new Error("Định dạng ảnh không hợp lệ.");
        const attachmentKey = `${group.id}:${attachment.name}:${attachment.data}`;
        attachmentId = uploaded.current.get(attachmentKey);
        if (!attachmentId) {
          const result = await mutate<{ id: string }>(
            `/groups/${group.id}/attachments`,
            { name: attachment.name, mimeType: match[1], base64: match[2] },
          );
          attachmentId = result.id;
          uploaded.current.set(attachmentKey, attachmentId);
        }
      }
      return write(`/groups/${group.id}/settlements`, {
        from,
        to,
        amountMinor,
        date,
        note,
        ledgerVersion,
        attachmentId,
        acknowledgeDuplicate,
        acknowledgeOverpayment,
      });
    },
    resolveSettlement: (
      id: string,
      status: "confirmed" | "rejected",
      reason: string,
      reviewedVersion: number,
    ) =>
      write(
        `/groups/${group.id}/settlements/${id}/${status === "confirmed" ? "confirm" : "reject"}`,
        status === "confirmed" ? { reviewedVersion } : { reason },
      ),
    updateGroup: (name: string, description: string) =>
      write(
        `/groups/${group.id}`,
        { name, description, expectedVersion: group.version },
        "PATCH",
      ),
    addMember: (name: string) => write(`/groups/${group.id}/members`, { name }),
    changeRole: (id: string, role: "admin" | "member" | "viewer") =>
      write(
        `/groups/${group.id}/members/${id}/role`,
        { role, expectedVersion: group.version },
        "PATCH",
      ),
    async acceptInvitation(token: string) {
      return write<{ groupId: string }>("/invitations/accept", { token });
    },
  };
}
const AppContext = createContext<ReturnType<typeof useAppState> | null>(null);
export function AppProvider({ children }: { children: ReactNode }) {
  const value = useAppState();
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("AppProvider missing");
  return context;
}
