import { Worker } from "node:worker_threads";
import { AppError } from "./errors.js";
import type { suggestSettlements } from "./settlement-core.js";
let running = 0;
export async function planInWorker(
  balances: Parameters<typeof suggestSettlements>[0],
  options: Parameters<typeof suggestSettlements>[1],
) {
  if (running >= 4)
    throw new AppError(
      503,
      "SOLVER_BUSY",
      "Bộ tính đang bận. Vui lòng thử lại.",
    );
  running++;
  try {
    return await new Promise<ReturnType<typeof suggestSettlements>>(
      (resolve, reject) => {
        const worker = new Worker(
          `const {parentPort,workerData}=require('node:worker_threads'); import(workerData.url).then(m=>{try{parentPort.postMessage({result:m.suggestSettlements(workerData.balances,workerData.options)});}catch(e){parentPort.postMessage({error:true});}});`,
          {
            eval: true,
            workerData: {
              url: new URL("../../../src/settlement.mjs", import.meta.url).href,
              balances,
              options:
                options?.mode === "collector"
                  ? options
                  : {
                      ...options,
                      exactLimit: Math.max(
                        1,
                        Math.min(
                          20,
                          Number(process.env.SOLVER_EXACT_LIMIT ?? 20) || 20,
                        ),
                      ),
                    },
            },
          },
        );
        const timer = setTimeout(() => {
          void worker.terminate();
          reject(
            new AppError(
              503,
              "SOLVER_TIMEOUT",
              "Chưa tính xong phương án trong giới hạn thời gian. Hãy thử chế độ gom hoặc thử lại.",
            ),
          );
        }, 10000);
        worker.once("message", (message) => {
          clearTimeout(timer);
          void worker.terminate();
          if (message.error)
            reject(
              new AppError(
                400,
                "INVALID_PLAN",
                "Dữ liệu phương án không hợp lệ.",
              ),
            );
          else resolve(message.result);
        });
        worker.once("error", () => {
          clearTimeout(timer);
          reject(
            new AppError(503, "SOLVER_FAILED", "Chưa tính được phương án."),
          );
        });
      },
    );
  } finally {
    running--;
  }
}
