/**
 * HTTP error classification (ops PRD FR-11): one place turns a status code
 * into a typed kind that app shells map to UX — session-clear, billing
 * redirect, role explanation, retry-interval — so the two admin apps can
 * never disagree about what a status means.
 */

export type HttpErrorKind =
  | "none"
  | "network"
  | "auth"
  | "billing"
  | "forbidden"
  | "rate-limited"
  | "client"
  | "server";

export function classifyStatus(status: number): HttpErrorKind {
  if (status === 0) return "network";
  if (status === 401) return "auth";
  if (status === 402) return "billing";
  if (status === 403) return "forbidden";
  if (status === 429) return "rate-limited";
  if (status >= 500) return "server";
  if (status >= 400) return "client";
  return "none";
}

/** Parse a `Retry-After` header value (seconds or HTTP date) to seconds. */
export function retryAfterSeconds(value: string | null): number | undefined {
  if (!value) return undefined;
  const asInt = Number(value);
  if (Number.isFinite(asInt) && asInt >= 0) return Math.ceil(asInt);
  const asDate = Date.parse(value);
  if (!Number.isNaN(asDate)) {
    return Math.max(0, Math.ceil((asDate - Date.now()) / 1000));
  }
  return undefined;
}
