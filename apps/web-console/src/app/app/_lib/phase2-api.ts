"use client";

export type UiState =
  | "LOADING"
  | "READY"
  | "EMPTY"
  | "VALIDATION_ERROR"
  | "NETWORK_ERROR"
  | "UNAUTHORIZED"
  | "SAVING"
  | "SAVED";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api";

export async function phase2Request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    cache: "no-store",
    headers: {
      "content-type": "application/json",
      ...(options?.headers ?? {})
    },
    ...options
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("UNAUTHORIZED");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message = body?.error?.message || body?.message || `HTTP_${response.status}`;
    throw new Error(message);
  }

  return (body?.data ?? body) as T;
}

