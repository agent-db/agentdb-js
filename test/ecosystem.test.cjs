/**
 * Ecosystem projections (framing plan Phase 3): skills, tools, agent cards.
 * Pure reshape functions against stored-shape fixtures — no network.
 */

const assert = require("node:assert/strict");
const { test } = require("node:test");

const {
  agentCardFromProfile,
  buildChooseAction,
  skillFromTerm,
  skillsFromPack,
  toolsFromEntity,
} = require("../dist/cjs/ecosystem");

// ── Fixtures (stored JSON-LD truth) ─────────────────────────────────────

const uc1Term = {
  "@type": "DefinedTerm",
  name: "partner-collaboration",
  termCode: "UC-1",
  inDefinedTermSet: "useCases",
  description: "Host org grants fenced guest access.",
  alternateName: ["vendor access", "give a contractor access"],
  subjectOf: {
    "@type": "HowTo",
    name: "Partner collaboration journey",
    url: "docs/scenarios/PARTNER-COLLABORATION-SCENARIO.md",
    keywords: ["authLevel:A1", "trustLayer:T1"],
    about: [
      { "@type": "DefinedTerm", termCode: "tiered-invitations" },
      { "@type": "DefinedTerm", termCode: "guest-fence" },
    ],
  },
};

const carrierEntity = {
  "@id": "urn:uuid:0000-1111",
  "@type": "SomeProducts",
  identifier: "part-opt-x1",
  name: "Front Brake Pad Set",
  potentialAction: [
    {
      "@type": "BuyAction",
      actionStatus: "PotentialActionStatus",
      name: "Purchase this part",
      "object-input": {
        "@type": "PropertyValueSpecification",
        description: "How many sets to purchase",
        valueName: "object.orderQuantity",
        minValue: 1,
        maxValue: 100,
        valueRequired: true,
      },
    },
  ],
};

const serviceProfile = {
  "@id": "urn:uuid:2222-3333",
  "@type": "Service",
  name: "Data Pipeline Team",
  description: "Batch + streaming pipelines.",
  serviceType: "data-engineering",
  provider: { "@id": "urn:uuid:4444-5555", name: "Platform Org" },
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    itemListElement: [
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: "Release gating",
          description: "Gate releases on pipeline health.",
          category: {
            "@type": "DefinedTerm",
            termCode: "UC-2",
            inDefinedTermSet: "vocab-pack:enterprise-use-cases",
          },
        },
      },
      {
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: "Untagged offer" },
      },
    ],
  },
};

// ── Skills (A2A AgentSkill shape) ───────────────────────────────────────

test("skillFromTerm maps termCode→id, alternateName→tags, subjectOf→extensions", () => {
  const skill = skillFromTerm(uc1Term);
  assert.equal(skill.id, "UC-1");
  assert.equal(skill.name, "partner-collaboration");
  assert.deepEqual(skill.tags, ["vendor access", "give a contractor access"]);
  assert.equal(skill.facet, "useCases");
  assert.equal(
    skill.bodyUrl,
    "docs/scenarios/PARTNER-COLLABORATION-SCENARIO.md"
  );
  assert.deepEqual(skill.floors, { authLevel: "A1", trustLayer: "T1" });
  assert.deepEqual(skill.capabilities, ["tiered-invitations", "guest-fence"]);
});

test("skillFromTerm degrades without subjectOf and refuses non-terms", () => {
  const bare = skillFromTerm({
    "@type": "DefinedTerm",
    name: "zorble",
    termCode: "deploy",
    inDefinedTermSet: "verbSet",
  });
  assert.equal(bare.id, "deploy");
  assert.equal(bare.bodyUrl, undefined);
  assert.equal(bare.floors, undefined);
  assert.equal(skillFromTerm({ "@type": "Organization", name: "x" }), null);
  assert.equal(skillFromTerm(null), null);
});

test("skillsFromPack projects hasDefinedTerm and skips junk entries", () => {
  const skills = skillsFromPack({
    "@type": "DefinedTermSet",
    hasDefinedTerm: [uc1Term, { bogus: true }, null],
  });
  assert.equal(skills.length, 1);
  assert.equal(skills[0].id, "UC-1");
});

// ── Tools (MCP tools/list shape) ────────────────────────────────────────

