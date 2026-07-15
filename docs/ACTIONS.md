# Admin SDK JSON-LD Actions Reference

Complete reference for all schema.org JSON-LD actions supported by the Admin
SDK.

## Table of Contents

- [Action Types](#action-types)
- [Entity Types](#entity-types)
- [Property Mappings](#property-mappings)
- [CRUD Actions](#crud-actions)
  - [CreateAction](#createaction)
  - [UpdateAction](#updateaction)
  - [DeleteAction](#deleteaction)
  - [FindAction](#findaction)
  - [SearchAction](#searchaction)
- [Collaboration Actions](#collaboration-actions)
  - [InviteAction](#inviteaction)
  - [AcceptAction](#acceptaction)
- [Entity-Specific Examples](#entity-specific-examples)
  - [Organization](#organization)
  - [Team](#team)
  - [Workspace](#workspace)
  - [Agent](#agent)
  - [App (SoftwareApplication)](#app-softwareapplication)
  - [User (Person)](#user-person)
  - [API Key (DigitalDocument)](#api-key-digitaldocument)

---

## Action Types

| Action | Schema.org Type | Purpose                               |
| ------ | --------------- | ------------------------------------- |
| Create | `CreateAction`  | Create a new entity                   |
| Update | `UpdateAction`  | Update an existing entity             |
| Delete | `DeleteAction`  | Delete an entity                      |
| Find   | `FindAction`    | Find a single entity by ID            |
| Search | `SearchAction`  | Search for entities matching criteria |
| Invite | `InviteAction`  | Invite to team/workspace/app          |
| Accept | `AcceptAction`  | Accept an invitation                  |

---

## Entity Types

| Entity       | Schema.org Type       | `additionalType`                                  | DB Table        |
| ------------ | --------------------- | ------------------------------------------------- | --------------- |
| Organization | `Organization`        | `"Business"` / `"Self"` / `"Person"` / `"Public"` | `organizations` |
| Team         | `Organization`        | `"Team"`                                          | `organizations` |
| Workspace    | `Organization`        | `"Workspace"`                                     | `organizations` |
| Agent        | `Organization`        | `"Agent"`                                         | `organizations` |
| App          | `SoftwareApplication` | -                                                 | `apps`          |
| User         | `Person`              | -                                                 | `users`         |
| API Key      | `DigitalDocument`     | -                                                 | `api_keys`      |

---

## Property Mappings

### Organization → Schema.org

| DB Column            | Schema.org Property      | Type      | Notes                                                                                                                        |
| -------------------- | ------------------------ | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `id`                 | `@id`                    | `string`  | UUID                                                                                                                         |
| `name`               | `name`                   | `string`  | Required                                                                                                                     |
| `slug`               | `identifier`             | `string`  | Unique slug                                                                                                                  |
| `organization_type`  | `additionalType`         | `string`  | `'Self'`\|`'Person'`\|`'Business'`\|`'Agent'`\|`'Workspace'`\|`'Public'`\|`'Team'`                                           |
| `state`              | `address.addressRegion`  | `string`  | Via `PostalAddress`                                                                                                          |
| `country`            | `address.addressCountry` | `string`  | Via `PostalAddress`                                                                                                          |
| `is_open_membership` | `isAccessibleForFree`    | `boolean` | Workspace only                                                                                                               |
| `created_at`         | `dateCreated`            | `string`  | ISO 8601                                                                                                                     |
| `updated_at`         | `dateModified`           | `string`  | ISO 8601                                                                                                                     |
| `expires_at`         | `expires`                | `string`  | ISO 8601                                                                                                                     |
| `business_type`      | `PropertyValue`          | `string`  | `'Individual'`\|`'Corporation'`\|`'Partnership'`\|`'SoleProprietorship'`\|`'Llc'`\|`'Nonprofit'`\|`'Cooperative'`\|`'Other'` |
| `is_individual`      | `PropertyValue`          | `boolean` | Custom field                                                                                                                 |
| `trademark`          | `PropertyValue`          | `boolean` | Custom field                                                                                                                 |
| `is_active`          | `PropertyValue`          | `boolean` | Custom field                                                                                                                 |
| `is_deleted`         | `PropertyValue`          | `boolean` | Custom field                                                                                                                 |

### App → Schema.org

| DB Column        | Schema.org Property   | Type      |
| ---------------- | --------------------- | --------- |
| `id`             | `@id`                 | `string`  |
| `name`           | `name`                | `string`  |
| `slug`           | `identifier`          | `string`  |
| `organizationId` | `provider.@id`        | `string`  |
| `appType`        | `applicationCategory` | `string`  |
| `appZone`        | `isAccessibleForFree` | `boolean` |

### User → Schema.org

| DB Column   | Schema.org Property | Type     |
| ----------- | ------------------- | -------- |
| `id`        | `@id`               | `string` |
| `name`      | `name`              | `string` |
| `username`  | `additionalName`    | `string` |
| `email`     | `email`             | `string` |
| `avatarUrl` | `image.url`         | `string` |

---

## CRUD Actions

### CreateAction

Creates a new entity.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "<EntityType>"
    // ... entity properties
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "<EntityType>",
    "@id": "<generated-id>"
    // ... created entity
  }
}
```

---

### UpdateAction

Updates an existing entity. Requires `@id` on the object.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "UpdateAction",
  "object": {
    "@type": "<EntityType>",
    "@id": "<entity-id>"
    // ... properties to update
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "UpdateAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "<EntityType>",
    "@id": "<entity-id>"
    // ... updated entity
  }
}
```

---

### DeleteAction

Deletes an entity by ID.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "DeleteAction",
  "object": {
    "@type": "<EntityType>",
    "@id": "<entity-id>"
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "DeleteAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "Thing",
    "description": "Entity deleted successfully"
  }
}
```

---

### FindAction

Finds a single entity by ID.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "FindAction",
  "object": {
    "@type": "<EntityType>",
    "@id": "<entity-id>"
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "FindAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "<EntityType>",
    "@id": "<entity-id>"
    // ... entity properties
  }
}
```

---

### SearchAction

Searches for entities matching criteria.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "<EntityType>"
    // ... filter properties
  },
  "query": "<optional-text-query>"
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "actionStatus": "CompletedActionStatus",
  "result": [
    {
      "@type": "<EntityType>",
      "@id": "<id-1>"
      // ... entity
    },
    {
      "@type": "<EntityType>",
      "@id": "<id-2>"
      // ... entity
    }
  ]
}
```

---

## Collaboration Actions

### InviteAction

Invites an organization/user to a team, workspace, or app.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "InviteAction",
  "agent": {
    "@type": "Organization",
    "@id": "<inviting-entity-id>",
    "additionalType": "<Team|Workspace>"
  },
  "recipient": {
    "@type": "Organization",
    "@id": "<invited-org-id>"
  },
  "about": {
    "@type": "OrganizationRole",
    "roleName": "<OWNER|ADMIN|MEMBER>"
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "InviteAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "InviteAction",
    "@id": "<invitation-id>",
    "identifier": "<invitation-code>"
  }
}
```

---

### AcceptAction

Accepts an invitation.

#### Structure

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "AcceptAction",
  "object": {
    "@type": "InviteAction",
    "@id": "<invitation-id>",
    "identifier": "<invitation-code>"
  }
}
```

#### Response

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "AcceptAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "Thing",
    "description": "Invitation accepted"
  }
}
```

---

## Entity-Specific Examples

### Organization

#### Create Business Organization

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "Organization",
    "name": "Acme Corporation",
    "identifier": "acme-corp",
    "additionalType": "Business",
    "address": {
      "@type": "PostalAddress",
      "addressRegion": "CA",
      "addressCountry": "US"
    },
    "additionalProperty": [
      {
        "@type": "PropertyValue",
        "name": "business_type",
        "value": "Corporation"
      },
      { "@type": "PropertyValue", "name": "is_individual", "value": false },
      { "@type": "PropertyValue", "name": "trademark", "value": true }
    ]
  }
}
```

#### Update Organization

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "UpdateAction",
  "object": {
    "@type": "Organization",
    "@id": "org-123",
    "name": "Acme Inc.",
    "identifier": "acme-inc"
  }
}
```

#### Delete Organization

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "DeleteAction",
  "object": {
    "@type": "Organization",
    "@id": "org-123"
  }
}
```

#### Find Organization

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "FindAction",
  "object": {
    "@type": "Organization",
    "@id": "org-123"
  }
}
```

#### Search Organizations

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "Organization",
    "additionalType": "Business"
  },
  "query": "Acme"
}
```

---

### Team

Teams are Organizations with `additionalType: "Team"`.

#### Create Team

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "Organization",
    "name": "Engineering Team",
    "identifier": "engineering-team",
    "additionalType": "Team",
    "parentOrganization": {
      "@type": "Organization",
      "@id": "parent-org-id"
    }
  }
}
```

#### Search Teams

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "Organization",
    "additionalType": "Team",
    "parentOrganization": {
      "@type": "Organization",
      "@id": "parent-org-id"
    }
  }
}
```

#### Invite to Team

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "InviteAction",
  "agent": {
    "@type": "Organization",
    "@id": "team-123",
    "additionalType": "Team"
  },
  "recipient": {
    "@type": "Organization",
    "@id": "invited-org-456"
  },
  "about": {
    "@type": "OrganizationRole",
    "roleName": "Member"
  }
}
```

---

### Workspace

Workspaces are Organizations with `additionalType: "Workspace"`. Only Workspaces
can have `isAccessibleForFree` (open membership).

#### Create Workspace

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "Organization",
    "name": "Project Alpha",
    "identifier": "project-alpha",
    "additionalType": "Workspace",
    "description": "Main project workspace",
    "isAccessibleForFree": true,
    "parentOrganization": {
      "@type": "Organization",
      "@id": "parent-org-id"
    }
  }
}
```

#### Search Open Workspaces

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "Organization",
    "additionalType": "Workspace",
    "isAccessibleForFree": true
  }
}
```

#### Create Workspace API Key

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "DigitalDocument",
    "name": "Production Key",
    "isPartOf": {
      "@type": "Organization",
      "@id": "workspace-123",
      "additionalType": "Workspace"
    },
    "usageInfo": "ReadWrite"
  }
}
```

---

### Agent

Agents are Organizations with `additionalType: "Agent"`.

#### Create Agent

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "Organization",
    "name": "Support Bot",
    "identifier": "support-bot",
    "additionalType": "Agent",
    "parentOrganization": {
      "@type": "Organization",
      "@id": "parent-org-id"
    }
  }
}
```

#### Search Agents

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "Organization",
    "additionalType": "Agent",
    "parentOrganization": {
      "@type": "Organization",
      "@id": "org-123"
    }
  }
}
```

---

### App (SoftwareApplication)

#### Create App

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "SoftwareApplication",
    "name": "My Application",
    "identifier": "my-app",
    "applicationCategory": "SOFTWARE_APPLICATION",
    "provider": {
      "@type": "Organization",
      "@id": "org-123"
    },
    "isAccessibleForFree": true
  }
}
```

#### Update App

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "UpdateAction",
  "object": {
    "@type": "SoftwareApplication",
    "@id": "app-123",
    "name": "Updated App Name",
    "identifier": "updated-app"
  }
}
```

#### Search Apps

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "SearchAction",
  "object": {
    "@type": "SoftwareApplication",
    "provider": {
      "@type": "Organization",
      "@id": "org-123"
    }
  }
}
```

