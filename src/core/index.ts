/**
 * agentdb/core — transport, redaction, transcript contract, and JSON-LD
 * response helpers. Framework-free; every other module builds on this.
 */

export { AdminClient, AdminSdkError } from "../client";
export type {
  AdminClientConfig,
  JsonLdAction,
  JsonLdObject,
  JsonLdResponse,
  RequestOptions,
} from "../client";
export {
  ENVIRONMENT_ALLOWLIST,
  isAcceptableBaseUrl,
  isLocalhostUrl,
} from "./environments";
export type { EnvironmentOption } from "./environments";
export { classifyStatus, retryAfterSeconds } from "./errors";
export type { HttpErrorKind } from "./errors";
export { asArray, CONTEXT, extractItems, findPropertyValue } from "./jsonld";
export type { ActionResult, OrgSummary } from "./jsonld";
export {
  isOpaqueToken,
  isSecretString,
  JWT_ANYWHERE_RE,
  JWT_EXACT_RE,
  OTP_RE,
  redactDeep,
  SECRET_PROPERTY_NAMES,
  stringLeaves,
  UUID_RE,
} from "./redact";
export type { LogEntry, LogFn, Transport } from "./transcript";
