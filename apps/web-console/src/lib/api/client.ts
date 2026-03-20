import { API_BASE_URL } from "../config/env";

type JsonMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function apiRequest<T>(
  path: string,
  options?: {
    method?: JsonMethod;
    token?: string;
    body?: unknown;
    signal?: AbortSignal;
  }
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options?.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options?.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options?.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
    signal: options?.signal
  });

  if (!response.ok) {
    throw new Error(`API request failed ${response.status} for ${path}`);
  }

  return (await response.json()) as T;
}
