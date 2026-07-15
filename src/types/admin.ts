/**
 * Admin Schema Types
 *
 * Types derived from the canonical API contract.
 * Field names match the external JSON-LD/admin SDK surface.
 *
 * @see @app/db/migrations/current/2010-organizations.sql
 */

// =============================================================================
// Enums (Canonical API Values)
// =============================================================================

/**
 * Organization type enum - canonical API values
 */
export type OrganizationType =
  | "Self"
  | "Person"
  | "Organization"
  | "Business"
  | "Agent"
  | "Workspace"
  | "Public"
  | "Team"
  | "Group"
  | "Service";

/**
 * Business type enum - canonical API values
 */
export type BusinessType =
  | "Individual"
  | "Corporation"
  | "Partnership"
  | "SoleProprietorship"
  | "Llc"
  | "Nonprofit"
  | "Cooperative"
  | "Other";

/**
 * App type enum
 * @see adminschema.graphql AppType
 */
export type AppType =
  | "DataSet"
  | "Organization"
  | "SoftwareApplication"
  | "WebElement"
  | "WebSite";

/**
 * Zone enum
 * @see adminschema.graphql ZoneEnum
 */
export type ZoneEnum = "Default" | "Internal" | "Private" | "Public" | "Shared";

/**
 * Permission enum
 * @see adminschema.graphql Permission
 */
export type Permission = "Read" | "ReadWrite" | "Write";

/**
 * App membership role enum
 * @see adminschema.graphql AppMembershipRole
 */
export type AppMembershipRole =
  | "Admin"
  | "Member"
  | "Owner"
  | "Registered"
  | "Visitor";

/**
 * Organization membership role enum
 * @see adminschema.graphql OrganizationMembershipRole
 */
export type OrganizationMembershipRole = "Admin" | "Member" | "Owner";

// =============================================================================
// Entity Types (DB Field Names - snake_case)
// =============================================================================

/**
 * Organization entity - matches app_public.organizations table
 * @see @app/db/migrations/current/2010-organizations.sql
 */
export interface Organization {
  id: string;
  slug: string;
  name: string;
  organization_type: OrganizationType;
  business_type?: BusinessType;
  is_individual?: boolean;
  state?: string;
  country?: string;
  trademark?: boolean;
  is_open_membership: boolean;
  created_at: string;
  updated_at: string;
  expires_at?: string;
  is_active: boolean;
  is_deleted: boolean;
}

/**
 * Team - Organization with organization_type: 'Team'
 */
export type Team = Organization & { organization_type: "Team" };

/**
 * Workspace - Organization with organization_type: 'Workspace'
 */
export type Workspace = Organization & { organization_type: "Workspace" };

/**
 * Agent - Organization with organization_type: 'Agent'
 */
export type Agent = Organization & { organization_type: "Agent" };

/**
 * App entity
 * @see adminschema.graphql type App
 */
export interface App {
  id: string;
  name: string;
  slug: string;
  appType: AppType;
  appZone: ZoneEnum;
  active: boolean;
  isDefault: boolean;
  loaded: boolean;
  masterRecord?: string;
  organizationId: string;
  createdAt: string;
}

/**
 * User entity
 * @see adminschema.graphql type User
 */
