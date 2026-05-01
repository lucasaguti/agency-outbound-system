# Domain and API Contracts — Phase 1

This file is the implementation contract. Use repository-native types/ORM syntax, but preserve these semantics.

---

## Enums

```ts
export enum UserRole {
  ADMIN = 'ADMIN',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  DISABLED = 'DISABLED',
}

export enum AuthSessionStatus {
  ACTIVE = 'ACTIVE',
  REVOKED = 'REVOKED',
  EXPIRED = 'EXPIRED',
}

export enum PreflightStatus {
  HEALTHY = 'HEALTHY',
  DEGRADED = 'DEGRADED',
  FAILED = 'FAILED',
}

export enum ProviderKey {
  SENDGRID = 'SENDGRID',
  OPENAI = 'OPENAI',
  TELEGRAM = 'TELEGRAM',
}
```

---

## User

Represents the single built-in account model for Phase 1.

```ts
export type User = {
  id: string;
  email: string;           // unique, normalized lowercase
  passwordHash: string;
  role: UserRole.ADMIN;
  status: UserStatus;
  isSeeded: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date | null;
};
```

### Rules

- Exactly one seeded admin must exist after bootstrap.
- Email must be unique.
- Email must be normalized lowercase.
- Only `ADMIN` is allowed in Phase 1.
- `DISABLED` users cannot log in or authorize requests.

---

## AuthSession

Represents a session/token lifecycle record.

```ts
export type AuthSession = {
  id: string;
  userId: string;
  status: AuthSessionStatus;
  issuedAt: Date;
  expiresAt: Date;
  revokedAt?: Date | null;
  lastSeenAt?: Date | null;
  ipAddress?: string | null;
  userAgent?: string | null;
};
```

### Rules

- A user may have multiple active sessions.
- Logout revokes only the current session unless explicitly implementing all-session revocation later.
- Expired sessions must not authorize protected requests.
- Revoked sessions must not authorize protected requests.

---

## AuthAuditEvent

Tracks login and session security events.

```ts
export type AuthAuditEvent = {
  id: string;
  userId?: string | null;
  eventType:
    | 'LOGIN_SUCCEEDED'
    | 'LOGIN_FAILED'
    | 'LOGOUT'
    | 'SESSION_REVOKED';
  emailTried?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  detailsJson?: Record<string, unknown> | null;
  createdAt: Date;
};
```

### Required events

- `LOGIN_SUCCEEDED`
- `LOGIN_FAILED`
- `LOGOUT`
- `SESSION_REVOKED` if revocation is separate from logout or used internally

---

## ProviderConfigState

Defines whether optional provider configuration exists and is enabled.

```ts
export type ProviderConfigState = {
  id: string;
  providerKey: ProviderKey;
  isConfigured: boolean;
  isEnabled: boolean;
  checkedAt?: Date | null;
  notes?: string | null;
  updatedAt: Date;
};
```

### Provider keys

- `SENDGRID`
- `OPENAI`
- `TELEGRAM`

### Rules

- Phase 1 does not send email, call OpenAI, or send Telegram messages.
- Missing provider config is visible readiness information, not a shell failure.
- Provider rows may be persisted or computed dynamically, but `/api/preflight` must report them clearly.

---

## SystemPreflightSnapshot

Simple operational snapshot for shell-level readiness.

```ts
export type SystemPreflightSnapshot = {
  id: string;
  overallStatus: PreflightStatus;
  dbStatus: PreflightStatus;
  redisStatus?: PreflightStatus | null;
  objectStorageStatus?: PreflightStatus | null;
  sendgridStatus?: PreflightStatus | null;
  openaiStatus?: PreflightStatus | null;
  telegramStatus?: PreflightStatus | null;
  apiBootStatus: PreflightStatus;
  createdAt: Date;
  detailsJson?: Record<string, unknown> | null;
};
```

### Rules

- Keep one latest snapshot or store historical snapshots; either is acceptable in Phase 1.
- Do not build complex operational history unless already present.
- Preflight should be meaningful enough to debug shell readiness.

