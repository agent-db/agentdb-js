/**
 * INTERNAL e2e sequence — everything a tenant admin does INSIDE AgentDB,
 * end to end: OTP sign-in (dev echo), individual establishment with
 * idempotency, the workspace template, the agent organization, plus the
 * day-two operations (API-key rotation's mint leg, membership growth) and
 * a final pairing-token rotation whose one-time token is handed over —
 * unconsumed — to the EXTERNAL run (see external.ts).
 *
 * Pure JSON-LD call chain, no React/DOM: this is an automated test
 * verifier used by CI and by the apps' auto-run buttons. Requires a dev
 * server with OTP_DEV_ECHO=true (no inbox in the loop). Every request
 * flows through the same BootstrapClient, so a consumer's transcript
 * records the whole run redacted.
 */

import { BootstrapClient } from "../admin/bootstrap-client";
import { OrgSummary } from "../core/jsonld";
import { AutoStep, makeStepper } from "./stepper";

export interface AutoRunOutcome {
  ok: boolean;
  steps: AutoStep[];
  session?: { token: string; email: string };
  org?: OrgSummary;
  teamId?: string;
  workspaceId?: string;
  agentOrgId?: string;
  apiKeyIssued: boolean;
  /** Fresh, unconsumed one-time pairing token for the external run. */
  pairingToken?: string;
}

const STEP_NAMES = [
  "Endpoint reachable",
  "OTP requested (dev echo)",
  "OTP verified — JWT in memory",
  "Self organization auto-provisioned and verified",
  "Establishment is idempotent (no duplicate Self org)",
  "Workspace template — Team + Workspace + join",
  "Workspace API key created (one-time value)",
  "Agent organization + one-time pairing token",
  "Created resources verified by FindAction",
  "API-key rotation — replacement key minted",
  "Membership — second team created and joined to workspace",
  "Fresh pairing token rotated for external handoff",
] as const;

