#!/usr/bin/env node
/**
 * Headless dual E2E: the internal (provision + operate) sequence followed
 * by the external (handoff, pairing, import) sequence, chained on the same
 * live session/ids — the canonical 18-step runner promoted from the
 * tenant-admin example. Exits 0 only when every step passes.
 *
 * Requires the local stack (`node scripts/start.js all` at the repo root)
 * with OTP_DEV_ECHO=true. Override the target with AGENTDB_BASE_URL.
 */

const { BootstrapClient } = require("../dist/cjs/admin/bootstrap-client");
const { runInternalE2E } = require("../dist/cjs/e2e/internal");
const { runExternalE2E } = require("../dist/cjs/e2e/external");

const baseUrl = process.env.AGENTDB_BASE_URL ?? "http://localhost:3003";
const client = new BootstrapClient(baseUrl, () => {});

const seen = new Set();
const printer = (steps) => {
  for (const s of steps) {
    const key = `${s.name}:${s.status}`;
    if ((s.status === "passed" || s.status === "failed") && !seen.has(key)) {
      seen.add(key);
      const mark = s.status === "passed" ? "✓" : "✗";
      console.log(`${mark} ${s.name}${s.detail ? ` — ${s.detail}` : ""}`);
    }
  }
};

async function main() {
  console.log("── Internal — provision + operate ──");
  const internal = await runInternalE2E(client, printer);
  if (!internal.ok) {
    console.log("\nINTERNAL RUN FAILED");
    process.exit(1);
  }

  // Dual-run coupling: the external run adopts the internal outcome
  // directly — same session, same ids, plus the freshly rotated one-time
  // pairing token.
  console.log(
    "\n── External — handoff, pairing, import (adopted from internal) ──"
  );
  const external = await runExternalE2E(
    client,
    {
      session: internal.session,
      org: internal.org,
      workspaceId: internal.workspaceId,
      agentOrgId: internal.agentOrgId,
      apiKeyIssued: internal.apiKeyIssued,
      pairingToken: internal.pairingToken,
    },
    printer
  );

  console.log(
    external.ok ? "\nALL STEPS PASSED (DUAL)" : "\nEXTERNAL RUN FAILED"
  );
  process.exit(external.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
