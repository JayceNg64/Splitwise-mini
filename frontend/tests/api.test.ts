import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api, mutate, sessionToken, setSessionToken } from "../src/shared/lib/api";

beforeEach(() => {
  for (const storage of ["sessionStorage", "localStorage"]) {
    const values = new Map<string, string>();
    vi.stubGlobal(storage, {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    });
  }
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  setSessionToken("current-session");
});
afterEach(() => vi.unstubAllGlobals());

it("reuses the operation key after a lost response, then starts a new operation after success", async () => {
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new TypeError("Connection lost"))
    .mockResolvedValueOnce(Response.json({ id: "expense" }))
    .mockResolvedValueOnce(Response.json({ id: "another-expense" }));
  vi.stubGlobal("fetch", fetchMock);
  const body = { amountMinor: 100 };
  await expect(mutate("/expenses", body)).rejects.toMatchObject({ code: "NETWORK_ERROR" });
  await mutate("/expenses", body);
  await mutate("/expenses", body);
  const key = (index: number) => fetchMock.mock.calls[index][1].headers["Idempotency-Key"];
  expect(key(0)).toBe(key(1));
  expect(key(2)).not.toBe(key(1));
});

it("an old request cannot log out a newly authenticated session", async () => {
  let resolve!: (value: Response) => void;
  vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(done => { resolve = done; })));
  const request = api("/auth/me");
  setSessionToken("new-session");
  resolve(Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }));
  await expect(request).rejects.toMatchObject({ status: 401 });
  expect(sessionToken()).toBe("new-session");
  expect(window.dispatchEvent).not.toHaveBeenCalled();
});

it("expires the current session when the server rejects it", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({}, { status: 401 })));
  await expect(api("/auth/me")).rejects.toMatchObject({ status: 401 });
  expect(sessionToken()).toBeNull();
  expect(window.dispatchEvent).toHaveBeenCalledOnce();
});

it("keeps sign-in when tab storage is lost after closing the browser", () => {
  sessionStorage.removeItem("splitwise.session.token");
  expect(localStorage.getItem("splitwise.session.token")).toBe("current-session");
  expect(sessionToken()).toBe("current-session");
});

it("migrates an existing tab session without requiring another login", () => {
  localStorage.removeItem("splitwise.session.token");
  sessionStorage.setItem("splitwise.session.token", "previous-session");
  expect(sessionToken()).toBe("previous-session");
  expect(localStorage.getItem("splitwise.session.token")).toBe("previous-session");
  expect(sessionStorage.getItem("splitwise.session.token")).toBeNull();
});

it("clears both persistent and previous tab credentials on logout", () => {
  sessionStorage.setItem("splitwise.session.token", "previous-session");
  setSessionToken(null);
  expect(sessionToken()).toBeNull();
  expect(localStorage.getItem("splitwise.session.token")).toBeNull();
  expect(sessionStorage.getItem("splitwise.session.token")).toBeNull();
});