test("toolsFromEntity projects options to MCP descriptors with inputSchema", () => {
  const tools = toolsFromEntity(carrierEntity);
  assert.equal(tools.length, 1);
  const tool = tools[0];
  assert.equal(tool.name, "buy");
  assert.equal(tool.actionType, "BuyAction");
  assert.equal(tool.description, "Purchase this part");
  assert.deepEqual(tool.inputSchema.required, ["object.orderQuantity"]);
  const prop = tool.inputSchema.properties["object.orderQuantity"];
  assert.equal(prop.type, "number");
  assert.equal(prop.minimum, 1);
  assert.equal(prop.maximum, 100);
  assert.equal(prop.description, "How many sets to purchase");
  assert.equal(tool.target.identifier, "part-opt-x1");
});

test("toolsFromEntity returns [] when nothing is advertised", () => {
  assert.deepEqual(toolsFromEntity({ "@type": "Thing", name: "inert" }), []);
  assert.deepEqual(toolsFromEntity(null), []);
});

test("buildChooseAction nests dotted params and targets by identifier", () => {
  const [tool] = toolsFromEntity(carrierEntity);
  const envelope = buildChooseAction(
    tool,
    { "object.orderQuantity": 3 },
    { objectType: "OrderItem" }
  );
  assert.equal(envelope["@type"], "ChooseAction");
  assert.deepEqual(envelope.object, {
    "@type": "SomeProducts",
    identifier: "part-opt-x1",
  });
  assert.deepEqual(envelope.actionOption, {
    "@type": "BuyAction",
    object: { "@type": "OrderItem", orderQuantity: 3 },
  });
});

test("buildChooseAction rejects prototype-polluting parameter paths", () => {
  const [tool] = toolsFromEntity(carrierEntity);
  for (const evil of [
    "__proto__.polluted",
    "constructor.prototype.polluted",
    "object.__proto__.polluted",
  ]) {
    assert.throws(
      () => buildChooseAction(tool, { [evil]: "yes" }),
      /unsafe parameter path/,
      `expected "${evil}" to be rejected`
    );
  }
  // Object.prototype is untouched by the rejected attempts.
  assert.equal({}.polluted, undefined);
});

// A pattern-only PVS (no numeric bounds) projects a string prop with the
// regex carried through as `pattern` — the previously-untested branch of
// schemaFromPvs.
test("toolsFromEntity projects a pattern-only PVS to a string prop with pattern", () => {
  const patternEntity = {
    "@type": "Thing",
    identifier: "coupon-1",
    potentialAction: [
      {
        "@type": "RegisterAction",
        actionStatus: "PotentialActionStatus",
        name: "Redeem coupon",
        "object-input": {
          "@type": "PropertyValueSpecification",
          description: "Coupon code",
          valueName: "object.code",
          valuePattern: "^[A-Z0-9]{8}$",
          valueRequired: true,
        },
      },
    ],
  };
  const [tool] = toolsFromEntity(patternEntity);
  const prop = tool.inputSchema.properties["object.code"];
  assert.equal(prop.type, "string");
  assert.equal(prop.pattern, "^[A-Z0-9]{8}$");
  assert.equal(prop.minimum, undefined);
  assert.deepEqual(tool.inputSchema.required, ["object.code"]);
});

// ── Agent cards (A2A AgentCard shape) ───────────────────────────────────

test("agentCardFromProfile projects catalog entries to skills[]", () => {
  const card = agentCardFromProfile(serviceProfile);
  assert.equal(card.id, "2222-3333");
  assert.equal(card.name, "Data Pipeline Team");
  assert.equal(card.serviceType, "data-engineering");
  assert.equal(card.provider.name, "Platform Org");
  assert.equal(card.skills.length, 2);
  assert.equal(card.skills[0].id, "UC-2");
  assert.equal(card.skills[0].name, "Release gating");
  assert.equal(card.skills[1].id, "Untagged offer");
  assert.match(card.howToEngage, /JoinAction/);
});

test("agent card carries no secrets, endpoints, or membership state", () => {
  const card = agentCardFromProfile(serviceProfile);
  const flat = JSON.stringify(card).toLowerCase();
  for (const banned of [
    "apikey",
    "api_key",
    "token",
    "secret",
    "http://",
    "https://",
    "member",
  ]) {
    assert.ok(!flat.includes(banned), `card leaked "${banned}"`);
  }
  assert.equal(agentCardFromProfile({ "@type": "Organization" }), null);
});