export async function runInternalE2E(
  client: BootstrapClient,
  onUpdate: (steps: AutoStep[]) => void
): Promise<AutoRunOutcome> {
  const { steps, step } = makeStepper(STEP_NAMES, onUpdate);
  const out: AutoRunOutcome = { ok: false, steps, apiKeyIssued: false };

  const suffix = Date.now().toString(36);
  const email = `bootstrap-e2e-${suffix}@example.com`;
  let token = "";
  let devCode: string | undefined;

  // 1 — reachability
  if (
    !(await step(async () => {
      const probe = await client.probe();
      if (!probe.reachable) throw new Error(probe.detail);
      return probe.detail;
    }))
  )
    return out;

  // 2 — OTP request
  if (
    !(await step(async () => {
      const res = await client.requestOtp(email);
      if (res.error) throw new Error(res.errorMessage ?? "request failed");
      if (!res.devEchoCode) {
        throw new Error(
          "no dev echo — set OTP_DEV_ECHO=true on the server for auto-run"
        );
      }
      devCode = res.devEchoCode;
      return `code echoed for ${email}`;
    }))
  )
    return out;

  // 3 — OTP verify
  if (
    !(await step(async () => {
      const res = await client.verifyOtp(email, devCode!);
      if (res.error || !res.token) throw new Error(res.message);
      token = res.token;
      out.session = { token, email };
    }))
  )
    return out;

  // 4 — Self org (auto-provisioned on first login; reuse, never create)
  if (
    !(await step(async () => {
      const orgs = await client.searchOrgs(token);
      const self = orgs.find((o) => o.additionalType === "Self");
      if (!self) throw new Error("no auto-provisioned Self organization");
      if (!(await client.findOrg(token, self.id))) {
        throw new Error("FindAction could not verify the Self organization");
      }
      out.org = self;
      return `${self.name} (${self.id.slice(0, 8)}…)`;
    }))
  )
    return out;

  // 5 — idempotency: a second pass still sees exactly one Self org
  if (
    !(await step(async () => {
      const again = await client.searchOrgs(token);
      const selves = again.filter((o) => o.additionalType === "Self");
      if (selves.length !== 1) {
        throw new Error(`expected exactly 1 Self org, found ${selves.length}`);
      }
      if (selves[0].id !== out.org!.id) {
        throw new Error("re-run resolved a different Self organization");
      }
    }))
  )
    return out;

  // 6 — workspace template
  const base = `e2e-${suffix}`;
  if (
    !(await step(async () => {
      const team = await client.createOrg(token, {
        name: `${base}-team`,
        additionalType: "Team",
        parentId: out.org!.id,
      });
      if (team.error || !team.orgId)
        throw new Error(team.errorMessage ?? "team create failed");
      out.teamId = team.orgId;
      const ws = await client.createOrg(token, {
        name: `${base}-workspace`,
        additionalType: "Workspace",
        parentId: out.org!.id,
      });
      if (ws.error || !ws.orgId)
        throw new Error(ws.errorMessage ?? "workspace create failed");
      out.workspaceId = ws.orgId;
      const join = await client.joinOrgs(
        token,
        out.teamId,
        out.workspaceId,
        "Join team → workspace"
      );
      if (join.error) throw new Error(join.errorMessage ?? "join failed");
    }))
  )
    return out;

  // 7 — workspace API key
  if (
    !(await step(async () => {
      const res = await client.createWorkspaceApiKey(
        token,
        out.workspaceId!,
        `${base} bootstrap key`
      );
      if (res.error) throw new Error(res.errorMessage ?? "key create failed");
      out.apiKeyIssued = true;
      // The value is used nowhere in auto-run and dropped immediately.
      return res.keyValue
        ? "key issued (value captured once, discarded)"
        : "key issued (no inline value in response)";
    }))
  )
    return out;

  // 8 — agent org + pairing token (superseded by the rotation in step 12,
  // which is the token actually handed to the external run)
  if (
    !(await step(async () => {
      const res = await client.createAgentOrg(
        token,
        `${base}-agent`,
        out.org!.id
      );
      if (res.error || !res.agentOrgId)
        throw new Error(res.errorMessage ?? "agent create failed");
      out.agentOrgId = res.agentOrgId;
      if (!res.pairingToken)
        throw new Error("no pairing token in create response");
      return `expires ${res.pairingExpiresAt ?? "(unknown)"}`;
    }))
  )
    return out;

  // 9 — verify resources
  if (
    !(await step(async () => {
      for (const [label, id] of [
        ["team", out.teamId],
        ["workspace", out.workspaceId],
        ["agent org", out.agentOrgId],
      ] as const) {
        if (!id || !(await client.findOrg(token, id))) {
          throw new Error(`FindAction could not verify the ${label}`);
        }
      }
    }))
  )
    return out;

  // 10 — key rotation, mint-replacement leg (getWorkspaceApiKeys list/delete
  // is a known server gap for Workspace-type orgs — documented in the plan)
  if (
    !(await step(async () => {
      const res = await client.createWorkspaceApiKey(
        token,
        out.workspaceId!,
        `${base} rotation replacement`
      );
      if (res.error) throw new Error(res.errorMessage ?? "mint failed");
      return "replacement key minted (value shown once, discarded)";
    }))
  )
    return out;

  // 11 — membership growth
  if (
    !(await step(async () => {
      const team2 = await client.createOrg(token, {
        name: `${base}-ops-team`,
        additionalType: "Team",
        parentId: out.org!.id,
      });
      if (team2.error || !team2.orgId) {
        throw new Error(team2.errorMessage ?? "second team create failed");
      }
      const join = await client.joinOrgs(
        token,
        team2.orgId,
        out.workspaceId!,
        "Join ops team → workspace"
      );
      if (join.error) throw new Error(join.errorMessage ?? "join failed");
    }))
  )
    return out;

  // 12 — rotate a fresh one-time token; THIS token crosses the boundary to
  // the external run (the step-8 token is invalidated by the rotation)
  if (
    !(await step(async () => {
      const res = await client.rotatePairingToken(token, out.agentOrgId!);
      if (res.error) throw new Error(res.errorMessage ?? "rotation failed");
      out.pairingToken = res.pairingToken;
      if (!out.pairingToken) throw new Error("no rotated token in response");
      return `one-time token ready for the agent, expires ${
        res.pairingExpiresAt ?? "(unknown)"
      }`;
    }))
  )
    return out;

  out.ok = true;
  return out;
}
