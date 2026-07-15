/**
 * EXTERNAL e2e sequence — the transition OUT of AgentDB: the secret-free
 * connection manifest an external system imports, the pairing exchange the
 * external agent performs on the side API, the agent-JWT privilege
 * boundary, and the FR-B6 import contract with a brand-new independent
 * identity.
 *
 * The coupling contract is the ctx object: the internal run's outcome
 * (same in-memory session, organization, workspace, agent org, and the
 * fresh unconsumed pairing token) flows straight in — no re-authentication
 * and no re-discovery. Run the internal E2E (or walk the wizard) first.
 */

import { BootstrapClient } from "../admin/bootstrap-client";
import { CONTEXT, findPropertyValue, OrgSummary } from "../core/jsonld";
import { assertNoSecrets, buildManifest } from "../manifest";
import { pairAgent } from "../side-apis";
import { AutoStep, makeStepper } from "./stepper";

export interface ExternalRunCtx {
  session: { token: string; email: string };
  org: OrgSummary;
  workspaceId?: string;
  agentOrgId?: string;
  apiKeyIssued: boolean;
  /** One-time pairing token handed over by the internal run (unconsumed). */
  pairingToken?: string;
}

export interface ExternalRunOutcome {
  ok: boolean;
  steps: AutoStep[];
}

const STEP_NAMES = [
  "Manifest built from the internal outcome — passes the secret-leak guard",
  "Leak guard rejects a seeded JWT (negative)",
  "Agent pairing exchange with the handed-over token (side API)",
  "Pairing visible to the tenant admin — status and session count",
  "Agent JWT cannot perform human-admin mutation",
  "Import contract — independent human OTP identity",
] as const;

export async function runExternalE2E(
  client: BootstrapClient,
  ctx: ExternalRunCtx,
  onUpdate: (steps: AutoStep[]) => void
): Promise<ExternalRunOutcome> {
  const { steps, step } = makeStepper(STEP_NAMES, onUpdate);
  const out: ExternalRunOutcome = { ok: false, steps };
  const adminToken = ctx.session.token;
  const suffix = Date.now().toString(36);

  // 1 — manifest + leak guard, straight from the internal outcome
  const manifest = buildManifest({
    baseUrl: client.baseUrl,
    organizationId: ctx.org.id,
    additionalType: ctx.org.additionalType,
    workspaceId: ctx.workspaceId,
    workspaceApiKeyRequired: ctx.apiKeyIssued,
    agentOrganizationId: ctx.agentOrgId,
  });
  if (
    !(await step(async () => {
      assertNoSecrets(manifest);
    }))
  )
    return out;

  // 2 — leak guard negative: a JWT-seeded manifest must be rejected
  if (
    !(await step(async () => {
      const poisoned = {
        ...manifest,
        organizationId: adminToken, // deliberately a JWT
      };
      try {
        assertNoSecrets(poisoned);
      } catch {
        return "seeded JWT correctly rejected";
      }
      throw new Error("leak guard accepted a JWT-shaped value");
    }))
  )
    return out;

  // 3 — pairing exchange (the agent's own side-API call, with the one-time
  // token the internal run rotated and handed over)
  let agentJwt: string | undefined;
  let pairingToken = ctx.pairingToken;
  if (
    !(await step(async () => {
      if (!pairingToken) {
        throw new Error(
          "no unconsumed pairing token handed over — run the internal E2E first"
        );
      }
      const res = await pairAgent(client.baseUrl, pairingToken);
      if (!res.accessToken) {
        throw new Error(res.error ?? `pairing failed: HTTP ${res.status}`);
      }
      agentJwt = res.accessToken;
      pairingToken = undefined; // consumed
    }))
  )
    return out;

  // 4 — the external act is observable internally (reverse coupling): the
  // tenant admin's session sees the agent as paired
  if (
    !(await step(async () => {
      const res = await client.action(
        {
          "@context": CONTEXT,
          "@type": "FindAction",
          object: { "@type": "Organization", "@id": ctx.agentOrgId },
        },
        "Admin: read agent pairing status",
        adminToken
      );
      if (res.error) throw new Error(res.errorMessage ?? "agent read failed");
      const status = findPropertyValue(res.data?.result, "pairingStatus");
      const sessions = Number(
        findPropertyValue(res.data?.result, "activeSessionCount") ?? "0"
      );
      if (status !== "paired" && sessions < 1) {
        throw new Error("pairing not reflected on the agent organization");
      }
      return `pairingStatus=${status}, activeSessionCount=${sessions}`;
    }))
  )
    return out;

  // 5 — agent JWT must NOT pass as a human admin credential
  if (
    !(await step(async () => {
      const res = await client.createOrg(agentJwt!, {
        name: `external-${suffix}-should-fail`,
        additionalType: "Team",
        parentId: ctx.org.id,
      });
      if (!res.error) {
        throw new Error("agent JWT was allowed to create an organization");
      }
      return `refused as expected (HTTP ${res.status})`;
    }))
  )
    return out;

  // 6 — FR-B6 human import: a brand-new identity authenticates on its own
  // using ONLY manifest fields (baseUrl + actionEndpoint).
  if (
    !(await step(async () => {
      const importerEmail = `bootstrap-import-${suffix}@example.com`;
      const req = await client.requestOtp(importerEmail);
      if (!req.devEchoCode) throw new Error("no dev echo for importer");
      const ver = await client.verifyOtp(importerEmail, req.devEchoCode);
      if (ver.error || !ver.token) throw new Error(ver.message);
      const search = await client.action(
        {
          "@context": CONTEXT,
          "@type": "SearchAction",
          object: { "@type": "Organization" },
        },
        "Importer: authenticated SearchAction",
        ver.token
      );
      if (search.error) {
        throw new Error("importer's authenticated SearchAction failed");
      }
      return `independent identity ${importerEmail} operational`;
    }))
  )
    return out;

  out.ok = true;
  return out;
}
