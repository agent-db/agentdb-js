/**
 * Universal fetch wrapper for browser and Node.js environments
 */

// =============================================================================
// Types
// =============================================================================

export interface FetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number;
}

export interface FetchResponse<T = unknown> {
  ok: boolean;
  status: number;
  statusText: string;
  data: T;
  headers: Record<string, string>;
}

export interface FetchError extends Error {
  status?: number;
  statusText?: string;
  response?: unknown;
}

// =============================================================================
// Universal Fetch Implementation
// =============================================================================

/**
 * Universal fetch function that works in both browser and Node.js
 */
export async function universalFetch<T = unknown>(
  url: string,
  options: FetchOptions = {}
): Promise<FetchResponse<T>> {
  const { method = "GET", headers = {}, body, timeout = 30000 } = options;

  // Create AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const requestInit: RequestInit = {
      method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...headers,
      },
      signal: controller.signal,
    };

    if (body && method !== "GET") {
      requestInit.body = JSON.stringify(body);
    }

    const response = await fetch(url, requestInit);

    // Parse response headers
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    // Parse response body
    let data: T;
    const contentType = response.headers.get("content-type");

    if (contentType?.includes("application/json")) {
      data = (await response.json()) as T;
    } else {
      data = (await response.text()) as unknown as T;
    }

    if (!response.ok) {
      const error = new Error(
        `HTTP ${response.status}: ${response.statusText}`
      ) as FetchError;
      error.status = response.status;
      error.statusText = response.statusText;
      error.response = data;
      throw error;
    }

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      data,
      headers: responseHeaders,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      const timeoutError = new Error(
        `Request timeout after ${timeout}ms`
      ) as FetchError;
      timeoutError.status = 408;
      timeoutError.statusText = "Request Timeout";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

// =============================================================================
// HTTP Method Helpers
// =============================================================================

/**
 * Perform a GET request
 */
export async function get<T = unknown>(
  url: string,
  headers?: Record<string, string>,
  timeout?: number
): Promise<FetchResponse<T>> {
  return universalFetch<T>(url, { method: "GET", headers, timeout });
}

/**
 * Perform a POST request
 */
export async function post<T = unknown>(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
  timeout?: number
): Promise<FetchResponse<T>> {
  return universalFetch<T>(url, { method: "POST", body, headers, timeout });
}

/**
 * Perform a PUT request
 */
export async function put<T = unknown>(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
  timeout?: number
): Promise<FetchResponse<T>> {
  return universalFetch<T>(url, { method: "PUT", body, headers, timeout });
}

/**
 * Perform a PATCH request
 */
export async function patch<T = unknown>(
  url: string,
  body: unknown,
  headers?: Record<string, string>,
  timeout?: number
): Promise<FetchResponse<T>> {
  return universalFetch<T>(url, { method: "PATCH", body, headers, timeout });
}

/**
 * Perform a DELETE request
 */
export async function del<T = unknown>(
  url: string,
  body?: unknown,
  headers?: Record<string, string>,
  timeout?: number
): Promise<FetchResponse<T>> {
  return universalFetch<T>(url, { method: "DELETE", body, headers, timeout });
}

// =============================================================================
// Export default
// =============================================================================

export default {
  fetch: universalFetch,
  get,
  post,
  put,
  patch,
  delete: del,
};
