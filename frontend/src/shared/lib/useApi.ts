import { useEffect, useState } from "react";
import { api } from "./api";
export function useApi<T>(path: string | null, revision: number | string = 0) {
  const [retry, setRetry] = useState(0);
  const key = `${path}:${revision}:${retry}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>(
    { key: "" },
  );
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    async function load(): Promise<T> {
      let url = path!;
      for (let attempt = 0; attempt < 30; attempt++) {
        const result = await api<T & { status?: string; pollUrl?: string }>(
          url,
          { signal: controller.signal },
        );
        if (result.status !== "processing" || !result.pollUrl) return result;
        if (!result.pollUrl.startsWith("/groups/"))
          throw new Error("Địa chỉ kiểm tra phương án không hợp lệ.");
        url = result.pollUrl;
        await new Promise<void>((resolve, reject) => {
          const abort = () => {
            clearTimeout(timer);
            reject(new Error("Đã dừng tải."));
          };
          const timer = setTimeout(() => {
            controller.signal.removeEventListener("abort", abort);
            resolve();
          }, 500);
          controller.signal.addEventListener("abort", abort, { once: true });
        });
        if (controller.signal.aborted) throw new Error("Đã dừng tải.");
      }
      throw new Error("Phương án chưa sẵn sàng. Hãy thử lại.");
    }
    void load()
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ key, error: (error as Error).message });
      });
    return () => controller.abort();
  }, [key, path]);
  const current = state.key === key ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    loading: !!path && !current,
    retry: () => setRetry((n) => n + 1),
  };
}
