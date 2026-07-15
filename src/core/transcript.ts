/**
 * Transcript contract: every operation a consumer performs is logged with
 * its transport label (capability labeling, ops PRD FR-12) and passes
 * through redaction before the entry exists.
 */

/** How the operation travels (side APIs are the explicit, labeled list). */
export type Transport = "jsonld-action" | "side-api";

export interface LogEntry {
  ts: string;
  label: string;
  actionType: string;
  targetType: string;
  transport: Transport;
  status: number;
  request: unknown;
  response: unknown;
}

export type LogFn = (entry: LogEntry) => void;
