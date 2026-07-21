/**
 * BootstrapClient — the typed admin-flow client proven by the tenant-admin
 * example wizard. Every operation is a schema.org action on ONE endpoint
 * (`POST {baseUrl}/api/action`). Two hard rules carry over from the
 * bootstrap PRD: the JWT lives in memory only (the caller holds it; this
 * class never stores one), and every transcript entry passes through
 * `redactDeep` before it is stored or rendered — secrets never reach
 * consumer state.
 */

import {
  ActionResult,
  asArray,
  CONTEXT,
  extractItems,
  findPropertyValue,
  OrgSummary,
} from "../core/jsonld";
import { redactDeep } from "../core/redact";
import { LogFn, Transport } from "../core/transcript";

export class BootstrapClient {
  constructor(public readonly baseUrl: string, private readonly log: LogFn) {}

  private async post(
    path: string,
    body: unknown,
    opts: {
      token?: string;
      label: string;
      transport: Transport;
      headers?: Record<string, string>;
    }
  ): Promise<ActionResult> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    let status = 0;
    let data: any = null;
    let networkError: string | undefined;
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      status = res.status;
      data = await res.json().catch(() => null);
    } catch (e) {
      networkError = e instanceof Error ? e.message : String(e);
    }
    const b = body as any;
    this.log({
      ts: new Date().toISOString(),
      label: opts.label,
      actionType: String(b?.["@type"] ?? path),
      targetType: String(b?.object?.["@type"] ?? ""),
      transport: opts.transport,
      status,
      request: redactDeep(body),
      response: redactDeep(networkError ? { networkError } : data),
    });
    const failed =
      status >= 400 ||
      status === 0 ||
      data?.actionStatus === "FailedActionStatus";
    return {
      status,
      data,
      error: failed,
      errorMessage: networkError ?? data?.error?.description,
    };
  }

  action(
    body: unknown,
    label: string,
    token?: string,
    extraHeaders?: Record<string, string>
  ): Promise<ActionResult> {
    return this.post("/api/action", body, {
      token,
      label,
      transport: "jsonld-action",
      headers: extraHeaders,
    });
  }

  // ── Reachability (Connect screen) ────────────────────────────────────────

  /** A no-auth LoginAction-shaped probe would send mail; use a bare fetch. */
  async probe(): Promise<{ reachable: boolean; detail: string }> {
    try {
      const res = await fetch(`${this.baseUrl}/api/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      // Any HTTP answer (even 4xx) proves the endpoint exists.
      return { reachable: true, detail: `HTTP ${res.status}` };
    } catch (e) {
      return {
        reachable: false,
        detail: e instanceof Error ? e.message : String(e),
      };
    }
  }

  // ── Authentication (LoginAction OTP) ─────────────────────────────────────

  private loginBody(email: string, code?: string) {
    return {
      "@context": CONTEXT,
      "@type": "LoginAction",
      object: { "@type": "Person", email },
      ...(code
        ? {
            instrument: [
              { "@type": "PropertyValue", name: "code", value: code },
            ],
          }
        : {}),
    };
  }

  /** Request the emailed 6-digit code. Dev servers may echo it back. */
  async requestOtp(
    email: string
  ): Promise<ActionResult & { devEchoCode?: string }> {
    const res = await this.action(
      this.loginBody(email),
      `Request sign-in code for ${email}`
    );
    const echo = asArray<any>(res.data?.instrument).find(
      (p) => p?.name === "code"
    )?.value;
    return { ...res, devEchoCode: echo != null ? String(echo) : undefined };
  }

  /** Verify the code → JWT (held by the caller in memory only). */
  async verifyOtp(
    email: string,
    code: string
  ): Promise<{
    error: boolean;
    message?: string;
    token?: string;
    userId?: string;
  }> {
    const res = await this.action(
      this.loginBody(email, code),
      "Verify sign-in code"
    );
    const token: string | undefined = res.data?.result?.text;
    if (res.error || !token) {
      return {
        error: true,
        message: res.errorMessage ?? "Verification failed — check the code.",
      };
    }
    return {
      error: false,
      token,
      userId: String(res.data?.agent?.identifier ?? ""),
    };
  }

  // ── Organizations ────────────────────────────────────────────────────────

  async searchOrgs(token: string): Promise<OrgSummary[]> {
    const res = await this.action(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        object: { "@type": "Organization" },
      },
      "List my organizations",
      token
    );
    if (res.error) return [];
    return extractItems(res.data)
      .filter((o) => o?.["@id"])
      .map((o) => ({
        id: String(o["@id"]),
        name: String(o.name ?? ""),
        additionalType: String(o.additionalType ?? "Organization"),
      }));
  }

  async createOrg(
    token: string,
    opts: {
      name: string;
      additionalType: string;
      parentId?: string;
      description?: string;
    }
  ): Promise<ActionResult & { orgId?: string; created?: any }> {
    const res = await this.action(
      {
        "@context": CONTEXT,
        "@type": "CreateAction",
        object: {
          "@type": "Organization",
          additionalType: opts.additionalType,
          name: opts.name,
          ...(opts.description ? { description: opts.description } : {}),
          ...(opts.parentId
            ? {
                parentOrganization: {
                  "@type": "Organization",
                  "@id": opts.parentId,
                },
              }
            : {}),
        },
      },
      `Create ${opts.additionalType} organization "${opts.name}"`,
      token
    );
    const created = res.data?.result;
    return { ...res, created, orgId: created?.["@id"] };
  }

  /** Verify a resource exists (bootstrap journey step 10). */
  async findOrg(token: string, orgId: string): Promise<boolean> {
    const res = await this.action(
      {
        "@context": CONTEXT,
        "@type": "FindAction",
        object: { "@type": "Organization", "@id": orgId },
      },
      "Verify organization",
      token
    );
    return !res.error && extractItems(res.data).length > 0;
  }

  async joinOrgs(
    token: string,
    memberId: string,
    targetId: string,
    label: string
  ): Promise<ActionResult> {
    return this.action(
      {
        "@context": CONTEXT,
        "@type": "JoinAction",
        agent: { "@type": "Organization", "@id": memberId },
        object: { "@type": "Organization", "@id": targetId },
      },
      label,
      token
    );
  }

  // ── Workspace API key ────────────────────────────────────────────────────

  async createWorkspaceApiKey(
    token: string,
    workspaceId: string,
    name: string
  ): Promise<ActionResult & { keyValue?: string; keyId?: string }> {
    const res = await this.action(
      {
        "@context": CONTEXT,
        "@type": "CreateAction",
        object: {
          "@type": "DigitalDocument",
          additionalType: "ApiKey",
          name,
          publisher: { "@type": "Organization", "@id": workspaceId },
        },
      },
      `Create workspace API key "${name}"`,
      token
    );
    const result = res.data?.result;
    // The value rides the result identifier as a PropertyValue named "key".
    const keyValue =
      findPropertyValue(result, "key") ??
      findPropertyValue(result, "api_key") ??
      findPropertyValue(result, "apiKey");
    return { ...res, keyValue, keyId: result?.["@id"] };
  }

  // ── Agent connection ─────────────────────────────────────────────────────

  /**
   * Creating the Agent org auto-provisions its domain and returns the
   * one-time pairing token as PropertyValue rows on the result identifier.
   */
  async createAgentOrg(
    token: string,
    name: string,
    parentId: string
  ): Promise<
    ActionResult & {
      agentOrgId?: string;
      pairingToken?: string;
      pairingExpiresAt?: string;
    }
  > {
    const res = await this.createOrg(token, {
      name,
      additionalType: "Agent",
      parentId,
    });
    return {
      ...res,
      agentOrgId: res.orgId,
      pairingToken: findPropertyValue(res.created, "pairingToken"),
      pairingExpiresAt: findPropertyValue(res.created, "pairingExpiresAt"),
    };
  }

  /**
   * Rotate the agent org's one-time pairing token
   * (admin `UpdateAction` + `regeneratePairingToken` instrument).
   */
  async rotatePairingToken(
    token: string,
    agentOrgId: string
  ): Promise<
    ActionResult & { pairingToken?: string; pairingExpiresAt?: string }
  > {
    const res = await this.action(
      {
        "@context": CONTEXT,
        "@type": "UpdateAction",
        object: {
          "@type": "Organization",
          "@id": agentOrgId,
          additionalType: "Agent",
        },
        instrument: {
          "@type": "PropertyValue",
          name: "regeneratePairingToken",
          value: true,
        },
      },
      "Rotate pairing token for handoff",
      token
    );
    return {
      ...res,
      pairingToken: findPropertyValue(res.data?.result, "pairingToken"),
      pairingExpiresAt: findPropertyValue(res.data?.result, "pairingExpiresAt"),
    };
  }
}
