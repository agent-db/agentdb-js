/**
 * Skill projection (framing PRD §5, plan Step 3.1).
 *
 * Renders stored vocabulary terms (`DefinedTerm`, storage truth) as
 * A2A-`AgentSkill`-shaped manifests: `termCode → id`, `name → name`,
 * `description → description`, `alternateName` trigger phrases → `tags`.
 * Platform extensions (body pointer, auth/trust floors, capability codes)
 * are parsed from the term's `subjectOf` HowTo (`url` / `keywords` /
 * `about`) — strict schema.org carriers only. Pure read-and-reshape:
 * no network in this module.
 */

/** A2A AgentSkill field names + platform extensions. */
export interface AgentSkill {
  /** Stable skill id (A2A `id`) — the term's `termCode`, e.g. "UC-1". */
  id: string;
  name: string;
  description?: string;
  /** Trigger phrases (A2A `tags`) — the term's `alternateName` entries. */
  tags: string[];
  /** Facet the term belongs to (`inDefinedTermSet`), e.g. "useCases". */
  facet?: string;
  /** Skill body pointer — `subjectOf.url` (scenario doc / skill file). */
  bodyUrl?: string;
  /** Auth/trust floors parsed from `subjectOf.keywords` (`authLevel:A1`). */
  floors?: { authLevel?: string; trustLayer?: string };
  /** Capability termCodes referenced via `subjectOf.about`. */
  capabilities?: string[];
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string" && value.length > 0) return [value];
  return [];
}

function localType(value: unknown): string {
  return String(value ?? "").replace(/^schema:/, "");
}

/**
 * Project one stored `DefinedTerm` node to an AgentSkill manifest.
 * Degrades gracefully: a term without `subjectOf` still yields a valid
 * manifest (no bodyUrl/floors/capabilities) — never throws on shape.
 */
export function skillFromTerm(term: unknown): AgentSkill | null {
  if (!term || typeof term !== "object") return null;
  const t = term as Record<string, unknown>;
  if (localType(t["@type"]) !== "DefinedTerm") return null;
  const id = typeof t.termCode === "string" ? t.termCode : "";
  const name = typeof t.name === "string" ? t.name : "";
  if (!id && !name) return null;

  const skill: AgentSkill = {
    id: id || name,
    name: name || id,
    tags: asStringArray(t.alternateName),
  };
  if (typeof t.description === "string") skill.description = t.description;
  if (typeof t.inDefinedTermSet === "string") skill.facet = t.inDefinedTermSet;

  const so = t.subjectOf as Record<string, unknown> | undefined;
  if (so && typeof so === "object") {
    if (typeof so.url === "string") skill.bodyUrl = so.url;
    const floors: { authLevel?: string; trustLayer?: string } = {};
    for (const kw of asStringArray(so.keywords)) {
      const [key, value] = kw.split(":");
      if (key === "authLevel" && value) floors.authLevel = value;
      if (key === "trustLayer" && value) floors.trustLayer = value;
    }
    if (floors.authLevel || floors.trustLayer) skill.floors = floors;
    const about = Array.isArray(so.about) ? so.about : [so.about];
    const capabilities = about
      .filter((a): a is Record<string, unknown> =>
        Boolean(a && typeof a === "object")
      )
      .map((a) => (typeof a.termCode === "string" ? a.termCode : ""))
      .filter(Boolean);
    if (capabilities.length > 0) skill.capabilities = capabilities;
  }
  return skill;
}

/**
 * Project a pack (`DefinedTermSet` with `hasDefinedTerm`) — or any list of
 * term nodes — to skill manifests. Unparseable entries are skipped.
 */
export function skillsFromPack(pack: unknown): AgentSkill[] {
  if (!pack || typeof pack !== "object") return [];
  const p = pack as Record<string, unknown>;
  const terms = Array.isArray(p.hasDefinedTerm)
    ? p.hasDefinedTerm
    : Array.isArray(pack)
      ? (pack as unknown[])
      : [];
  return terms.map(skillFromTerm).filter((s): s is AgentSkill => s !== null);
}
