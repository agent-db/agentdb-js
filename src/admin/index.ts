/**
 * agentdb/admin — typed admin flows over the unified `POST /api/action`
 * endpoint: OTP LoginAction, organizations by `additionalType`,
 * memberships, workspace API keys, and agent-lifecycle instruments.
 */

export { BillingClient } from "./billing-client";
export type { CostCeilingStatus } from "./billing-client";
export { BootstrapClient } from "./bootstrap-client";
export {
  DIRECTORY_MAX_CATALOG_ENTRIES,
  DIRECTORY_MAX_DESCRIPTOR_CHARS,
  DirectoryClient,
} from "./directory-client";
export type {
  DirectoryServiceSummary,
  JoinRequestSummary,
  ServiceProfileInput,
} from "./directory-client";
export { OrgAdminClient } from "./org-admin";
export type {
  AgentDetail,
  ApiKeySummary,
  InvitationSummary,
  InviteTeamTarget,
  MemberSummary,
} from "./org-admin";
