/**
 * Agent-card projection (framing PRD §7, plan Step 3.3).
 *
 * Renders a directory `Service` profile as an A2A-`AgentCard`-shaped
 * document: profile name/description/provider plus `hasOfferCatalog`
 * entries projected to `skills[]` as A2A `AgentSkill` objects (tagged
 * entries carry their `category` DefinedTerm's termCode as the skill id).
 * The card states how to engage — a join request through the approval
 * flow; listing is not access. Contains ONLY what the directory already
 * serves: no endpoint URLs, no keys, no membership state.
 */

import { AgentSkill } from "./skills";

export interface AgentCard {
  /** Profile @id (bare uuid). */
  id: string;
  name: string;
  description?: string;
  serviceType?: string;
  provider?: { id?: string; name?: string };
  /** Offer-catalog entries as A2A AgentSkill objects. */
  skills: AgentSkill[];
  /** How a consumer gains access (A2A cards describe engagement). */
  howToEngage: string;
}

const HOW_TO_ENGAGE =
  "File a JoinAction access request against this profile; the owning " +
  "organization approves or rejects. Listing is not access — capability " +
  "grants happen only through the approval flow.";

function bareId(value: unknown): string {
  return typeof value === "string" ? value.replace(/^urn:(uuid:)?/, "") : "";
}

function localType(value: unknown): string {
  return String(value ?? "").replace(/^schema:/, "");
}

function skillFromCatalogEntry(entry: unknown): AgentSkill | null {
  if (!entry || typeof entry !== "object") return null;
  const item = ((entry as Record<string, unknown>).itemOffered ??
    entry) as Record<string, unknown>;
  if (!item || typeof item !== "object") return null;
  const name = typeof item.name === "string" ? item.name : "";
  if (!name) return null;

  // A tagged entry's category DefinedTerm supplies the stable skill id;
  // untagged entries fall back to the offer name.
  const category = item.category as Record<string, unknown> | undefined;
  const termCode =
    category &&
    typeof category === "object" &&
    localType(category["@type"]) === "DefinedTerm" &&
    typeof category.termCode === "string"
      ? category.termCode
      : "";

  const skill: AgentSkill = { id: termCode || name, name, tags: [] };
  if (typeof item.description === "string") {
    skill.description = item.description;
  }
  return skill;
}

/** Project one directory `Service` profile node to an agent card. */
export function agentCardFromProfile(profile: unknown): AgentCard | null {
  if (!profile || typeof profile !== "object") return null;
  const p = profile as Record<string, unknown>;
  if (localType(p["@type"]) !== "Service") return null;
  const name = typeof p.name === "string" ? p.name : "";
  if (!name) return null;

  const catalog = p.hasOfferCatalog as Record<string, unknown> | undefined;
  const entries = Array.isArray(catalog?.itemListElement)
    ? (catalog?.itemListElement as unknown[])
    : [];

  const card: AgentCard = {
    id: bareId(p["@id"]),
    name,
    skills: entries
      .map(skillFromCatalogEntry)
      .filter((s): s is AgentSkill => s !== null),
    howToEngage: HOW_TO_ENGAGE,
  };
  if (typeof p.description === "string") card.description = p.description;
  if (typeof p.serviceType === "string") card.serviceType = p.serviceType;

  const provider = p.provider as Record<string, unknown> | undefined;
  if (provider && typeof provider === "object") {
    card.provider = {
      id: bareId(provider["@id"]) || undefined,
      name: typeof provider.name === "string" ? provider.name : undefined,
    };
  }
  return card;
}
