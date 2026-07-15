/**
 * AdminClient - JSON-LD Action Client
 *
 * A pure JSON-LD client that sends schema.org compliant actions
 * and returns JSON-LD responses. No convenience methods - only JSON-LD in/out.
 */

import { post } from "./utils/fetch";

// =============================================================================
// JSON-LD Types
// =============================================================================

/**
 * Base JSON-LD object with context
 */
export interface JsonLdObject {
  "@context"?: string | Record<string, unknown>;
  "@type": string;
  "@id"?: string;
  [key: string]: unknown;
}

/**
 * JSON-LD Action (CreateAction, UpdateAction, DeleteAction, etc.)
 */
export interface JsonLdAction extends JsonLdObject {
  "@context": "https://schema.org" | string;
  "@type": string;
  object?: JsonLdObject | JsonLdObject[];
  agent?: JsonLdObject;
  recipient?: JsonLdObject;
  result?: JsonLdObject;
  actionStatus?: string;
}

/**
 * JSON-LD Response from the API
 */
export interface JsonLdResponse extends JsonLdObject {
  "@context": "https://schema.org" | string;
  "@type": string;
  actionStatus?:
    | "CompletedActionStatus"
    | "FailedActionStatus"
    | "ActiveActionStatus"
    | string;
  result?: JsonLdObject | JsonLdObject[];
  error?: {
    "@type": "Error";
    name?: string;
    description?: string;
  };
}

// =============================================================================
// Configuration Types
// =============================================================================

/**
 * Configuration options for the AdminClient
 */
export interface AdminClientConfig {
  /** Base URL of the admin API */
  baseUrl: string;
  /** API key for authentication */
  apiKey?: string;
  /** JWT token for authentication */
  token?: string;
  /** Application ID */
  appId?: string;
  /** Organization ID (optional, can be set per-request) */
  organizationId?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Custom headers to include with every request */
  headers?: Record<string, string>;
  /** Optional domain for non-admin data-plane actions */
  domain?: string;
}

/**
 * Request options that can override client defaults
 */
export interface RequestOptions {
  /** Override the organization ID for this request */
  organizationId?: string;
  /** Override the timeout for this request */
  timeout?: number;
  /** Additional headers for this request */
  headers?: Record<string, string>;
  /** Explicit endpoint override (absolute URL or path) */
  endpoint?: string;
  /** Optional domain override for non-admin data-plane actions */
  domain?: string;
}

// =============================================================================
// AdminClient Class
// =============================================================================

/**
 * JSON-LD Action Client for Admin API
 *
 * Sends schema.org compliant JSON-LD actions and returns JSON-LD responses.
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
 * // Send a CreateAction for Organization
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
 *     }
 *   }
 * });
 *
 * console.log(response); // JSON-LD response
 * ```
 */
export class AdminClient {
  private config: AdminClientConfig;

  constructor(config: AdminClientConfig) {
    if (!config.baseUrl) {
      throw new Error("baseUrl is required");
    }
    if (!config.apiKey && !config.token) {
      throw new Error("Either apiKey or token is required for authentication");
    }

    this.config = {
      timeout: 30000,
      ...config,
      baseUrl: config.baseUrl.replace(/\/$/, ""), // Remove trailing slash
    };
  }

  // ===========================================================================
  // Core Methods
  // ===========================================================================