#### Create App API Key

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "DigitalDocument",
    "name": "Production API Key",
    "isPartOf": {
      "@type": "SoftwareApplication",
      "@id": "app-123"
    },
    "provider": {
      "@type": "Organization",
      "@id": "org-123"
    },
    "usageInfo": "ReadWrite"
  }
}
```

#### Delete App API Key

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "DeleteAction",
  "object": {
    "@type": "DigitalDocument",
    "identifier": "api-key-to-delete"
  }
}
```

---

### User (Person)

#### Create User (Register)

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "Person",
    "name": "John Doe",
    "additionalName": "johndoe",
    "email": "john@example.com",
    "image": {
      "@type": "ImageObject",
      "url": "https://example.com/avatar.jpg"
    }
  }
}
```

**Note:** Password is handled separately by the backend and not included in
JSON-LD.

#### Update User

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "UpdateAction",
  "object": {
    "@type": "Person",
    "@id": "user-123",
    "name": "John Smith",
    "additionalName": "johnsmith",
    "image": {
      "@type": "ImageObject",
      "url": "https://example.com/new-avatar.jpg"
    }
  }
}
```

#### Find User

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "FindAction",
  "object": {
    "@type": "Person",
    "@id": "user-123"
  }
}
```

#### Add Email to User

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "ContactPoint",
    "contactType": "email",
    "email": "secondary@example.com"
  },
  "agent": {
    "@type": "Person",
    "@id": "user-123"
  }
}
```

