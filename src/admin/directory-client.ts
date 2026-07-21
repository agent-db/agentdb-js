/**
 * DirectoryClient — Team & Service Discovery surfaces (PRD FR-A5/A6/B1–B3,
 * implementation plan Phase 8) over the unified `POST /api/action` endpoint.
 *
 * The directory is an organization's single Public app (Option A: the app
 * IS the directory), reached through the DATA plane: every payload carries
 * `location: "Public"` and the request must present a directory credential —
 * an organization API key scoped to the directory app — in the `apikey`
 * header alongside the caller's Bearer JWT. `createDirectoryApiKey` mints
 * that credential over the admin plane (default_app scope resolves to the
 * org's directory app); the key value is one-time — the caller holds it in
 * memory, this class never stores one.
 *
 * Server-enforced bounds mirrored here for UI hints (guards refuse writes
 * past them): 25 catalog entries, 280 code points per descriptor field.
 */

import { ActionResult, CONTEXT, findPropertyValue } from "../core/jsonld";
import { BootstrapClient } from "./bootstrap-client";

/** Server bound: max hasOfferCatalog entries per Service profile. */
export const DIRECTORY_MAX_CATALOG_ENTRIES = 25;
/** Server bound: max code points per descriptor / request description. */
export const DIRECTORY_MAX_DESCRIPTOR_CHARS = 280;

export interface DirectoryServiceSummary {
  id: string;
  name: string;
  description?: string;
  serviceType?: string;
  catalogEntries: Array<{ name: string; description?: string }>;
}

export interface JoinRequestSummary {
  id: string;
  requesterOrgId?: string;
  targetProfileId?: string;
  description?: string;
  actionStatus: string;
}

export interface ServiceProfileInput {
  name: string;
  description?: string;
  serviceType?: string;
  catalogEntries?: Array<{ name: string; description?: string }>;
}

const bareId = (value: unknown): string =>
  typeof value === "string" ? value.replace(/^urn:(uuid:)?/, "") : "";

/** Flatten any data-plane read response into a list of entity nodes. */
function entitiesFrom(data: any): any[] {
  if (!data || typeof data !== "object") return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data["@graph"])) return data["@graph"];
  if (Array.isArray(data.itemListElement)) {
    return data.itemListElement.map((li: any) => li?.item ?? li);
  }
  if (data.result && typeof data.result === "object") {
    if (Array.isArray(data.result)) return data.result;
    return entitiesFrom(data.result);
  }
  if (data["@type"]) return [data];
  return [];
}

function serviceProfileNode(profile: ServiceProfileInput): any {
  return {
    "@type": "Service",
    name: profile.name,
    ...(profile.description ? { description: profile.description } : {}),
    ...(profile.serviceType ? { serviceType: profile.serviceType } : {}),
    ...(profile.catalogEntries && profile.catalogEntries.length > 0
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            itemListElement: profile.catalogEntries.map((entry) => ({
              "@type": "Offer",
              itemOffered: {
                "@type": "Service",
                name: entry.name,
                ...(entry.description
                  ? { description: entry.description }
                  : {}),
              },
            })),
          },
        }
      : {}),
  };
}

export class DirectoryClient {
  constructor(private readonly client: BootstrapClient) {}

  private dataAction(
    body: unknown,
    label: string,
    token: string,
    directoryApiKey: string
  ): Promise<ActionResult> {
    return this.client.action(body, label, token, {
      apikey: directoryApiKey,
    });
  }

  // ── Credential (admin plane) ──────────────────────────────────────────