export interface User {
  id: string;
  username: string;
  name?: string;
  avatarUrl?: string;
  isAdmin: boolean;
  isVerified: boolean;
  hasPassword?: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * App API Key entity
 * @see adminschema.graphql type AppApiKey
 */
export interface AppApiKey {
  id: string;
  appId: string;
  name: string;
  key: string;
  createdAt: string;
}

/**
 * Organization API Key entity
 * @see adminschema.graphql type OrganizationApiKey
 */
export interface OrganizationApiKey {
  id: string;
  organizationId: string;
  creatorOrganizationId?: string;
  apiKey: string;
  name?: string;
  permission: Permission;
  createdAt: string;
}

// =============================================================================
// Input Types (DB Field Names)
// =============================================================================

/**
 * Create Organization input - matches DB columns
 * @see app_public.organizations
 */
export interface CreateOrganizationInput {
  /** Organization name (required) */
  name: string;
  /** Organization type (required) */
  organization_type: OrganizationType;
  /** Slug (auto-generated if not provided) */
  slug?: string;
  /** Business type */
  business_type?: BusinessType;
  /** Is individual */
  is_individual?: boolean;
  /** Country code */
  country?: string;
  /** State/region */
  state?: string;
  /** Has trademark */
  trademark?: boolean;
  /** Open membership (only valid for Workspace) */
  is_open_membership?: boolean;
}

/**
 * Update Organization patch
 * @see adminschema.graphql OrganizationPatch (only name and slug are updatable)
 */
export interface UpdateOrganizationInput {
  /** Updated name */
  name?: string;
  /** Updated slug */
  slug?: string;
}

/**
 * Create App input
 * @see adminschema.graphql CreateAppInput
 */
export interface CreateAppInput {
  /** App name (required) */
  name: string;
  /** Organization ID (required) */
  organizationId: string;
  /** App type (required) */
  appType: AppType;
  /** App zone */
  appZone?: ZoneEnum;
}

/**
 * Update App patch
 * @see adminschema.graphql AppPatch
 */
export interface UpdateAppInput {
  /** Updated name */
  name?: string;
  /** Updated slug */
  slug?: string;
}

/**
 * Create Agent input
 * @see adminschema.graphql CreateAgentInput
 */
export interface CreateAgentInput {
  /** Agent name (required) */
  name: string;
  /** Parent organization ID */
  organizationId?: string;
}

/**
 * Create Organization Agent input
 * @see adminschema.graphql CreateOrganizationAgentInput
 */
export interface CreateOrganizationAgentInput {
  /** Agent name (required) */
  name: string;
  /** Organization ID */
  organizationId?: string;
}

/**
 * Create App API Key input
 * @see adminschema.graphql CreateAppApiKeyInput
 */
export interface CreateAppApiKeyInput {
  /** Key name (required) */
  name: string;
  /** App ID */
  appId?: string;
  /** Organization ID */
  organizationId?: string;
  /** Permission level */
  permission?: Permission;
  /** Whether secret is required */
  secretRequired?: boolean;
}

/**
 * Delete App API Keys input
 * @see adminschema.graphql DeleteAppApiKeysInput
 */
export interface DeleteAppApiKeysInput {
  /** API key to delete */
  apiKey: string;
}

/**
 * Create User (Register) input
 * @see adminschema.graphql RegisterInput
 */
export interface CreateUserInput {
  /** Username (required) */
  username: string;
  /** Email (required) */
  email: string;
  /** Password (required) */
  password: string;
  /** Full name */
  name?: string;
  /** Avatar URL */
  avatarUrl?: string;
}

/**
 * Update User patch
 * @see adminschema.graphql UserPatch
 */
export interface UpdateUserInput {
  /** Updated name */
  name?: string;
  /** Updated username */
  username?: string;
  /** Updated avatar URL */
  avatarUrl?: string;
}

/**
 * Create User Email input
 * @see adminschema.graphql CreateUserEmailInput
 */
export interface CreateUserEmailInput {
  /** Email address (required) */
  email: string;
}

/**
 * Create App Invitation input
 * @see adminschema.graphql CreateAppInvitationInput
 */
export interface CreateAppInvitationInput {
  /** App ID (required) */
  appId: string;
  /** Organization ID (required) */
  organizationId: string;
  /** Role */
  role?: AppMembershipRole;
}

/**
 * Create Organization Invitation input
 * @see adminschema.graphql CreateOrganizationInvitationInput
 */
export interface CreateOrganizationInvitationInput {
  /** Organization ID (required) */
  organizationId: string;
  /** Invited organization ID (required) */
  invitedOrganizationId: string;
  /** Role */
  role?: OrganizationMembershipRole;
}

/**
 * Accept Invitation input
 * @see adminschema.graphql AcceptInvitationToAppInput, AcceptInvitationToOrganizationInput
 */
export interface AcceptInvitationInput {
  /** Invitation ID (required) */
  invitationId: string;
  /** Invitation code */
  code?: string;
}

/**
 * Transfer Organization Ownership input
 * @see adminschema.graphql TransferOrganizationOwnershipInput
 */
export interface TransferOwnershipInput {
  /** Organization ID (required) */
  organizationId: string;
  /** New owner user ID (required) */
  userId: string;
}

// =============================================================================
// Response Types
// =============================================================================

/**
 * Standard mutation response
 */
export interface MutationResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
}

/**
 * Create App Invitation response
 * @see adminschema.graphql CreateAppInvitationRecord
 */
export interface CreateAppInvitationResult {
  invitationId: string;
  code?: string;
}

/**
 * Organization API Key response (with secret shown once)
 */
export interface CreateApiKeyResult {
  apiKey: string;
  name: string;
  permission: Permission;
}
