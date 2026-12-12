import type { ApiErrorResponse } from "../../../../packages/contracts/src/index";
let csrf = "",
  generation = 0;
export function setCsrf(value: string) {
  csrf = value;
}
export function resetClientSession() {
  csrf = "";
  generation++;
}
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: ApiErrorResponse["error"]["fieldErrors"],
  ) {
    super(message);
  }
}
async function request(url: string, options: RequestInit = {}) {
  const epoch = generation,
    headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (options.method && !["GET", "HEAD"].includes(options.method.toUpperCase()))
    headers.set("X-CSRF-Token", csrf);
  const response = await fetch("/api" + url, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (epoch !== generation)
    throw new DOMException("Session changed", "AbortError");
  if (!response.ok) {
    const body = (await response
      .json()
      .catch(() => ({}))) as Partial<ApiErrorResponse>;
    throw new ApiError(
      response.status,
      body.error?.code ?? "REQUEST_FAILED",
      body.error?.message ?? "Request failed",
      body.error?.fieldErrors,
    );
  }
  return response;
}
export async function api<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await request(url, options);
  if (response.status === 204) return undefined as T;
  return response.json();
}
export async function content(url: string, signal?: AbortSignal) {
  return (await request(url, { signal })).arrayBuffer();
}
export const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
});
export const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError";
