"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { parseClaimsFromToken } from "@/lib/auth/claims";
import { getDefaultRoute } from "@/lib/auth/route-access";
import {
  clearStoredSession,
  isSessionExpired,
  readStoredSession,
  writeStoredSession
} from "@/lib/auth/session";
import type { AuthSession, LoginRequest, LoginResponse, SessionStatus } from "@/lib/auth/types";
import { ApiError } from "@/lib/errors/api-error";
import { apiRequest } from "@/lib/api-client";

type LoginResult =
  | { ok: true; session: AuthSession }
  | { ok: false; message: string };

type SessionContextShape = {
  status: SessionStatus;
  session: AuthSession | null;
  login: (input: LoginRequest) => Promise<LoginResult>;
  logout: (reason?: string) => void;
  handleUnauthorized: () => void;
};

const SessionContext = createContext<SessionContextShape | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    const stored = readStoredSession();
    if (!stored || isSessionExpired(stored)) {
      clearStoredSession();
      setSession(null);
      setStatus("unauthenticated");
      return;
    }

    setSession(stored);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(
    (reason?: string) => {
      clearStoredSession();
      setSession(null);
      setStatus("unauthenticated");
      if (typeof window !== "undefined" && reason) {
        const url = new URL(window.location.origin + "/login");
        url.searchParams.set("reason", reason);
        router.replace(`${url.pathname}${url.search}`);
        return;
      }
      router.replace("/login");
    },
    [router]
  );

  const handleUnauthorized = useCallback(() => {
    logout("expired");
  }, [logout]);

  const login = useCallback(
    async (input: LoginRequest): Promise<LoginResult> => {
      try {
        const response = await apiRequest<LoginResponse>("/auth/login", {
          method: "POST",
          body: input
        });

        const parsed = parseClaimsFromToken(response.accessToken);
        if (!parsed) {
          return { ok: false, message: "Authentication succeeded but token claims were invalid." };
        }

        writeStoredSession(parsed);
        setSession(parsed);
        setStatus("authenticated");
        return { ok: true, session: parsed };
      } catch (error) {
        if (error instanceof ApiError) {
          return { ok: false, message: error.message };
        }
        return { ok: false, message: "Invalid credentials. Check email, password, and principal type." };
      }
    },
    []
  );

  const value = useMemo<SessionContextShape>(
    () => ({
      status,
      session,
      login,
      logout,
      handleUnauthorized
    }),
    [status, session, login, logout, handleUnauthorized]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return context;
}

export function useRequireSession() {
  const sessionContext = useSession();
  const router = useRouter();

  useEffect(() => {
    if (sessionContext.status === "unauthenticated") {
      router.replace("/login");
      return;
    }

    if (sessionContext.status === "authenticated" && sessionContext.session) {
      const target = getDefaultRoute(sessionContext.session);
      if (typeof window !== "undefined" && window.location.pathname === "/login") {
        router.replace(target);
      }
    }
  }, [sessionContext.status, sessionContext.session, router]);

  return sessionContext;
}

