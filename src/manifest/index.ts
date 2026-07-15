/**
 * agentdb/manifest — the connection manifest (bootstrap PRD FR-B5) and its
 * secret-leak guard.
 *
 * Plain versioned JSON, deliberately NOT JSON-LD: it is client
 * configuration, not an /api/action payload. It carries identifiers and
 * endpoints only; `assertNoSecrets` is the single chokepoint every render,
 * copy, and download passes through, so a credential can never leave an
 * app inside a manifest even if a future field regresses.
 */

import {
  isOpaqueToken,
  JWT_ANYWHERE_RE,
  OTP_RE,
  stringLeaves,
  UUID_RE,
} from "../core/redact";

export interface ConnectionManifest {
  version: 1;
  baseUrl: string;
  actionEndpoint: "/api/action";
  organizationId: string;
  additionalType: string;
  workspace?: {
    id: string;
    apiKeyRequired: boolean;
  };
  agent?: {
    organizationId: string;
    pairingEndpoint: "/api/agents/pair";
  };
  authentication: {
    humanMode: "email-otp";
    agentMode: "pairing-token";
    tokenStorage: "memory";
  };
}

export function buildManifest(opts: {
  baseUrl: string;
  organizationId: string;
  additionalType: string;
  workspaceId?: string;
  workspaceApiKeyRequired?: boolean;
  agentOrganizationId?: string;
}): ConnectionManifest {
  return {
    version: 1,
    baseUrl: opts.baseUrl,
    actionEndpoint: "/api/action",
    organizationId: opts.organizationId,
    additionalType: opts.additionalType,
    ...(opts.workspaceId
      ? {
          workspace: {
            id: opts.workspaceId,
            apiKeyRequired: opts.workspaceApiKeyRequired ?? true,
          },
        }
      : {}),
    ...(opts.agentOrganizationId
      ? {
          agent: {
            organizationId: opts.agentOrganizationId,
            pairingEndpoint: "/api/agents/pair",
          },
        }
      : {}),
    authentication: {
      humanMode: "email-otp",
      agentMode: "pairing-token",
      tokenStorage: "memory",
    },
  };
}

/**
 * Throws when any manifest string looks like a JWT, OTP code, pairing
 * token, API-key value, or other opaque credential. URLs and UUIDs are
 * the only long values a manifest legitimately carries.
 */
export function assertNoSecrets(manifest: ConnectionManifest): void {
  for (const leaf of stringLeaves(manifest)) {
    if (JWT_ANYWHERE_RE.test(leaf)) {
      throw new Error("manifest leak guard: JWT-shaped value found");
    }
    if (OTP_RE.test(leaf)) {
      throw new Error("manifest leak guard: OTP-shaped value found");
    }
    if (
      !UUID_RE.test(leaf) &&
      !leaf.startsWith("http") &&
      !leaf.startsWith("/") &&
      isOpaqueToken(leaf)
    ) {
      throw new Error("manifest leak guard: credential-shaped value found");
    }
  }
}

/** Serialize for display/download; refuses on any credential-shaped leaf. */
export function manifestJson(manifest: ConnectionManifest): string {
  assertNoSecrets(manifest);
  return JSON.stringify(manifest, null, 2);
}
