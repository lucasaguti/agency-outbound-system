"use client";

import { useMemo, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000/api";

type LoginState = "IDLE" | "SUBMITTING" | "INVALID_CREDENTIALS" | "NETWORK_ERROR";

export default function LoginPage() {
  const [email, setEmail] = useState("admin@agencyos.local");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<LoginState>("IDLE");
  const [message, setMessage] = useState("Sign in with seeded admin credentials.");

  const canSubmit = useMemo(() => email.trim().length > 3 && password.length >= 8, [email, password]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    setStatus("SUBMITTING");
    setMessage("Signing in...");

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password })
      });

      if (!response.ok) {
        if (response.status === 401) {
          setStatus("INVALID_CREDENTIALS");
          setMessage("Invalid email or password.");
        } else {
          setStatus("NETWORK_ERROR");
          setMessage("Unable to reach authentication service.");
        }
        return;
      }

      setMessage("Session ready. Redirecting to admin shell...");
      window.location.href = "/app";
    } catch {
      setStatus("NETWORK_ERROR");
      setMessage("Login failed due to network/runtime error.");
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <section style={{ maxWidth: 760, width: "100%", border: "1px solid #e5e7eb", borderRadius: 12, padding: 20 }}>
        <h1 style={{ marginTop: 0 }}>AgencyOS Admin Login</h1>
        <p>{message}</p>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 6 }}>
            <span>Email</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
          </label>
          <label style={{ display: "grid", gap: 6 }}>
            <span>Password</span>
            <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={8} />
          </label>
          <button type="submit" disabled={!canSubmit || status === "SUBMITTING"}>
            {status === "SUBMITTING" ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {status === "INVALID_CREDENTIALS" ? <p role="alert">Invalid email or password.</p> : null}
        {status === "NETWORK_ERROR" ? <p role="alert">Network/system error. Try again.</p> : null}

        <p style={{ marginTop: 12, fontSize: 13 }}>
          UI state: <strong>{status}</strong>
        </p>
      </section>
    </main>
  );
}

