import type {
  OperationResponse,
  UploadResponse,
} from "../../../../packages/contracts/src/index";
import { UPLOAD_POLL_ATTEMPTS } from "../constants/workspace";
import { documentsApi } from "./documents.service";
import { ApiError } from "./http";
export function delay(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Cancelled", "AbortError"));
      return;
    }
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      reject(new DOMException("Cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}
export async function awaitUpload(
  result: UploadResponse,
  options: {
    signal?: AbortSignal;
    attempts?: number;
    read?: (id: string, signal?: AbortSignal) => Promise<OperationResponse>;
    pause?: (ms: number, signal?: AbortSignal) => Promise<void>;
  } = {},
): Promise<string> {
  if (result.documentId) return result.documentId;
  if (!result.operationId) throw new Error("Upload returned no operation");
  const read = options.read ?? documentsApi.operation,
    pause = options.pause ?? delay;
  for (let i = 0; i < (options.attempts ?? UPLOAD_POLL_ATTEMPTS); i++) {
    const op = await read(result.operationId, options.signal);
    if (op.state === "committed") return op.documentId;
    if (op.state === "cleaned" || op.state === "aborting")
      throw new Error("Upload failed");
    await pause(1000, options.signal);
  }
  throw new ApiError(
    408,
    "OPERATION_PENDING",
    "Upload is still processing. Refresh to check its result.",
  );
}
