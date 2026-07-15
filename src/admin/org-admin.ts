/**
 * Tenant-operations admin flows (admin-apps PRD slice 4) over the unified
 * JSON-LD action endpoint: agent lifecycle (pairing status, block,
 * session revocation), organization members (roles, invitations,
 * ownership transfer), and workspace API keys (list/delete — creation
 * lives on BootstrapClient with the one-time value).
 *
 * Server contracts (skills.md §15, OrganizationConverter):
 * - Agent operational commands ride an UpdateAction's `instrument` as
 *   PropertyValue name/value pairs (`blockClient`, `removeSessions`,
 *   `regeneratePairingToken`).
 * - Member reads are a SearchAction on the org with
 *   `additionalType: "OrganizationRole"`.
 * - API keys are DigitalDocument (`additionalType: "ApiKey"`) scoped by
 *   `publisher.@id` (the workspace).
 */

import {
  ActionResult,
  CONTEXT,
  findPropertyValue,
  OrgSummary,
} from "../core/jsonld";
import { BootstrapClient } from "./bootstrap-client";

export interface AgentDetail {
  id: string;
  name: string;
  pairingStatus?: string;
  isBlocked: boolean;
  activeSessionCount: number;
  defaultScope?: string;
  pairingExpiresAt?: string;
}

export interface MemberSummary {
  roleId: string;
  roleName: string;
  startDate?: string;
  memberId: string;
  memberName: string;
}

export interface ApiKeySummary {
  id: string;
  name?: string;
  [key: string]: unknown;
}

export class OrgAdminClient {
  constructor(private readonly client: BootstrapClient) {}

  /**
   * List the caller's organizations of one `additionalType` (Workspace,
   * Agent, Team, …). "List my organizations" (plain searchOrgs) returns
   * only top-level orgs — child orgs surface through this type-scoped
   * search.
   */
  async listByType(
    token: string,
    additionalType: string
  ): Promise<ActionResult & { orgs?: OrgSummary[] }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        object: { "@type": "Organization", additionalType },
      },
      `List ${additionalType} organizations`,
      token
    );
    const rows: any[] = Array.isArray(res.data?.result) ? res.data.result : [];
    return {
      ...res,
      orgs: rows.map((r) => ({
        id: String(r["@id"] ?? ""),
        name: String(r.name ?? ""),
        additionalType: String(r.additionalType ?? additionalType),
      })),
    };
  }

  // ── Agents ────────────────────────────────────────────────────────────

  async agentDetail(
    token: string,
    agentOrgId: string
  ): Promise<ActionResult & { detail?: AgentDetail }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "FindAction",
        object: { "@type": "Organization", "@id": agentOrgId },
      },
      "Read agent pairing status",
      token
    );
    const r = res.data?.result;
    if (res.error || !r) return res;
    return {
      ...res,
      detail: {
        id: String(r["@id"] ?? agentOrgId),
        name: String(r.name ?? ""),
        pairingStatus: findPropertyValue(r, "pairingStatus"),
        isBlocked: findPropertyValue(r, "isBlocked") === "true",
        activeSessionCount: Number(
          findPropertyValue(r, "activeSessionCount") ?? "0"
        ),
        defaultScope: findPropertyValue(r, "defaultScope"),
        pairingExpiresAt: findPropertyValue(r, "pairingExpiresAt"),
      },
    };
  }

  private agentCommand(
    token: string,
    agentOrgId: string,
    label: string,
    command: string,
    value: boolean
  ): Promise<ActionResult> {
    return this.client.action(
      {
        "@context": CONTEXT,
        "@type": "UpdateAction",
        object: {
          "@type": "Organization",
          "@id": agentOrgId,
          additionalType: "Agent",
        },
        instrument: [{ "@type": "PropertyValue", name: command, value }],
      },
      label,
      token
    );
  }

  /** Block (true) or unblock (false) the paired client. */
  setAgentBlocked(
    token: string,
    agentOrgId: string,
    blocked: boolean
  ): Promise<ActionResult> {
    return this.agentCommand(
      token,
      agentOrgId,
      blocked ? "Block agent client" : "Unblock agent client",
      "blockClient",
      blocked
    );
  }

  /** Revoke every active agent session — the agent must re-pair. */
  revokeAgentSessions(
    token: string,
    agentOrgId: string
  ): Promise<ActionResult> {
    return this.agentCommand(
      token,
      agentOrgId,
      "Revoke agent sessions",
      "removeSessions",
      true
    );
  }

  // ── Members ───────────────────────────────────────────────────────────

  async listMembers(
    token: string,
    orgId: string
  ): Promise<ActionResult & { members?: MemberSummary[] }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        object: {
          "@type": "Organization",
          "@id": orgId,
          additionalType: "OrganizationRole",
        },
      },
      "List organization members",
      token
    );
    const rows: any[] = Array.isArray(res.data?.result) ? res.data.result : [];
    return {
      ...res,
      members: rows
        .map((row) => row?.member)
        .filter(Boolean)
        .map((m) => ({
          roleId: String(m["@id"] ?? ""),
          roleName: String(m.roleName ?? ""),
          startDate: m.startDate ? String(m.startDate) : undefined,
          memberId: String(m.member?.["@id"] ?? ""),
          memberName: String(m.member?.name ?? ""),
        })),
    };
  }

  /** Invite another organization into this one (org-to-org invitation). */
  inviteMember(
    token: string,
    orgId: string,
    invitedOrgId: string,
    role: "OWNER" | "ADMIN" | "MEMBER" = "MEMBER"
  ): Promise<ActionResult> {
    return this.client.action(
      {
        "@context": CONTEXT,
        "@type": "InviteAction",
        agent: { "@type": "Organization", "@id": orgId },
        recipient: { "@type": "Organization", "@id": invitedOrgId },
        instrument: { "@type": "Role", roleName: role },
      },
      `Invite ${invitedOrgId} as ${role}`,
      token
    );
  }

  /** Transfer organization ownership to another user (irreversible). */
  transferOwnership(
    token: string,
    orgId: string,
    newOwnerUserId: string
  ): Promise<ActionResult> {
    return this.client.action(
      {
        "@context": CONTEXT,
        "@type": "TransferAction",
        object: {
          organization: { "@type": "Organization", "@id": orgId },
          toRecipient: { "@type": "Person", "@id": newOwnerUserId },
        },
      },
      "Transfer organization ownership",
      token
    );
  }

  // ── Workspace API keys ────────────────────────────────────────────────

  async listWorkspaceApiKeys(
    token: string,
    workspaceId: string
  ): Promise<ActionResult & { keys?: ApiKeySummary[] }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        object: {
          "@type": "DigitalDocument",
          additionalType: "ApiKey",
          publisher: { "@id": workspaceId },
        },
      },
      "List workspace API keys",
      token
    );
    const rows: any[] = Array.isArray(res.data?.result) ? res.data.result : [];
    return {
      ...res,
      keys: rows.map((k) => ({
        id: String(k["@id"] ?? k.identifier ?? ""),
        name: k.name ? String(k.name) : undefined,
        ...k,
      })),
    };
  }

  deleteWorkspaceApiKey(
    token: string,
    workspaceId: string,
    keyId: string
  ): Promise<ActionResult> {
    return this.client.action(
      {
        "@context": CONTEXT,
        "@type": "DeleteAction",
        object: {
          "@type": "DigitalDocument",
          additionalType: "ApiKey",
          "@id": keyId,
          publisher: { "@id": workspaceId },
        },
      },
      "Delete workspace API key",
      token
    );
  }
}
