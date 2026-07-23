# @agent-db/client

Framework-free SDK for the AgentDB API. **Only accepts and returns schema.org
compliant JSON-LD** on the unified `POST /api/action` endpoint, plus the
explicit, labeled list of side APIs. Zero runtime dependencies; no React.

## Modules

| Import                       | Contents                                                                                                                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@agent-db/client`           | `AdminClient` (pure JSON-LD in/out) + everything in `core` and `admin`                                                                                              |
| `@agent-db/client/core`      | transport types, redaction (`redactDeep`, leak heuristics), transcript contract, JSON-LD response helpers (`extractItems`, `findPropertyValue`)                     |
| `@agent-db/client/admin`     | `BootstrapClient` — typed flows: OTP `LoginAction`, organizations by `additionalType`, `JoinAction`, workspace API keys, agent lifecycle (`regeneratePairingToken`) |
| `@agent-db/client/side-apis` | agent pairing (`/api/agents/pair`) and token rotation (`/api/agents/token`)                                                                                         |
| `@agent-db/client/manifest`  | secret-free connection manifest build + `assertNoSecrets` leak guard                                                                                                |
| `@agent-db/client/e2e`       | internal/external automated test sequences (CI verifiers; API calls only)                                                                                           |

`manifest`, `side-apis`, and `e2e` are subpath-only so app bundles never pay for
them by accident. Headless dual E2E against a live stack: `npm run e2e`
(requires `OTP_DEV_ECHO=true`; override the target with `AGENTDB_BASE_URL`).

## Installation

```bash
npm install @agent-db/client
# or
yarn add @agent-db/client
# or
pnpm add @agent-db/client
```

## Quick Start

```typescript
import { AdminClient } from "@agent-db/client";

const client = new AdminClient({
  baseUrl: "https://api.example.com",
  apiKey: "your-api-key",
});

// Send JSON-LD, receive JSON-LD
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Organization",
    name: "Acme Corp",
    additionalType: "Business",
  },
});

console.log(response); // JSON-LD response
```

## Schema.org Property Mappings

### Organization Types

All organization subtypes (Team, Workspace, Agent) use `additionalType` to
indicate the type:

| DB `organization_type` | JSON-LD `additionalType` |
| ---------------------- | ------------------------ |
| `'Self'`               | `"Self"`                 |
| `'Person'`             | `"Person"`               |
| `'Business'`           | `"Business"`             |
| `'Agent'`              | `"Agent"`                |
| `'Workspace'`          | `"Workspace"`            |
| `'Public'`             | `"Public"`               |
| `'Team'`               | `"Team"`                 |

### Organization Property Mappings

| DB Column            | Schema.org Property      | Notes                    |
| -------------------- | ------------------------ | ------------------------ |
| `id`                 | `@id`                    | UUID identifier          |
| `name`               | `name`                   | Direct match             |
| `slug`               | `identifier`             | Unique slug              |
| `organization_type`  | `additionalType`         | See enum above           |
| `state`              | `address.addressRegion`  | Via PostalAddress        |
| `country`            | `address.addressCountry` | Via PostalAddress        |
| `is_open_membership` | `isAccessibleForFree`    | Boolean (Workspace only) |
| `created_at`         | `dateCreated`            | ISO timestamp            |
| `updated_at`         | `dateModified`           | ISO timestamp            |
| `expires_at`         | `expires`                | ISO timestamp            |
| `business_type`      | `PropertyValue`          | Custom field             |
| `is_individual`      | `PropertyValue`          | Custom field             |
| `trademark`          | `PropertyValue`          | Custom field             |

## API Reference

### AdminClient

```typescript
const client = new AdminClient({
  baseUrl: string;       // Required: API base URL
  apiKey?: string;       // API key for authentication
  token?: string;        // JWT token for authentication
  appId?: string;        // Application ID
  organizationId?: string; // Default organization ID
  timeout?: number;      // Request timeout (default: 30000ms)
  headers?: Record<string, string>; // Custom headers
  domain?: string;       // Optional domain header for non-admin actions such as /api/schedule
});
```

### client.send(action)

Send a JSON-LD action and receive a JSON-LD response.

```typescript
const response = await client.send(action: JsonLdAction, options?: RequestOptions): Promise<JsonLdResponse>
```

#### Endpoint routing

The SDK routes actions to the correct endpoint automatically:

- `CreateAction`, `UpdateAction`, `DeleteAction`, `FindAction`, `SearchAction`,
  `InviteAction`, `AcceptAction` -> `/api/action`
- `ListenAction` -> `/api/listen`
- `SubscribeAction` -> `/api/subscribe`
- `ScheduleAction` -> `/api/schedule`

`DeleteAction` is ambiguous for listen/subscribe/schedule removals, so pass
`endpoint` explicitly when you are deleting a listener, subscription, or
schedule.

```typescript
// Auto-routed
await client.send(listenAction);
await client.send(subscribeAction);
await client.send(scheduleAction, { domain: "Public" });

// Explicit endpoint for non-admin DeleteAction
await client.send(deleteListenAction, { endpoint: "/api/listen" });
await client.send(deleteSubscriptionAction, { endpoint: "/api/subscribe" });
await client.send(deleteScheduleAction, {
  endpoint: "/api/schedule",
  domain: "Public",
});
```

#### Domain routing

Use `domain` only for non-admin data-plane routes such as `/api/schedule`.

```typescript
const client = new AdminClient({
  baseUrl: "http://localhost:3003",
  token: "your-jwt-token",
  appId: "your-app-id",
  domain: "Public",
});

