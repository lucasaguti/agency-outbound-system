"use client";

import { createContext, useContext, useMemo } from "react";
import { createApiRequest, type ApiRequest } from "@/lib/api-client";
import { useSession } from "@/providers/session-provider";

const ApiContext = createContext<ApiRequest | null>(null);

export function ApiProvider({ children }: { children: React.ReactNode }) {
  const { session, handleUnauthorized } = useSession();

  const request = useMemo<ApiRequest>(() => {
    return createApiRequest(() => session?.accessToken ?? null, handleUnauthorized);
  }, [session?.accessToken, handleUnauthorized]);

  return <ApiContext.Provider value={request}>{children}</ApiContext.Provider>;
}

export function useApi() {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error("useApi must be used inside ApiProvider");
  }
  return context;
}

