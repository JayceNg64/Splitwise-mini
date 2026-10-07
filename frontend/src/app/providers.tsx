import { createContext, useContext, useState, type ReactNode } from "react";
import type { DemoState, Group } from "../features/groups/types";
import { createDemo } from "../features/groups/demo";
import { balancesOf } from "../features/settlements/ledger";
const key = "splitwise-mini.demo.v1";
const DemoContext = createContext<null | {
  state: DemoState;
  update: (fn: (state: DemoState) => DemoState) => void;
  group: Group;
  updateGroup: (fn: (group: Group) => Group) => void;
  notice: string;
  setNotice: (s: string) => void;
}>(null);
function readState(): DemoState {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return createDemo();
    const parsed = JSON.parse(raw);
    if (
      parsed.schema !== 1 ||
      !parsed.groups?.length ||
      !parsed.groups.some((g: Group) => g.id === parsed.selectedGroupId)
    )
      return createDemo();
    parsed.groups.forEach((g: Group) => balancesOf(g));
    return parsed;
  } catch {
    return createDemo();
  }
}
export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(readState);
  const [notice, setNotice] = useState("");
  const update = (fn: (state: DemoState) => DemoState) => {
    const next = fn(state);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      throw new Error(
        "Không thể lưu dữ liệu. Bộ nhớ trình duyệt có thể đã đầy.",
      );
    }
    setState(next);
  };
  const group = state.groups.find((g) => g.id === state.selectedGroupId)!;
  const updateGroup = (fn: (group: Group) => Group) =>
    update((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.id === group.id ? fn(g) : g)),
    }));
  return (
    <DemoContext.Provider
      value={{ state, update, group, updateGroup, notice, setNotice }}
    >
      {children}
    </DemoContext.Provider>
  );
}
export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("DemoProvider missing");
  return ctx;
}
