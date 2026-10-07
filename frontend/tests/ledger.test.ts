import { describe, it, expect } from "vitest";
import { createDemo } from "../src/features/groups/demo";
import {
  balancesOf,
  planOf,
  saveExpense,
  cancelExpense,
  recordSettlement,
  resolveSettlement,
  splitWeighted,
} from "../src/features/settlements/ledger";
import { parseMoney } from "../src/shared/lib/money";
const group = () => createDemo().groups[0];
describe("Sổ demo và các luồng frontend", () => {
  it("ghi nhận khoản mới không đổi số dư; trả thừa đã xác nhận đảo chiều số dư", () => {
    const g = resolveSettlement(
      group(),
      "TT-001",
      "minh",
      "rejected",
      "Chưa nhận tiền",
    );
    const recorded = recordSettlement(g, {
      id: "overpaid",
      from: "huy",
      to: "minh",
      amountMinor: 600000,
      status: "pending",
      ledgerVersion: g.version,
      date: "2026-10-06",
      note: "",
    });
    expect(balancesOf(recorded)).toEqual(balancesOf(g));
    const confirmed = resolveSettlement(
      recorded,
      "overpaid",
      "minh",
      "confirmed",
    );
    expect(
      balancesOf(confirmed).find((b) => b.memberId === "huy")?.balanceMinor,
    ).toBe(100000);
    expect(balancesOf(confirmed).reduce((a, b) => a + b.balanceMinor, 0)).toBe(
      0,
    );
  });
  it("từ chối khai báo từ phương án cũ và chuyển tiền cho chính mình", () => {
    const g = group();
    expect(() =>
      recordSettlement(g, {
        id: "stale",
        from: "minh",
        to: "lan",
        amountMinor: 1,
        status: "pending",
        ledgerVersion: 17,
        date: "2026-10-06",
        note: "",
      }),
    ).toThrow(/Sổ đã thay đổi/);
    expect(() =>
      recordSettlement(g, {
        id: "self",
        from: "minh",
        to: "minh",
        amountMinor: 1,
        status: "pending",
        ledgerVersion: g.version,
        date: "2026-10-06",
        note: "",
      }),
    ).toThrow();
  });
  it("dữ liệu mẫu khớp số dư Figma và bảo toàn tiền", () => {
    const g = group();
    expect(g.expenses.reduce((a, e) => a + e.amountMinor, 0)).toBe(6435000);
    expect(
      Object.fromEntries(
        balancesOf(g).map((b) => [b.memberId, b.balanceMinor]),
      ),
    ).toEqual({ minh: 875000, lan: 200000, huy: -500000, an: -575000 });
    expect(planOf(g).transactionCount).toBe(3);
  });
  it("chia trọng số cho nhóm con, nhiều người trả và làm mới phương án", () => {
    const g = group();
    const next = saveExpense(g, {
      id: "test",
      title: "Ăn sáng",
      amountMinor: 101,
      date: "2026-10-06",
      category: "Ăn uống",
      payers: [
        { memberId: "minh", amountMinor: 60 },
        { memberId: "an", amountMinor: 41 },
      ],
      shares: splitWeighted(101, [
        { memberId: "lan", weight: 1 },
        { memberId: "huy", weight: 2 },
      ]),
      split: "weighted",
      history: [],
    });
    expect(next.version).toBe(19);
    expect(balancesOf(next).reduce((a, b) => a + b.balanceMinor, 0)).toBe(0);
    expect(
      next.expenses[0].shares.find((s) => s.memberId === "minh"),
    ).toBeUndefined();
    expect(balancesOf(g)).not.toEqual(balancesOf(next));
  });
  it("chặn khoản chi có tổng người trả không khớp", () => {
    const g = group();
    expect(() =>
      saveExpense(g, { ...g.expenses[0], amountMinor: 1 }),
    ).toThrow();
    expect(g.version).toBe(18);
  });
  it("hủy khoản chi giữ lịch sử và không thay đổi giao dịch đã xác nhận", () => {
    const g = resolveSettlement(group(), "TT-001", "minh", "confirmed");
    const next = cancelExpense(g, "CP-1048");
    expect(next.expenses.find((e) => e.id === "CP-1048")?.canceled).toBe(true);
    expect(next.settlements).toEqual(g.settlements);
    expect(next.version).toBe(20);
    expect(balancesOf(next).reduce((a, b) => a + b.balanceMinor, 0)).toBe(0);
  });
  it("chỉ xác nhận mới làm giảm công nợ từng phần", () => {
    const g = group();
    const next = resolveSettlement(g, "TT-001", "minh", "confirmed");
    expect(
      balancesOf(next).find((b) => b.memberId === "huy")?.balanceMinor,
    ).toBe(-200000);
    expect(
      balancesOf(next).find((b) => b.memberId === "minh")?.balanceMinor,
    ).toBe(575000);
    expect(g.settlements[0].status).toBe("pending");
  });
  it("từ chối không đổi số dư; bắt buộc lý do và đúng người nhận", () => {
    const g = group();
    expect(() => resolveSettlement(g, "TT-001", "huy", "confirmed")).toThrow();
    expect(() => resolveSettlement(g, "TT-001", "minh", "rejected")).toThrow();
    const next = resolveSettlement(
      g,
      "TT-001",
      "minh",
      "rejected",
      "Chưa nhận tiền",
    );
    expect(balancesOf(next)).toEqual(balancesOf(g));
    expect(next.version).toBe(g.version);
  });
  it("không xác nhận hai lần; kiểm tra lại khi sổ thay đổi", () => {
    const g = resolveSettlement(group(), "TT-001", "minh", "confirmed");
    expect(() => resolveSettlement(g, "TT-001", "minh", "confirmed")).toThrow();
    expect(() => resolveSettlement(g, "TT-002", "minh", "confirmed")).toThrow(
      /Sổ đã thay đổi/,
    );
    expect(
      resolveSettlement(g, "TT-002", "minh", "confirmed", "", g.version)
        .version,
    ).toBe(20);
  });
  it("chặn giao dịch lặp và khoản khai báo thêm trong lúc đang chờ", () => {
    const g = group();
    expect(() => recordSettlement(g, g.settlements[0])).toThrow(/ghi nhận/);
    expect(() =>
      recordSettlement(g, { ...g.settlements[0], id: "new" }),
    ).toThrow(/đang chờ|giao dịch chờ/);
  });
  it("đổi người gom không mất hoàn trả; tất cả lượt đi qua người đã chọn", () => {
    const g = resolveSettlement(group(), "TT-001", "minh", "confirmed");
    for (const id of g.members.map((m) => m.id)) {
      const plan = planOf(g, id);
      expect(plan.optimalityScope).toBe("selected-collector");
      expect(plan.transfers.every((t) => t.from === id || t.to === id)).toBe(
        true,
      );
      expect(plan.transfers.every((t) => t.from !== t.to)).toBe(true);
    }
    expect(g.settlements[0].status).toBe("confirmed");
  });
  it("không nhận tiền âm, số thập phân hoặc ngoài giới hạn", () => {
    for (const input of ["-1", "1.5", "0", "Infinity", "9007199254740992"])
      expect(() => parseMoney(input)).toThrow();
    expect(parseMoney("3200000")).toBe(3200000);
  });
});
