/**
 * Environment allowlist (admin-apps PRD TR-7): exported by the SDK as
 * plain data so the two admin apps can never disagree about permitted
 * environments. Hosted builds may extend it with build-time entries;
 * localhost builds may allow arbitrary URLs.
 */

export interface EnvironmentOption {
  label: string;
  baseUrl: string;
}

export const ENVIRONMENT_ALLOWLIST: readonly EnvironmentOption[] = [
  { label: "Local development", baseUrl: "http://localhost:3003" },
];

export function isLocalhostUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

/**
 * HTTPS is required outside localhost (TR-8); insecure base URLs are
 * rejected at the Connect screen.
 */
export function isAcceptableBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:") return true;
    return parsed.protocol === "http:" && isLocalhostUrl(url);
  } catch {
    return false;
  }
}
