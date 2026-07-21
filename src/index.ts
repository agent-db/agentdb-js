/**
 * agentdb
 *
 * Pure JSON-LD SDK for admin operations.
 * Only accepts and returns schema.org compliant JSON-LD.
 *
 * @example
 * ```typescript
 * import { AdminClient } from 'agentdb';
 *
 * const client = new AdminClient({
 *   baseUrl: 'https://api.example.com',
 *   apiKey: 'your-api-key'
 * });
 *
 * // Create an organization (JSON-LD in, JSON-LD out)
 * const response = await client.send({
 *   '@context': 'https://schema.org',
 *   '@type': 'CreateAction',
 *   object: {
 *     '@type': 'Organization',
 *     name: 'Acme Corp',
 *     additionalType: 'Business',
 *     address: {
 *       '@type': 'PostalAddress',
 *       addressCountry: 'US',
 *       addressRegion: 'CA'
 *     },
 *     additionalProperty: [
 *       { '@type': 'PropertyValue', name: 'business_type', value: 'Corporation' }
 *     ]
 *   }
 * });
 *
 * // Create a team
 * const teamResponse = await client.send({
 *   '@context': 'https://schema.org',
 *   '@type': 'CreateAction',
 *   object: {
 *     '@type': 'Organization',
 *     name: 'Engineering Team',
 *     additionalType: 'Team',
 *     parentOrganization: {
 *       '@type': 'Organization',
 *       '@id': response.result['@id']
 *     }
 *   }
 * });
 *
 * // Search for workspaces
 * const searchResponse = await client.send({
 *   '@context': 'https://schema.org',
 *   '@type': 'SearchAction',
 *   object: {
 *     '@type': 'Organization',
 *     additionalType: 'Workspace',
 *     isAccessibleForFree: true
 *   }
 * });
 * ```
 *
 * @packageDocumentation
 */

// =============================================================================
// Client
// =============================================================================

export { AdminClient, AdminSdkError } from "./client";
export type {
  AdminClientConfig,
  RequestOptions,
  JsonLdObject,
  JsonLdAction,
  JsonLdResponse,
} from "./client";

// =============================================================================
// Entity Types (for reference when constructing JSON-LD)
// =============================================================================

export type {
  // Enums (canonical API values)
  OrganizationType, // 'Self' | 'Person' | 'Business' | 'Agent' | 'Workspace' | 'Public' | 'Team'
  BusinessType, // 'Individual' | 'Corporation' | 'Partnership' | 'SoleProprietorship' | 'Llc' | 'Nonprofit' | 'Cooperative' | 'Other'
  AppType,
  ZoneEnum,
  Permission,
  AppMembershipRole,
  OrganizationMembershipRole,
  // Entity Types (DB schema)
  Organization,
  Team,
  Workspace,
  Agent,
  App,
  User,
  AppApiKey,
  OrganizationApiKey,
} from "./types";

// =============================================================================
// JSON Schema Definitions
// =============================================================================

export {
  actionSchemas,
  createActionSchema,
  updateActionSchema,
  deleteActionSchema,
  findActionSchema,
  searchActionSchema,
  inviteActionSchema,
  acceptActionSchema,
  listenActionSchema,
  subscribeActionSchema,
  scheduleActionSchema,
} from "./schemas/actions";

// =============================================================================
// Utilities
// =============================================================================

export { universalFetch, get, post, put, patch, del } from "./utils/fetch";
export type { FetchOptions, FetchResponse, FetchError } from "./utils/fetch";

// =============================================================================
// Core module (redaction, transcript contract, JSON-LD response helpers)
// =============================================================================

export {
  ENVIRONMENT_ALLOWLIST,
  isAcceptableBaseUrl,
  isLocalhostUrl,
} from "./core/environments";
export type { EnvironmentOption } from "./core/environments";
export { classifyStatus, retryAfterSeconds } from "./core/errors";
export type { HttpErrorKind } from "./core/errors";
export {
  asArray,
  CONTEXT,
  extractItems,
  findPropertyValue,
} from "./core/jsonld";
export type { ActionResult, OrgSummary } from "./core/jsonld";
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
} from "./core/redact";
export type { LogEntry, LogFn, Transport } from "./core/transcript";

// =============================================================================
// Admin module (typed flows over POST /api/action)
// =============================================================================

export { BillingClient } from "./admin/billing-client";
export type { CostCeilingStatus } from "./admin/billing-client";
export { BootstrapClient } from "./admin/bootstrap-client";
export {
  DIRECTORY_MAX_CATALOG_ENTRIES,
  DIRECTORY_MAX_DESCRIPTOR_CHARS,
  DirectoryClient,
} from "./admin/directory-client";
export type {
  DirectoryServiceSummary,
  JoinRequestSummary,
  ServiceProfileInput,
} from "./admin/directory-client";
export { OrgAdminClient } from "./admin/org-admin";
export type {
  AgentDetail,
  ApiKeySummary,
  InvitationSummary,
  InviteTeamTarget,
  MemberSummary,
} from "./admin/org-admin";

// =============================================================================
// Ecosystem module (A2A/MCP-shaped projections: skills, tools, agent cards)
// =============================================================================

export {
  agentCardFromProfile,
  buildChooseAction,
  EcosystemClient,
  skillFromTerm,
  skillsFromPack,
  toolFromOption,
  toolsFromEntity,
} from "./ecosystem";
export type {
  AgentCard,
  AgentSkill,
  JsonSchemaProperty,
  McpToolDescriptor,
  SkillScope,
  ToolTargetRef,
} from "./ecosystem";

// `manifest`, `side-apis`, and `e2e` are subpath-only imports
// (agentdb/manifest, agentdb/side-apis, agentdb/e2e) so app bundles never
// pay for them by accident.

// =============================================================================
// Default Export
// =============================================================================

export { AdminClient as default } from "./client";
