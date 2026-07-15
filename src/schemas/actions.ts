type JsonSchema = Record<string, any>;

const commonDefs: Record<string, JsonSchema> = {
  context: {
    type: "string",
    enum: ["https://schema.org", "https://schema.org/"],
  },
  jsonLdObject: {
    type: "object",
    required: ["@type"],
    properties: {
      "@type": { type: "string" },
      "@id": { type: "string" },
    },
    additionalProperties: true,
  },
  identifierObject: {
    type: "object",
    required: ["@type"],
    properties: {
      "@type": { type: "string" },
      "@id": { type: "string" },
      identifier: { type: "string" },
    },
    anyOf: [{ required: ["identifier"] }, { required: ["@id"] }],
    additionalProperties: true,
  },
  organizationAgent: {
    type: "object",
    required: ["@type", "@id"],
    properties: {
      "@type": { const: "Organization" },
      "@id": { type: "string" },
      name: { type: "string" },
      additionalProperty: {
        type: "array",
        items: { $ref: "#/$defs/propertyValue" },
      },
    },
    additionalProperties: true,
  },
  organizationRole: {
    type: "object",
    required: ["@type", "roleName"],
    properties: {
      "@type": { const: "OrganizationRole" },
      roleName: { type: "string" },
    },
    additionalProperties: true,
  },
  propertyValue: {
    type: "object",
    required: ["@type", "name", "value"],
    properties: {
      "@type": { const: "PropertyValue" },
      name: { type: "string" },
      value: {},
    },
    additionalProperties: true,
  },
  propertyValueSpecification: {
    type: "object",
    required: ["@type"],
    properties: {
      "@type": { const: "PropertyValueSpecification" },
      valueName: { type: "string" },
      valuePattern: { type: "string" },
      minValue: { type: "number" },
      maxValue: { type: "number" },
    },
    additionalProperties: true,
  },
  offer: {
    type: "object",
    required: ["@type", "itemOffered"],
    properties: {
      "@type": { const: "Offer" },
      itemOffered: {
        anyOf: [
          { $ref: "#/$defs/propertyValueSpecification" },
          {
            type: "array",
            items: { $ref: "#/$defs/propertyValueSpecification" },
          },
        ],
      },
    },
    additionalProperties: true,
  },
  entryPoint: {
    type: "object",
    required: ["@type", "urlTemplate", "httpMethod"],
    properties: {
      "@type": { const: "EntryPoint" },
      urlTemplate: { type: "string" },
      url: { type: "string" },
      httpMethod: { type: "string" },
      encodingType: { type: "string" },
      additionalProperty: {
        type: "array",
        items: { $ref: "#/$defs/propertyValue" },
      },
    },
    additionalProperties: true,
  },
  schedule: {
    type: "object",
    required: ["@type"],
    properties: {
      "@type": { const: "Schedule" },
      identifier: { type: "string" },
      repeatFrequency: { type: "string" },
      startDate: { type: "string" },
      endDate: { type: "string" },
      byDay: {
        type: "array",
        items: {
          enum: [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ],
        },
      },
      scheduleTimezone: { type: "string" },
      additionalProperty: {
        type: "array",
        items: { $ref: "#/$defs/propertyValue" },
      },
    },
    anyOf: [{ required: ["repeatFrequency"] }, { required: ["startDate"] }],
    additionalProperties: true,
  },
  event: {
    type: "object",
    required: ["@type", "startDate", "eventSchedule"],
    properties: {
      "@type": { const: "Event" },
      name: { type: "string" },
      identifier: { type: "string" },
      "@id": { type: "string" },
      description: { type: "string" },
      startDate: { type: "string" },
      eventSchedule: { $ref: "#/$defs/schedule" },
      potentialAction: {
        anyOf: [
          { $ref: "#/$defs/jsonLdObject" },
          {
            type: "array",
            items: { $ref: "#/$defs/jsonLdObject" },
          },
        ],
      },
    },
    anyOf: [{ required: ["identifier"] }, { required: ["name"] }],
    additionalProperties: true,
  },
  actionLike: {
    type: "object",
    required: ["@type"],
    properties: {
      "@type": { type: "string" },
    },
    additionalProperties: true,
  },
};

const baseActionProperties = {
  "@context": { $ref: "#/$defs/context" },
  "@type": { type: "string" },
};

export const createActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "CreateAction" },
    object: { $ref: "#/$defs/jsonLdObject" },
    agent: { $ref: "#/$defs/jsonLdObject" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const updateActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "UpdateAction" },
    object: { $ref: "#/$defs/identifierObject" },
    agent: { $ref: "#/$defs/jsonLdObject" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const deleteActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "DeleteAction" },
    object: { $ref: "#/$defs/identifierObject" },
    agent: { $ref: "#/$defs/jsonLdObject" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const findActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "FindAction" },
    object: { $ref: "#/$defs/identifierObject" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const searchActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "SearchAction" },
    object: { $ref: "#/$defs/jsonLdObject" },
    query: { type: "string" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const inviteActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "InviteAction" },
    agent: { $ref: "#/$defs/jsonLdObject" },
    recipient: { $ref: "#/$defs/jsonLdObject" },
    about: { $ref: "#/$defs/organizationRole" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const acceptActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "AcceptAction" },
    object: {
      type: "object",
      required: ["@type"],
      properties: {
        "@type": { const: "InviteAction" },
        "@id": { type: "string" },
        identifier: { type: "string" },
      },
      additionalProperties: true,
    },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const listenActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "ListenAction" },
    object: { $ref: "#/$defs/identifierObject" },
    expectsAcceptanceOf: { $ref: "#/$defs/offer" },
    target: {
      type: "object",
      required: ["@type"],
      properties: {
        "@type": { const: "EntryPoint" },
        urlTemplate: { type: "string" },
        httpMethod: { type: "string" },
        additionalProperty: {
          type: "array",
          items: { $ref: "#/$defs/propertyValue" },
        },
      },
      additionalProperties: true,
    },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const subscribeActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "agent", "object", "target"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "SubscribeAction" },
    agent: { $ref: "#/$defs/organizationAgent" },
    object: {
      type: "array",
      items: { $ref: "#/$defs/identifierObject" },
      minItems: 1,
    },
    target: { $ref: "#/$defs/entryPoint" },
    potentialAction: { $ref: "#/$defs/actionLike" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const scheduleActionSchema = {
  $schema: "http://json-schema.org/draft-07/schema#",
  type: "object",
  required: ["@context", "@type", "object"],
  properties: {
    ...baseActionProperties,
    "@type": { const: "ScheduleAction" },
    object: { $ref: "#/$defs/event" },
  },
  additionalProperties: true,
  $defs: commonDefs,
} as const;

export const actionSchemas = {
  create: createActionSchema,
  update: updateActionSchema,
  delete: deleteActionSchema,
  find: findActionSchema,
  search: searchActionSchema,
  invite: inviteActionSchema,
  accept: acceptActionSchema,
  listen: listenActionSchema,
  subscribe: subscribeActionSchema,
  schedule: scheduleActionSchema,
} as const;
