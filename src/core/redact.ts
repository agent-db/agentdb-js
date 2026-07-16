/**
 * Redaction — the single implementation of credential detection and
 * masking for every AgentDB consumer (transcripts, manifests, error
 * capture). Promoted from the proven tenant-admin example wizard.
 */

/** A whole-string JWT (`header.payload.signature`). */
export const JWT_EXACT_RE = /^eyJ[\w-]{4,}\.[\w-]{4,}\.[\w-]{4,}$/;

/** A JWT appearing anywhere inside a longer string. */
export const JWT_ANYWHERE_RE = /eyJ[\w-]{4,}\.[\w-]{4,}\.[\w-]{4,}/;

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A 6-digit one-time password. */
export const OTP_RE = /^\d{6}$/;

/**
 * Opaque credential material: long unbroken base64url that isn't a UUID
 * AND shows real entropy (mixed case + digits, like a pairing token).
 * Length alone is not enough — generated org slugs
 * (`team-user_83484b-e2e-…`) are long but lowercase, and masking those
 * makes a transcript useless for support.
 */
export function isOpaqueToken(s: string): boolean {
  return (
    /^[A-Za-z0-9_-]{30,}$/.test(s) &&
    /[a-z]/.test(s) &&
    /[A-Z]/.test(s) &&
    /\d/.test(s)
  );
}

export const SECRET_PROPERTY_NAMES = new Set([
  "code",
  "pairingToken",
  "pairing_token",
  "api_key",
  "apiKey",
  // API-key create returns the value as a PropertyValue named "key" — a
  // UUID, so shape-based redaction alone would let it through.
  "key",
  "access_token",
  "refresh_token",
  "token",
  "secret",
]);

export function isSecretString(s: string): boolean {
  return JWT_EXACT_RE.test(s) || (!UUID_RE.test(s) && isOpaqueToken(s));
}

/**
 * Deep-copy `v` with every credential-shaped value masked. Two triggers:
 * value shape (JWT / opaque token) and property name (PropertyValue rows or
 * object keys named like credentials). Apply to BOTH request and response
 * before a transcript entry exists.
 */
export function redactDeep(v: unknown): unknown {
  if (typeof v === "string") return isSecretString(v) ? "•••redacted•••" : v;
  if (Array.isArray(v)) return v.map(redactDeep);
  if (v && typeof v === "object") {
    const src = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    const pvName = typeof src.name === "string" ? src.name : undefined;
    for (const [k, val] of Object.entries(src)) {
      const namedSecret =
        SECRET_PROPERTY_NAMES.has(k) ||
        (k === "value" && pvName != null && SECRET_PROPERTY_NAMES.has(pvName));
      // Any non-empty primitive under a secret-named key is masked — a
      // numeric OTP echo must not slip through just because it isn't a
      // string.
      if (
        namedSecret &&
        (typeof val === "number" ||
          typeof val === "bigint" ||
          (typeof val === "string" && val.length > 0))
      ) {
        out[k] = "•••redacted•••";
      } else {
        out[k] = redactDeep(val);
      }
    }
    return out;
  }
  return v;
}

/** Every string leaf of a JSON-shaped value (for leak scanning). */
export function* stringLeaves(v: unknown): Generator<string> {
  if (typeof v === "string") yield v;
  else if (Array.isArray(v)) for (const x of v) yield* stringLeaves(x);
  else if (v && typeof v === "object")
    for (const x of Object.values(v)) yield* stringLeaves(x);
}