---

### API Key (DigitalDocument)

API Keys are represented as `DigitalDocument` with references to their parent
entity.

#### Create Organization API Key

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "object": {
    "@type": "DigitalDocument",
    "name": "My API Key",
    "provider": {
      "@type": "Organization",
      "@id": "org-123"
    },
    "usageInfo": "ReadWrite"
  }
}
```

#### Response (includes generated key)

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "actionStatus": "CompletedActionStatus",
  "result": {
    "@type": "DigitalDocument",
    "@id": "key-123",
    "name": "My API Key",
    "identifier": "sk_live_xxxxxxxxxxxxx",
    "usageInfo": "ReadWrite"
  }
}
```

---

## Error Responses

When an action fails, the response includes error details:

```json
{
  "@context": "https://schema.org/version/28.0",
  "@type": "CreateAction",
  "actionStatus": "FailedActionStatus",
  "error": {
    "@type": "Error",
    "name": "ValidationError",
    "description": "Name is required"
  }
}
```

---

## Notes

1. **`@context`** is always `"https://schema.org"`
2. **`@id`** is required for Update/Delete/Find actions
3. **`additionalType`** differentiates Organization subtypes (Team, Workspace,
   Agent)
4. **`additionalProperty`** with `PropertyValue` is used for custom fields
   without schema.org equivalents
5. **`parentOrganization`** links child organizations (Teams, Workspaces,
   Agents) to their parent
6. Only `name` and `identifier` (slug) are updatable for Organizations per DB
   grants
