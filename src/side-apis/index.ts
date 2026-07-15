/**
 * agentdb/side-apis — the explicit, labeled list of endpoints that are NOT
 * the unified JSON-LD action endpoint. Nothing else is proxied; consumers
 * must tag these calls `transport: "side-api"` in transcripts.
 *
 * Currently covered: agent pairing (`POST /api/agents/pair`) and agent
 * token rotation (`POST /api/agents/token`). Usage/cost and Stripe billing
 * routes join here when `@app/admin` needs them (plan Phase 3).
 */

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