const response = await client.send(
  {
    "@context": "https://schema.org",
    "@type": "ScheduleAction",
    object: {
      "@type": "Event",
      name: "Daily sync",
      eventSchedule: {
        "@type": "Schedule",
        repeatFrequency: "P1D",
      },
    },
  },
  { domain: "Public" }
);
```

## JSON-LD Action Examples

### CreateAction - Organization

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Organization",
    name: "Acme Corp",
    additionalType: "Business",
    identifier: "acme-corp",
    address: {
      "@type": "PostalAddress",
      addressRegion: "CA",
      addressCountry: "US",
    },
    additionalProperty: [
      { "@type": "PropertyValue", name: "business_type", value: "Corporation" },
      { "@type": "PropertyValue", name: "is_individual", value: false },
      { "@type": "PropertyValue", name: "trademark", value: true },
    ],
  },
});
```

### CreateAction - Team

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Organization",
    name: "Engineering Team",
    additionalType: "Team",
    identifier: "engineering-team",
    parentOrganization: {
      "@type": "Organization",
      "@id": "parent-org-id",
    },
  },
});
```

### CreateAction - Workspace

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Organization",
    name: "Project Alpha",
    additionalType: "Workspace",
    identifier: "project-alpha",
    isAccessibleForFree: true, // is_open_membership
    parentOrganization: {
      "@type": "Organization",
      "@id": "parent-org-id",
    },
  },
});
```

### CreateAction - Agent

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Organization",
    name: "Support Bot",
    additionalType: "Agent",
    identifier: "support-bot",
    parentOrganization: {
      "@type": "Organization",
      "@id": "parent-org-id",
    },
  },
});
```

### CreateAction - App

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "SoftwareApplication",
    name: "My Application",
    provider: {
      "@type": "Organization",
      "@id": "org-id",
    },
  },
});
```

### CreateAction - User

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "CreateAction",
  object: {
    "@type": "Person",
    name: "John Doe",
    email: "john@example.com",
    additionalName: "johndoe", // username
  },
});
```

### UpdateAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "UpdateAction",
  object: {
    "@type": "Organization",
    "@id": "org-123",
    name: "Updated Name",
    identifier: "updated-slug",
  },
});
```

### DeleteAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "DeleteAction",
  object: {
    "@type": "Organization",
    "@id": "org-123",
  },
});
```

### FindAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "FindAction",
  object: {
    "@type": "Organization",
    "@id": "org-123",
  },
});
```

### SearchAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "SearchAction",
  object: {
    "@type": "Organization",
    additionalType: "Team", // Search for all Teams
  },
});
```

### InviteAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "InviteAction",
  agent: {
    "@type": "Organization",
    "@id": "team-123",
    additionalType: "Team",
  },
  recipient: {
    "@type": "Organization",
    "@id": "org-456",
  },
  about: {
    "@type": "OrganizationRole",
    roleName: "Member",
  },
});
```

### AcceptAction

```typescript
const response = await client.send({
  "@context": "https://schema.org",
  "@type": "AcceptAction",
  object: {
    "@type": "InviteAction",
    "@id": "invitation-123",
    identifier: "ABC123", // invitation code
  },
});
```

## TypeScript Types

Types are provided for reference when constructing JSON-LD:

```typescript
import type {
  // JSON-LD types
  JsonLdObject,
  JsonLdAction,
  JsonLdResponse,

  // Entity types (DB schema)
  Organization,
  Team, // Organization & { organization_type: 'Team' }
  Workspace, // Organization & { organization_type: 'Workspace' }
  Agent, // Organization & { organization_type: 'Agent' }
  App,
  User,

  // Enum types (canonical API values)
  OrganizationType, // 'Self' | 'Person' | 'Business' | 'Agent' | 'Workspace' | 'Public' | 'Team'
  BusinessType, // 'Individual' | 'Corporation' | 'Partnership' | 'SoleProprietorship' | 'Llc' | 'Nonprofit' | 'Cooperative' | 'Other'
  Permission, // 'Read' | 'ReadWrite' | 'Write'
} from "@agent-db/client";
```

## Error Handling

```typescript
import { AdminClient, AdminSdkError } from "@agent-db/client";

try {
  const response = await client.send({
    "@context": "https://schema.org",
    "@type": "CreateAction",
    object: {
      "@type": "Organization",
      name: "Test",
      additionalType: "Business",
    },
  });
} catch (error) {
  if (error instanceof AdminSdkError) {
    console.error("API Error:", error.message);
    console.error("Error Code:", error.code);
    console.error("HTTP Status:", error.status);
  }
}
```

## Request Options

Override client defaults per-request:

```typescript
const response = await client.send(
  {
    "@context": "https://schema.org",
    "@type": "CreateAction",
    object: { "@type": "Organization", name: "Test", additionalType: "Team" },
  },
  {
    organizationId: "different-org-id",
    timeout: 60000,
    headers: { "X-Custom-Header": "value" },
    endpoint: "/api/listen",
    domain: "Public",
  }
);
```

## Browser and Node.js Support

This SDK works in both browser and Node.js environments using the native `fetch`
API.

## License

MIT
