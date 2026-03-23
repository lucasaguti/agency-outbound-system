import type { AuthSession } from "./types";

export const WEB_CONSOLE_SESSION_KEY = "web-console.v1.session";
export const WEB_CONSOLE_TOKEN_COOKIE = "web-console.access-token";

type StoredSessionShape = {
  version: 1;
  session: AuthSession;
};

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function isSessionExpired(session: AuthSession): boolean {
  if (!session.exp) return false;
  const nowInSeconds = Math.floor(Date.now() / 1000);
  return session.exp <= nowInSeconds;
}

export function readStoredSession(): AuthSession | null {
  if (!isBrowser()) return null;

  try {
    const raw = window.localStorage.getItem(WEB_CONSOLE_SESSION_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as StoredSessionShape;
    if (!parsed || parsed.version !== 1 || !parsed.session) return null;

    if (isSessionExpired(parsed.session)) {
      clearStoredSession();
      return null;
    }

    writeAccessTokenCookie(parsed.session.accessToken);

    return parsed.session;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: AuthSession): void {
  if (!isBrowser()) return;

  const payload: StoredSessionShape = {
    version: 1,
    session
  };

  window.localStorage.setItem(WEB_CONSOLE_SESSION_KEY, JSON.stringify(payload));
  writeAccessTokenCookie(session.accessToken);
}

export function clearStoredSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(WEB_CONSOLE_SESSION_KEY);
  clearAccessTokenCookie();
}

function writeAccessTokenCookie(token: string): void {
  if (!isBrowser()) return;
  document.cookie = `${WEB_CONSOLE_TOKEN_COOKIE}=${encodeURIComponent(token)}; path=/; SameSite=Lax`;
}

function clearAccessTokenCookie(): void {
  if (!isBrowser()) return;
  document.cookie = `${WEB_CONSOLE_TOKEN_COOKIE}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`;
}