  /**
   * Send a JSON-LD action to the API
   *
   * @param action - The JSON-LD action to send (must be schema.org compliant)
   * @param options - Optional request overrides
   * @returns JSON-LD response from the API
   *
   * @example
   * ```typescript
   * // CreateAction
   * const response = await client.send({
   *   '@context': 'https://schema.org',
   *   '@type': 'CreateAction',
   *   object: {
   *     '@type': 'Organization',
   *     name: 'My Org',
   *     additionalType: 'Team'
   *   }
   * });
   *
   * // UpdateAction
   * const response = await client.send({
   *   '@context': 'https://schema.org',
   *   '@type': 'UpdateAction',
   *   object: {
   *     '@type': 'Organization',
   *     '@id': 'org-123',
   *     name: 'Updated Name'
   *   }
   * });
   *
   * // DeleteAction
   * const response = await client.send({
   *   '@context': 'https://schema.org',
   *   '@type': 'DeleteAction',
   *   object: {
   *     '@type': 'Organization',
   *     '@id': 'org-123'
   *   }
   * });
   *
   * // SearchAction
   * const response = await client.send({
   *   '@context': 'https://schema.org',
   *   '@type': 'SearchAction',
   *   object: {
   *     '@type': 'Organization',
   *     additionalType: 'Team'
   *   }
   * });
   * ```
   */
  async send(
    action: JsonLdAction,
    options?: RequestOptions
  ): Promise<JsonLdResponse> {
    const url = this.resolveUrl(action, options);
    const headers = this.buildHeaders(url, options);
    const timeout = options?.timeout ?? this.config.timeout;

    const response = await post<JsonLdResponse>(url, action, headers, timeout);

    if (!response.ok) {
      throw new AdminSdkError(
        response.data?.error?.description || "Request failed",
        response.data?.error?.name,
        response.status
      );
    }

    // Return the JSON-LD response directly
    return response.data;
  }

  /**
   * Resolve endpoint URL for an action
   */
  private resolveUrl(action: JsonLdAction, options?: RequestOptions): string {
    if (options?.endpoint) {
      return this.isAbsoluteUrl(options.endpoint)
        ? options.endpoint
        : this.joinUrl(options.endpoint);
    }

    const actionType = action["@type"];

    if (actionType === "ListenAction") {
      return this.joinUrl("/api/listen");
    }

    if (actionType === "SubscribeAction") {
      return this.joinUrl("/api/subscribe");
    }

    if (actionType === "ScheduleAction") {
      return this.joinUrl("/api/schedule");
    }

    return this.joinUrl("/api/action");
  }

  private joinUrl(path: string): string {
    const base = this.config.baseUrl.replace(/\/+$/, "");
    const suffix = path.startsWith("/") ? path : `/${path}`;
    return `${base}${suffix}`;
  }

  private isAbsoluteUrl(value: string): boolean {
    return /^https?:\/\//i.test(value);
  }

  /**
   * Build request headers
   */
  private buildHeaders(
    url: string,
    options?: RequestOptions
  ): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/ld+json",
      Accept: "application/ld+json",
      ...this.config.headers,
    };

    // Add authentication
    if (this.config.apiKey) {
      headers["apikey"] = this.config.apiKey;
    }
    if (this.config.token) {
      headers["Authorization"] = `Bearer ${this.config.token}`;
    }

    // Add app ID
    if (this.config.appId) {
      headers["appid"] = this.config.appId;
    }

    // Add organization ID
    const orgId = options?.organizationId ?? this.config.organizationId;
    if (orgId) {
      headers["organization_id"] = orgId;
    }

    const domain = options?.domain ?? this.config.domain;
    const path = new URL(url, this.config.baseUrl).pathname;
    if (domain && path !== "/api/action") {
      headers["X-Domain"] = domain;
    }

    // Merge additional headers
    if (options?.headers) {
      Object.assign(headers, options.headers);
    }

    return headers;
  }

  /**
   * Get the current configuration (read-only)
   */
  getConfig(): Readonly<AdminClientConfig> {
    return { ...this.config };
  }

  /**
   * Update the client configuration
   */
  updateConfig(updates: Partial<AdminClientConfig>): void {
    Object.assign(this.config, updates);
    if (updates.baseUrl) {
      this.config.baseUrl = updates.baseUrl.replace(/\/$/, "");
    }
  }

  /**
   * Set the default organization ID for all requests
   */
  setOrganizationId(organizationId: string): void {
    this.config.organizationId = organizationId;
  }

  /**
   * Set the API key for authentication
   */
  setApiKey(apiKey: string): void {
    this.config.apiKey = apiKey;
  }

  /**
   * Set the JWT token for authentication
   */
  setToken(token: string): void {
    this.config.token = token;
  }
}

// =============================================================================
// Error Class
// =============================================================================

/**
 * Error class for Admin SDK errors
 */
export class AdminSdkError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "AdminSdkError";
    this.code = code;
    this.status = status;
  }
}

// =============================================================================
// Export
// =============================================================================

export default AdminClient;
