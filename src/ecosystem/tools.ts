/**
 * Tool projection (framing PRD §6, plan Step 3.2).
 *
 * Renders `potentialAction` options (with their `-input`
 * PropertyValueSpecifications) as complete MCP-shaped tool descriptors —
 * `name`, `description`, `inputSchema` — mirroring the MCP `tools/list`
 * convention. Includes a `ChooseAction` envelope builder so a caller can
 * go descriptor → valid call without hand-assembly. Execution stays
 * `ChooseAction` through the action surface: server-side PVS validation
 * remains the enforcement point. Pure read-and-reshape: no network here.
 */

export interface JsonSchemaProperty {
  type: "number" | "string" | "boolean";
  description?: string;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  default?: unknown;
}

/** MCP tool descriptor shape (`tools/list` result entry). */
export interface McpToolDescriptor {
  /** Lowercased action verb, e.g. "buy" (from BuyAction). */
  name: string;
  description?: string;
  inputSchema: {
    type: "object";
    properties: Record<string, JsonSchemaProperty>;
    required: string[];
  };
  /** The advertised option's action @type (needed to build the call). */
  actionType: string;
  /** The advertising entity's reference, when derivable. */
  target?: { id?: string; identifier?: string; type?: string };
}

function localType(value: unknown): string {
  return String(value ?? "").replace(/^schema:/, "");
}

/**
 * Path segments that must never be walked into: assigning through them
 * mutates the prototype chain instead of the target object (prototype
 * pollution). Parameter names originate from PVS `valueName`, which is
 * authored by whoever created the advertised entity — untrusted input to
 * an SDK consumer — so the guard is mandatory, not defensive polish.
 */
const UNSAFE_PATH_SEGMENTS = new Set(["__proto__", "prototype", "constructor"]);

function hasUnsafeSegment(param: string): boolean {
  return param.split(".").some((seg) => UNSAFE_PATH_SEGMENTS.has(seg));
}

function verbFromActionType(actionType: string): string {
  return actionType.replace(/Action$/, "").toLowerCase() || actionType;
}

function schemaFromPvs(pvs: Record<string, unknown>): JsonSchemaProperty {
  const prop: JsonSchemaProperty = { type: "string" };
  // No declared value type on PVS — infer: numeric bounds/defaults mean
  // number; a pattern means string; boolean default means boolean.
  if (
    typeof pvs.minValue === "number" ||
    typeof pvs.maxValue === "number" ||
    typeof pvs.defaultValue === "number"
  ) {
    prop.type = "number";
  } else if (typeof pvs.defaultValue === "boolean") {
    prop.type = "boolean";
  }
  if (typeof pvs.description === "string") prop.description = pvs.description;
  if (typeof pvs.minValue === "number") prop.minimum = pvs.minValue;
  if (typeof pvs.maxValue === "number") prop.maximum = pvs.maxValue;
  if (typeof pvs.valuePattern === "string") prop.pattern = pvs.valuePattern;
  if (pvs.defaultValue !== undefined) prop.default = pvs.defaultValue;
  return prop;
}

/**
 * Project one advertised option node (e.g. a `BuyAction` with
 * `object-input` PVS) to an MCP tool descriptor. Returns null for nodes
 * that are not action options (no action @type).
 */
export function toolFromOption(
  option: unknown,
  target?: { id?: string; identifier?: string; type?: string }
): McpToolDescriptor | null {
  if (!option || typeof option !== "object") return null;
  const o = option as Record<string, unknown>;
  const actionType = localType(o["@type"]);
  if (!actionType || !actionType.endsWith("Action")) return null;

  const properties: Record<string, JsonSchemaProperty> = {};
  const required: string[] = [];
  for (const [key, value] of Object.entries(o)) {
    if (!key.endsWith("-input") || !value || typeof value !== "object") {
      continue;
    }
    const pvs = value as Record<string, unknown>;
    // Parameter name: the PVS valueName (dotted path into the materialized
    // action, e.g. "object.orderQuantity"), falling back to the slot key.
    const param =
      typeof pvs.valueName === "string" && pvs.valueName.length > 0
        ? pvs.valueName
        : key.replace(/-input$/, "");
    // Drop any prototype-polluting valueName so the descriptor can't carry a
    // dangerous key downstream into buildChooseAction.
    if (hasUnsafeSegment(param)) continue;
    properties[param] = schemaFromPvs(pvs);
    if (pvs.valueRequired === true) required.push(param);
  }

  const descriptor: McpToolDescriptor = {
    name: verbFromActionType(actionType),
    inputSchema: { type: "object", properties, required },
    actionType,
  };
  if (typeof o.description === "string") descriptor.description = o.description;
  else if (typeof o.name === "string") descriptor.description = o.name;
  if (target) descriptor.target = target;
  return descriptor;
}

/** Project every advertised option on an entity node to tool descriptors. */
export function toolsFromEntity(entity: unknown): McpToolDescriptor[] {
  if (!entity || typeof entity !== "object") return [];
  const e = entity as Record<string, unknown>;
  const options = Array.isArray(e.potentialAction)
    ? e.potentialAction
    : e.potentialAction
    ? [e.potentialAction]
    : [];
  const target = {
    id: typeof e["@id"] === "string" ? e["@id"] : undefined,
    identifier: typeof e.identifier === "string" ? e.identifier : undefined,
    type: localType(e["@type"]) || undefined,
  };
  return options
    .map((option) => toolFromOption(option, target))
    .filter((t): t is McpToolDescriptor => t !== null);
}

/**
 * Build the `ChooseAction` envelope for a descriptor + filled values.
 * Dotted parameter names ("object.orderQuantity") nest into the
 * `actionOption`; `objectType` (e.g. "OrderItem") types the nested object
 * when the materialized action requires it. Parameter names containing a
 * prototype-polluting segment are rejected.
 */
export function buildChooseAction(
  descriptor: McpToolDescriptor,
  values: Record<string, unknown>,
  opts: { objectType?: string; context?: string } = {}
): Record<string, unknown> {
  const actionOption: Record<string, unknown> = {
    "@type": descriptor.actionType,
  };
  for (const [param, value] of Object.entries(values)) {
    if (hasUnsafeSegment(param)) {
      throw new Error(
        `buildChooseAction: unsafe parameter path "${param}" (prototype-polluting segment)`
      );
    }
    const path = param.split(".");
    let cursor = actionOption;
    for (let i = 0; i < path.length - 1; i++) {
      const seg = path[i];
      if (
        !Object.prototype.hasOwnProperty.call(cursor, seg) ||
        typeof cursor[seg] !== "object" ||
        cursor[seg] === null
      ) {
        cursor[seg] = {};
      }
      cursor = cursor[seg] as Record<string, unknown>;
      if (seg === "object" && opts.objectType && !cursor["@type"]) {
        cursor["@type"] = opts.objectType;
      }
    }
    cursor[path[path.length - 1]] = value;
  }

  const object: Record<string, unknown> = {};
  if (descriptor.target?.type) object["@type"] = descriptor.target.type;
  if (descriptor.target?.identifier) {
    object.identifier = descriptor.target.identifier;
  } else if (descriptor.target?.id) {
    object["@id"] = descriptor.target.id;
  }

  return {
    ...(opts.context ? { "@context": opts.context } : {}),
    "@type": "ChooseAction",
    object,
    actionOption,
  };
}
