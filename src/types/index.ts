/**
 * Admin SDK Types
 *
 * Type definitions for constructing valid schema.org JSON-LD payloads.
 * These types match the canonical API contract.
 */

// Export all admin types (entities, enums)
export type {
  // Enums (canonical API values)
  OrganizationType,
  BusinessType,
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
} from "./admin";
