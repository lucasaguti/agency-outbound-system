"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getDefaultRoute } from "@/lib/auth/route-access";
import type { LoginPrincipalType } from "@/lib/auth/types";
import { useSession } from "@/providers/session-provider";

function reasonLabel(reason: string | null): string | null {
  if (reason === "expired") return "Session expired. Please sign in again.";
  if (reason === "invalid") return "Session was invalid. Please sign in again.";
  if (reason === "logout") return "You have been signed out.";
  return null;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, session, login } = useSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [principalType, setPrincipalType] = useState<LoginPrincipalType>("operator");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const next = searchParams.get("next");
  const reason = reasonLabel(searchParams.get("reason"));

  const postLoginRoute = useMemo(() => {
    if (!next) return null;
    if (!next.startsWith("/")) return null;
    if (next.startsWith("//")) return null;
    return next;
  }, [next]);

  useEffect(() => {
    if (status === "authenticated" && session) {
      router.replace(postLoginRoute ?? getDefaultRoute(session));
    }
  }, [status, session, router, postLoginRoute]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const result = await login({
      email: email.trim(),
      password,
      principalType
    });

    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    router.replace(postLoginRoute ?? getDefaultRoute(result.session));
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section
        style={{
          width: "100%",
          maxWidth: 420,
          border: "1px solid #e5e7eb",
          borderRadius: 12,
          padding: 20,
          display: "grid",
          gap: 14,
          background: "#fff"
        }}
      >
        <header>
          <h1 style={{ margin: 0 }}>Web Console Login</h1>
          <p style={{ marginTop: 8, marginBottom: 0, color: "#4b5563" }}>Sign in with API credentials.</p>
        </header>

        {reason ? (
          <p style={{ margin: 0, color: "#92400e", background: "#fffbeb", border: "1px solid #fde68a", borderRadius: 8, padding: 10 }}>
            {reason}
          </p>
        ) : null}

        {error ? (
          <p style={{ margin: 0, color: "#991b1b", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: 10 }}>
            {error}
          </p>
        ) : null}

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 6 }}>
            Principal type
            <select
              value={principalType}
              onChange={(event) => setPrincipalType(event.target.value as LoginPrincipalType)}
              style={{ padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
            >
              <option value="operator">operator</option>
              <option value="client">client</option>
            </select>
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            Email
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              style={{ padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
            />
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              style={{ padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
            />
          </label>

          <button
            type="submit"
            disabled={submitting || status === "loading"}
            style={{
              padding: "10px 12px",
              borderRadius: 8,
              border: "1px solid #111827",
              background: "#111827",
              color: "white"
            }}
          >
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}

