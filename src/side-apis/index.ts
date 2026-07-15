/**
 * agentdb/side-apis — the explicit, labeled list of endpoints that are NOT
 * the unified JSON-LD action endpoint. Nothing else is proxied; consumers
 * must tag these calls `transport: "side-api"` in transcripts (helpers
 * here do that automatically when given a log function).
 *
 * Covered: agent pairing (`POST /api/agents/pair`), agent token rotation
 * (`POST /api/agents/token`), usage/cost reads (`GET /api/usage*`), and
 * the Stripe billing routes (`/api/admin/stripe/*`). The `billing.*`
 * JSON-LD scopes replace these one by one as their handlers ship
 * server-side (BILLING-ACTION-API-JSONLD) — cost-ceiling already moved to
 * `agentdb/admin`'s BillingClient.
 */

import { redactDeep } from "../core/redact";
import { LogFn } from "../core/transcript";

/** Loosely-typed side-API response envelope. */
export interface SideApiResult<T = any> {
  status: number;
  data: T | null;
  error?: string;
}

async function sideApi<T = any>(
  baseUrl: string,
  path: string,
  opts: {
    method: "GET" | "POST";
    token?: string;
    body?: unknown;
    label: string;
    log?: LogFn;
  }
): Promise<SideApiResult<T>> {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  let status = 0;
  let data: any = null;
  let networkError: string | undefined;
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    status = res.status;
    data = await res.json().catch(() => null);
  } catch (e) {
    networkError = e instanceof Error ? e.message : String(e);
  }
  opts.log?.({
    ts: new Date().toISOString(),
    label: opts.label,
    actionType: `${opts.method} ${path}`,
    targetType: "",
    transport: "side-api",
    status,
    request: redactDeep(opts.body ?? null),
    response: redactDeep(networkError ? { networkError } : data),
  });
  const failed = status >= 400 || status === 0;
  return {
    status,
    data,
    error: failed
      ? networkError ?? data?.error ?? data?.message ?? `HTTP ${status}`
      : undefined,
  };
}

// ── Usage & cost (rest service) ──────────────────────────────────────────

/** Current-period usage breakdown for the caller's organization. */
export function getUsage(
  baseUrl: string,
  token: string,
  log?: LogFn
): Promise<SideApiResult> {
  return sideApi(baseUrl, "/api/usage", {
    method: "GET",
    token,
    label: "Read usage breakdown",
    log,
  });
}

/** PAYG billing status: unbilled balance, thresholds, Stripe linkage. */
export function getBillingStatus(
  baseUrl: string,
  token: string,
  log?: LogFn
): Promise<SideApiResult> {
  return sideApi(baseUrl, "/api/usage/billing-status", {
    method: "GET",
    token,
    label: "Read billing status",
    log,
  });
}

/** Plan pricing + overage rate card. */
export function getPricing(
  baseUrl: string,
  token: string,
  log?: LogFn
): Promise<SideApiResult> {
  return sideApi(baseUrl, "/api/usage/pricing", {
    method: "GET",
    token,
    label: "Read pricing",
    log,
  });
}

// ── Stripe billing (side APIs until billing.* JSON-LD handlers ship) ─────

/** Subscription + payment history for the caller's organization. */
export function getPaymentHistory(
  baseUrl: string,
  token: string,
  log?: LogFn
): Promise<SideApiResult> {
  return sideApi(baseUrl, "/api/admin/stripe/payment-history", {
    method: "GET",
    token,
    label: "Read payment history",
    log,
  });
}

/** Stripe-hosted billing portal session; returns the portal URL. */
export function createBillingPortalSession(
  baseUrl: string,
  token: string,
  returnUrl: string,
  log?: LogFn
): Promise<SideApiResult<{ url?: string }>> {
  return sideApi(baseUrl, "/api/admin/stripe/billing-portal", {
    method: "POST",
    token,
    body: { return_url: returnUrl },
    label: "Create billing portal session",
    log,
  });
}

/** Stripe checkout session for a plan (payment-session route). */
export function createPaymentSession(
  baseUrl: string,
  token: string,
  body: Record<string, unknown>,
  log?: LogFn
): Promise<SideApiResult> {
  return sideApi(baseUrl, "/api/admin/stripe/payment-session", {
    method: "POST",
    token,
    body,
    label: "Create checkout session",
    log,
  });
}

export interface PairResult {
  status: number;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
}

/**
 * Exchange a one-time pairing token for an agent JWT. This is the agent's
 * own side-API call — an admin app never performs it on the agent's
 * behalf outside of test sequences.
 */
export async function pairAgent(
  baseUrl: string,
  pairingToken: string
): Promise<PairResult> {
  try {
    const res = await fetch(`${baseUrl}/api/agents/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairing_token: pairingToken }),
    });
    const data: any = await res.json().catch(() => null);
    if (res.status !== 200 || !data?.access_token) {
      return {
        status: res.status,
        error: data?.error ?? `pairing failed: HTTP ${res.status}`,
      };
    }
    return {
      status: res.status,
      accessToken: String(data.access_token),
      refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
    };
  } catch (e) {
    return { status: 0, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Rotate an agent session's tokens with its refresh token. */
export async function rotateAgentToken(
  baseUrl: string,
  refreshToken: string
): Promise<PairResult> {
  try {
    const res = await fetch(`${baseUrl}/api/agents/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const data: any = await res.json().catch(() => null);
    if (res.status !== 200 || !data?.access_token) {
      return {
        status: res.status,
        error: data?.error ?? `token rotation failed: HTTP ${res.status}`,
      };
    }
    return {
      status: res.status,
      accessToken: String(data.access_token),
      refreshToken: data.refresh_token ? String(data.refresh_token) : undefined,
    };
  } catch (e) {
    return { status: 0, error: e instanceof Error ? e.message : String(e) };
  }
}
