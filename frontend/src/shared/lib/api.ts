const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const tokenKey = "splitwise.session.token";
export function sessionToken() {
  const saved = localStorage.getItem(tokenKey);
  if (saved) return saved;
  // Preserve sessions created before persistent sign-in was introduced.
  const previous = sessionStorage.getItem(tokenKey);
  if (previous) {
    localStorage.setItem(tokenKey, previous);
    sessionStorage.removeItem(tokenKey);
  }
  return previous;
}
export function setSessionToken(value: string | null) {
  if (value) localStorage.setItem(tokenKey, value);
  else localStorage.removeItem(tokenKey);
  sessionStorage.removeItem(tokenKey);
  pending.clear();
}
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
async function response(path: string, init: RequestInit = {}) {
  const token = sessionToken();
  let result: Response;
  try {
    result = await fetch(`${base}${path}`, { ...init, signal: init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
      headers: { ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, "NETWORK_ERROR", "Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.");
  }
  if (!result.ok) {
    const data = await result.json().catch(() => null);
    if (result.status === 401 && token === sessionToken()) {
      setSessionToken(null);
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new ApiError(result.status, data?.error?.code ?? "HTTP_ERROR", data?.error?.message ?? `Yêu cầu thất bại (${result.status}).`);
  }
  return result;
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await response(path, init);
  return result.status === 204 ? undefined as T : result.json();
}
// Preserve a key after an ambiguous network failure, so retry cannot double-write.
const pending = new Map<string, string>();
export async function mutate<T>(path: string, body: object, method = "POST"): Promise<T> {
  const json = JSON.stringify(body), operation = `${sessionToken()}:${method}:${path}:${json}`;
  const key = pending.get(operation) ?? crypto.randomUUID();
  pending.set(operation, key);
  try {
    const result = await api<T>(path, { method, body: json, headers: { "Idempotency-Key": key } });
    pending.delete(operation);
    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) pending.delete(operation);
    throw error;
  }
}
export type Page<T> = { items: T[]; total: number; hasMore: boolean; limit: number; offset: number };
export async function allPages<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let offset = 0; ; offset += 100) {
    const result = await api<Page<T>>(`${path}${path.includes("?") ? "&" : "?"}limit=100&offset=${offset}`);
    items.push(...result.items);
    if (!result.hasMore) return items;
  }
}
export async function downloadApi(path: string, filename: string) {
  const blob = await (await response(path)).blob();
  const url = URL.createObjectURL(blob), anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
