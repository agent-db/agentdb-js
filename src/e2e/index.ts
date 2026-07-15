/**
 * agentdb/e2e — automated test sequences for the internal (provision +
 * operate) and external (handoff, pairing, import) flows. Pure JSON-LD
 * call chains used by CI and by the admin apps' auto-run buttons; no
 * React, no DOM. The admin interfaces themselves live in `@app/*`.
 */

export { runExternalE2E } from "./external";
export type { ExternalRunCtx, ExternalRunOutcome } from "./external";
export { runInternalE2E } from "./internal";
export type { AutoRunOutcome } from "./internal";
export { makeStepper } from "./stepper";
export type { AutoStep } from "./stepper";
