/**
 * Ecosystem facade (framing PRD §8, plan Steps 3.1–3.4).
 *
 * Namespaced, spec-borrowed symbols over the unified action surface:
 *
 *   - `client.skills.list(scope)`        — A2A vocabulary (`AgentSkill`)
 *   - `client.tools.list(entityOrRef)`   — MCP vocabulary (`tools/list`)
 *   - `client.directory.getAgentCard()`  — a2a-js client method name
 *
 * Everything here is projection: reads go through the existing JSON-LD
 * actions (ResolveVocabulary / FindAction), and the pure reshape lives in
 * skills.ts / tools.ts / agent-card.ts so it is testable without a
 * network. Execution (ChooseAction) still flows through the action
 * surface — `buildChooseAction` only assembles the envelope.
 */

import { ActionResult, CONTEXT } from "../core/jsonld";
import { BootstrapClient } from "../admin/bootstrap-client";
import { AgentCard, agentCardFromProfile } from "./agent-card";
import { AgentSkill, skillsFromPack } from "./skills";
import { buildChooseAction, McpToolDescriptor, toolsFromEntity } from "./tools";

export type { AgentCard } from "./agent-card";
export { agentCardFromProfile } from "./agent-card";
export type { AgentSkill } from "./skills";
export { skillFromTerm, skillsFromPack } from "./skills";
export type { JsonSchemaProperty, McpToolDescriptor } from "./tools";
export { buildChooseAction, toolFromOption, toolsFromEntity } from "./tools";

/** A resolution scope: whose vocabulary, over which credential. */
export interface SkillScope {
  token: string;
  apikey: string;
  /** Storage domain of the catalog (default "Public"). */
  domain?: string;
  /** Audience arm (default "default"). */
  audience?: string;
  /** Optional pack-name filter. */
  packName?: string;
}

export interface ToolTargetRef {
  token: string;
  apikey: string;
  domain?: string;
  /** Entity @id to read options from. */
  entityId: string;
}

class SkillsApi {
  constructor(private readonly client: BootstrapClient) {}

  /**
   * Resolve the scope's active vocabulary and project every term to an
   * A2A AgentSkill manifest. Two-step read: `ResolveVocabulary` pins the
   * pack versions for the scope (`isBasedOn`), then each pinned pack is
   * fetched whole so manifests carry `subjectOf` extensions (body
   * pointer, floors, capabilities) that the flattened overlay omits.
   */
  async list(
    scope: SkillScope
  ): Promise<ActionResult & { skills?: AgentSkill[] }> {
    const domain = scope.domain ?? "Public";
    const resolved = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "AssessAction",
        additionalType: "ResolveVocabulary",
        location: domain,
        object: {
          "@type": "Question",
          ...(scope.packName ? { name: scope.packName } : {}),
          audience: {
            "@type": "Audience",
            audienceType: scope.audience ?? "default",
          },
        },
      },
      "Resolve vocabulary for skill listing",
      scope.token,
      { apikey: scope.apikey }
    );
    if (resolved.error) return resolved;

    const pinned = (resolved.data?.result?.isBasedOn ?? []) as Array<
      Record<string, unknown>
    >;
    const skills: AgentSkill[] = [];
    for (const pack of pinned) {
      const identifier = String(pack?.identifier ?? "");
      if (!identifier) continue;
      const full = await this.client.action(
        {
          "@context": CONTEXT,
          "@type": "FindAction",
          location: domain,
          object: { "@type": "DefinedTermSet", identifier },
        },
        `Load pack ${identifier}`,
        scope.token,
        { apikey: scope.apikey }
      );
      if (full.error) continue;
      const node = full.data?.result ?? full.data;
      skills.push(...skillsFromPack(node));
    }
    return { ...resolved, skills };
  }
}

class ToolsApi {
  constructor(private readonly client: BootstrapClient) {}

  /**
   * Read an entity and project its advertised `potentialAction` options
   * to MCP-shaped tool descriptors (`tools/list` convention).
   */
  async list(
    ref: ToolTargetRef
  ): Promise<ActionResult & { tools?: McpToolDescriptor[] }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "FindAction",
        location: ref.domain ?? "Private",
        object: { "@id": ref.entityId },
      },
      `List tools on ${ref.entityId}`,
      ref.token,
      { apikey: ref.apikey }
    );
    if (res.error) return res;
    const entity = res.data?.result ?? res.data;
    return { ...res, tools: toolsFromEntity(entity) };
  }

  /** Assemble the ChooseAction envelope for a descriptor + filled values. */
  buildChooseAction(
    descriptor: McpToolDescriptor,
    values: Record<string, unknown>,
    opts: { objectType?: string } = {}
  ): Record<string, unknown> {
    return buildChooseAction(descriptor, values, {
      ...opts,
      context: CONTEXT,
    });
  }
}

class DirectoryApi {
  constructor(private readonly client: BootstrapClient) {}

  /**
   * Fetch one directory Service profile and project it as an A2A-shaped
   * agent card (a2a-js client method name). Uses FindAction by @id — the
   * directory's search hits hydrate shallower than a direct read, so the
   * card is always built from the full profile document.
   */
  async getAgentCard(
    token: string,
    directoryApiKey: string,
    profileId: string
  ): Promise<ActionResult & { card?: AgentCard }> {
    const res = await this.client.action(
      {
        "@context": CONTEXT,
        "@type": "FindAction",
        location: "Public",
        object: { "@id": profileId },
      },
      `Get agent card for ${profileId}`,
      token,
      { apikey: directoryApiKey }
    );
    if (res.error) return res;
    const profile = res.data?.result ?? res.data;
    const card = agentCardFromProfile(profile) ?? undefined;
    return { ...res, card };
  }
}

/** Namespaced ecosystem facade over a BootstrapClient. */
export class EcosystemClient {
  readonly skills: SkillsApi;
  readonly tools: ToolsApi;
  readonly directory: DirectoryApi;

  constructor(client: BootstrapClient) {
    this.skills = new SkillsApi(client);
    this.tools = new ToolsApi(client);
    this.directory = new DirectoryApi(client);
  }
}
