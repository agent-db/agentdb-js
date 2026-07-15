/**
 * JSON-LD response-shape helpers shared by every module: the schema.org
 * context pin, array normalization, ItemList flattening, and the
 * PropertyValue scan used to pull one-time values out of action results.
 */

export const CONTEXT = "https://schema.org/version/28.0";

export function asArray<T>(v: T | T[] | null | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

/** Result items of a Search/Find/Discover response. */
export function extractItems(data: any): any[] {
  const result = data?.result ?? data;
  if (Array.isArray(result)) return result;
  if (result?.["@type"] === "ItemList") {
    return (result.itemListElement || []).map((e: any) => e?.item ?? e);
  }
  if (result && typeof result === "object" && result["@type"]) return [result];
  return [];
}

/** First PropertyValue named `name` anywhere in the node. */
export function findPropertyValue(obj: any, name: string): string | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  if (obj.name === name && obj.value != null) return String(obj.value);
  for (const v of Object.values(obj)) {
    for (const item of Array.isArray(v) ? v : [v]) {
      const found = findPropertyValue(item, name);
      if (found) return found;
    }
  }
  return undefined;
}

export interface OrgSummary {
  id: string;
  name: string;
  additionalType: string;
}

export interface ActionResult {
  status: number;
  data: any;
  /** HTTP failure or a FailedActionStatus JSON-LD envelope. */
  error: boolean;
  errorMessage?: string;
}
