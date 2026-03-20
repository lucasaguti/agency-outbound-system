"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { parseSessionFromToken } from "@/lib/auth/token";
import type { AuthSession } from "@/lib/auth/types";

type SessionContextShape = {
  tokenInput: string;
  setTokenInput: (token: string) => void;
  session: AuthSession | null;
};

const SessionContext = createContext<SessionContextShape | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [tokenInput, setTokenInput] = useState("");

  const value = useMemo<SessionContextShape>(() => {
    const trimmed = tokenInput.trim();
    const session = trimmed ? parseSessionFromToken(trimmed) : null;
    return {
      tokenInput,
      setTokenInput,
      session
    };
  }, [tokenInput]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return context;
}