---

## Request context

Every protected request resolves:

```ts
export type RequestContext = {
  userId: string;
  role: 'ADMIN';
  sessionId: string;
};
```

Do not include tenant, client, campaign, account type, operator, or organization assumptions in Phase 1 context.

---

## API contract

### `POST /api/auth/login`

Public.

Request:

```json
{
  "email": "admin@agencyos.local",
  "password": "OperatorPass123!"
}
```

Success `200`:

```json
{
  "session": {
    "id": "sess_123",
    "expiresAt": "2026-05-30T12:00:00.000Z"
  },
  "user": {
    "id": "user_123",
    "email": "admin@agencyos.local",
    "role": "ADMIN"
  }
}
```

Failure `401`:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password."
  }
}
```

Validation failure `400`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Email and password are required."
  }
}
```

Behavior:

- Validate fields.
- Normalize email.
- Verify hash.
- Require active admin user.
- Create session.
- Set HTTP-only cookie.
- Update `lastLoginAt`.
- Write audit event.

---

### `POST /api/auth/logout`

Protected if session exists; should be safe/idempotent if no valid session exists.

Success `200`:

```json
{
  "ok": true
}
```

Behavior:

- Revoke current session if present.
- Clear auth cookie.
- Write audit event where possible.

---

### `GET /api/auth/session`

Public endpoint that returns authenticated bootstrap only if current cookie/session is valid.

Success `200`:

```json
{
  "session": {
    "id": "sess_123",
    "expiresAt": "2026-05-30T12:00:00.000Z"
  },
  "user": {
    "id": "user_123",
    "email": "admin@agencyos.local",
    "role": "ADMIN",
    "status": "ACTIVE"
  }
}
```

Failure `401`:

```json
{
  "error": {
    "code": "UNAUTHENTICATED",
    "message": "Authentication required."
  }
}
```

---

### `GET /api/me`

Protected.

Success `200`:

```json
{
  "id": "user_123",
  "email": "admin@agencyos.local",
  "role": "ADMIN",
  "status": "ACTIVE"
}
```

Failure `401`: unauthenticated.

---

### `GET /api/health`

Public or low-friction infra health.

Success `200` example:

```json
{
  "status": "HEALTHY",
  "api": {
    "status": "HEALTHY",
    "bootedAt": "2026-04-30T12:00:00.000Z",
    "uptimeSeconds": 123
  },
  "db": {
    "status": "HEALTHY"
  }
}
```

Failure can return non-200 if the implementation convention already does that, but avoid exposing secrets.

---

### `GET /api/preflight`

Admin-only.

Success `200` example:

```json
{
  "overallStatus": "DEGRADED",
  "checks": {
    "api": { "status": "HEALTHY" },
    "db": { "status": "HEALTHY" },
    "redis": { "status": "HEALTHY", "applicable": true },
    "objectStorage": { "status": "HEALTHY", "applicable": false },
    "sendgrid": { "status": "DEGRADED", "configured": false, "enabled": false },
    "openai": { "status": "DEGRADED", "configured": false, "enabled": false },
    "telegram": { "status": "DEGRADED", "configured": false, "enabled": false }
  },
  "createdAt": "2026-04-30T12:00:00.000Z"
}
```

Failure `401`: unauthenticated.

### Status calculation

- API healthy + DB healthy + optional providers missing = `DEGRADED` overall.
- API or DB failed = `FAILED` overall.
- All configured required shell components healthy = `HEALTHY` overall.

---

## Cookie contract

Recommended cookie:

- name: `SESSION_COOKIE_NAME` or `agencyos_session`
- value: opaque session id or signed opaque session token
- `HttpOnly: true`
- `Secure: true` in non-local production HTTPS
- `SameSite: Lax` minimum; `Strict` if it does not break app flow
- path `/`
- expires aligned with `AuthSession.expiresAt`

Do not expose bearer tokens to frontend JavaScript unless the project architecture already requires it and server-side revocation remains intact.
