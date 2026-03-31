import { API_BASE_URL } from "@/lib/config/env";
import { ApiError, mapStatusToErrorKind } from "@/lib/errors/api-error";

type JsonMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

export type ApiRequestOptions = {
  method?: JsonMethod;
  token?: string;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

export type ApiRequest = <T>(path: string, options?: ApiRequestOptions) => Promise<T>;

function parseResponseJson(raw: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export function createApiRequest(getToken?: () => string | null, onUnauthorized?: () => void): ApiRequest {
  return async function apiRequest<T>(path: string, options?: ApiRequestOptions): Promise<T> {
    const token = options?.token ?? getToken?.() ?? undefined;

    let response: Response;
    try {
      const routeSurface =
        typeof window !== "undefined"
          ? window.location.pathname.startsWith("/admin")
            ? "admin"
            : window.location.pathname.startsWith("/operator")
              ? "operator"
              : undefined
          : undefined;

      const inferredSurface =
        path.startsWith("/admin/") || path.startsWith("/admin")
          ? "admin"
          : path.startsWith("/operator/") || path.startsWith("/operator")
            ? "operator"
            : routeSurface;
      response = await fetch(`${API_BASE_URL}${path}`, {
        method: options?.method ?? "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(inferredSurface ? { "x-console-surface": inferredSurface } : {}),
          ...(options?.headers ?? {})
        },
        body: options?.body ? JSON.stringify(options.body) : undefined,
        cache: "no-store",
        signal: options?.signal
      });
    } catch (error) {
      throw new ApiError({
        status: 0,
        kind: "NETWORK",
        message: error instanceof Error ? error.message : "Network request failed"
      });
    }

    const requestId = response.headers.get("x-request-id") ?? undefined;
    const text = await response.text();
    const parsed = parseResponseJson(text) as
      | ApiEnvelope<T>
      | { message?: string | string[]; error?: string; statusCode?: number }
      | null;

    if (!response.ok) {
      const messageCandidate =
        parsed && "message" in parsed
          ? Array.isArray(parsed.message)
            ? parsed.message.join(", ")
            : parsed.message
          : undefined;

      if (response.status === 401) {
        onUnauthorized?.();
      }

      throw new ApiError({
        status: response.status,
        kind: mapStatusToErrorKind(response.status),
        requestId,
        details: parsed,
        message: messageCandidate || `API request failed ${response.status} for ${path}`
      });
    }

    if (parsed && typeof parsed === "object" && "success" in parsed && "data" in parsed) {
      return (parsed as ApiEnvelope<T>).data as T;
    }

    return parsed as T;
  };
}

export const apiRequest = createApiRequest();