  /**
   * Mint the directory credential: an organization API key with the
   * default_app scope (which IS the directory app under Option A). The key
   * value is returned once — never persisted here.
   */
  async createDirectoryApiKey(
    token: string,
    orgId: string,
    name: string
  ): Promise<ActionResult & { keyValue?: string; keyId?: string }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "CreateAction",
        object: {
          "@type": "DigitalDocument",
          additionalType: "ApiKey",
          name,
          publisher: { "@id": orgId },
          hasDigitalDocumentPermission: [
            {
              "@type": "DigitalDocumentPermission",
              permissionType: "https://schema.org/ReadPermission",
            },
            {
              "@type": "DigitalDocumentPermission",
              permissionType: "https://schema.org/WritePermission",
            },
          ],
        },
      },
      `Create directory API key "${name}"`,
      token
    );
    const keyValue =
      findPropertyValue(res.data, "key") ??
      findPropertyValue(res.data, "api_key");
    return { ...res, keyValue, keyId: res.data?.result?.["@id"] };
  }

  // ── Directory browse / search (FR-A6, B2) ─────────────────────────────

  /** Semantic search over directory Service profiles by intent phrase. */
  async searchServices(
    token: string,
    directoryApiKey: string,
    intentPhrase: string
  ): Promise<ActionResult & { services?: DirectoryServiceSummary[] }> {
    const res = await this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        location: "Public",
        object: {
          "@type": "PropertyValue",
          identifier: { "@type": "PropertyValue", value: "Service" },
          valueReference: [
            {
              "@type": "PropertyValue",
              name: "description",
              value: intentPhrase,
              measurementMethod: [
                { "@type": "DefinedTerm", name: "similarTo" },
              ],
            },
          ],
        },
      },
      `Search directory services: "${intentPhrase}"`,
      token,
      directoryApiKey
    );
    const services = entitiesFrom(res.data)
      .filter((node) => node?.["@id"])
      .map((node) => ({
        id: bareId(node["@id"]),
        name: String(node.name ?? ""),
        description: node.description ? String(node.description) : undefined,
        serviceType: node.serviceType ? String(node.serviceType) : undefined,
        catalogEntries: (node.hasOfferCatalog?.itemListElement ?? [])
          .map((entry: any) => entry?.itemOffered ?? entry)
          .filter((item: any) => item?.name)
          .map((item: any) => ({
            name: String(item.name),
            description: item.description
              ? String(item.description)
              : undefined,
          })),
      }));
    return { ...res, services };
  }

  // ── Service profile editor (FR-B1) ────────────────────────────────────

  /** Publish a new Service profile into the directory (bounds-guarded). */
  publishServiceProfile(
    token: string,
    directoryApiKey: string,
    profile: ServiceProfileInput
  ): Promise<ActionResult> {
    return this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "CreateAction",
        location: "Public",
        object: serviceProfileNode(profile),
      },
      `Publish service profile "${profile.name}"`,
      token,
      directoryApiKey
    );
  }

  /** Update an existing Service profile in place. */
  updateServiceProfile(
    token: string,
    directoryApiKey: string,
    profileId: string,
    profile: ServiceProfileInput
  ): Promise<ActionResult> {
    return this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "UpdateAction",
        location: "Public",
        object: { ...serviceProfileNode(profile), "@id": profileId },
      },
      `Update service profile "${profile.name}"`,
      token,
      directoryApiKey
    );
  }

  // ── Join requests (FR-A7/B3) ──────────────────────────────────────────

  /**
   * File a pending join request: a JoinAction entity
   * (`additionalType: "AccessRequest"`, `actionStatus:
   * "PotentialActionStatus"`) whose agent is the requesting org and whose
   * target is a directory profile. Server-capped per requester.
   */
  requestJoin(
    token: string,
    directoryApiKey: string,
    requesterOrgId: string,
    targetProfileId: string,
    description: string
  ): Promise<ActionResult> {
    return this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "CreateAction",
        location: "Public",
        object: {
          "@type": "JoinAction",
          additionalType: "AccessRequest",
          actionStatus: "PotentialActionStatus",
          agent: { "@id": requesterOrgId },
          target: { "@id": targetProfileId },
          description,
        },
      },
      "File directory join request",
      token,
      directoryApiKey
    );
  }

  /** Open (pending) join requests in the directory — the owner queue. */
  async listOpenJoinRequests(
    token: string,
    directoryApiKey: string
  ): Promise<ActionResult & { requests?: JoinRequestSummary[] }> {
    const res = await this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "SearchAction",
        location: "Public",
        object: {
          "@type": "PropertyValue",
          identifier: { "@type": "PropertyValue", value: "JoinAction" },
          valueReference: [
            {
              "@type": "PropertyValue",
              name: "actionStatus",
              value: "PotentialActionStatus",
              measurementMethod: [{ "@type": "DefinedTerm", name: "like" }],
            },
          ],
        },
      },
      "List open join requests",
      token,
      directoryApiKey
    );
    const requests = entitiesFrom(res.data)
      .filter((node) => node?.["@id"])
      .map((node) => ({
        id: bareId(node["@id"]),
        requesterOrgId: bareId(
          typeof node.agent === "string" ? node.agent : node.agent?.["@id"]
        ),
        targetProfileId: bareId(
          typeof node.target === "string" ? node.target : node.target?.["@id"]
        ),
        description: node.description ? String(node.description) : undefined,
        actionStatus: String(node.actionStatus ?? ""),
      }));
    return { ...res, requests };
  }

  /**
   * Approve: perform the REAL membership grant (admin org.join — idempotent
   * upsert) and then flip the request to CompletedActionStatus. The grant
   * and the flip are separate writes by design (PRD §10 crash seam:
   * re-approving after a grant-then-crash is safe).
   */
  async approveJoinRequest(
    token: string,
    directoryApiKey: string,
    request: { id: string; requesterOrgId: string },
    grantTargetOrgId: string,
    role: "OWNER" | "ADMIN" | "MEMBER" = "MEMBER"
  ): Promise<ActionResult> {
    const grant = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "JoinAction",
        agent: { "@type": "Organization", "@id": request.requesterOrgId },
        object: { "@type": "Organization", "@id": grantTargetOrgId },
        instrument: { "@type": "Role", roleName: role },
      },
      `Grant ${request.requesterOrgId} membership of ${grantTargetOrgId}`,
      token
    );
    if (grant.error) return grant;
    return this.flipJoinRequest(
      token,
      directoryApiKey,
      request.id,
      "CompletedActionStatus"
    );
  }

  /** Reject: flip to FailedActionStatus with a bounded reason. */
  rejectJoinRequest(
    token: string,
    directoryApiKey: string,
    requestId: string,
    reason: string
  ): Promise<ActionResult> {
    return this.flipJoinRequest(
      token,
      directoryApiKey,
      requestId,
      "FailedActionStatus",
      reason
    );
  }

  private flipJoinRequest(
    token: string,
    directoryApiKey: string,
    requestId: string,
    actionStatus: "CompletedActionStatus" | "FailedActionStatus",
    reason?: string
  ): Promise<ActionResult> {
    return this.dataAction(
      {
        "@context": CONTEXT,
        "@type": "UpdateAction",
        location: "Public",
        object: {
          "@type": "JoinAction",
          "@id": requestId,
          actionStatus,
          ...(reason ? { description: reason } : {}),
        },
      },
      `Decide join request (${actionStatus})`,
      token,
      directoryApiKey
    );
  }
}
