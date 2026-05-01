# Sequential Build Plan — AgencyOS v2 Phase 1

Complete these checkpoints in order. Do not skip ahead to product-domain features.

---

## Checkpoint 0 — Repository discovery and implementation map

### Goal
Identify the existing stack and decide where Phase 1 code belongs.

### Actions

1. Inspect package manager, app framework, API framework, ORM/database, routing, auth-related existing files, worker/scheduler entrypoints, and test tooling.
2. Identify current environment-loading pattern.
3. Identify current health endpoint, if any.
4. Identify current protected routes, if any.
5. Write a short implementation map before modifying code.

### Acceptance

- You know where to add models/migrations.
- You know where to add API routes.
- You know where to add middleware/request context.
- You know where to add UI routes and state handling.
- You know how to run tests/build locally.

---

## Checkpoint 1 — Environment and config contract

### Goal
Add Phase 1 configuration without making optional providers block the shell.

### Required envs

```env
APP_ENV=local
APP_BASE_URL=http://localhost:3000
SESSION_COOKIE_NAME=agencyos_session
SESSION_SECRET=<strong secret>
SEED_ADMIN_EMAIL=admin@agencyos.local
SEED_ADMIN_PASSWORD=OperatorPass123!
```

### Optional provider envs

```env
SENDGRID_API_KEY=
OPENAI_API_KEY=
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

### Actions

1. Add config parsing/validation in the existing style.
2. Treat seed admin email/password as required for local/bootstrap unless the project has a safer secret system.
3. Treat provider envs as optional for Phase 1.
4. Expose provider readiness as configured/not configured/enabled/disabled.

### Acceptance

- Missing SendGrid/OpenAI/Telegram envs do not crash web/API boot.
- Missing required session/bootstrap envs fail clearly.
- Provider config can be reported by `/api/preflight`.

---

## Checkpoint 2 — Data model and migration

### Goal
Create persistent records for users, sessions, audit events, provider config state, and preflight snapshots.

### Required models

- `User`
- `AuthSession`
- `AuthAuditEvent`
- `ProviderConfigState`
- `SystemPreflightSnapshot`

### Required enums

- `UserRole.ADMIN`
- `UserStatus.ACTIVE | DISABLED`
- `AuthSessionStatus.ACTIVE | REVOKED | EXPIRED`
- `PreflightStatus.HEALTHY | DEGRADED | FAILED`

### Actions

1. Add migrations/schema definitions using the repository's ORM.
2. Add indexes/constraints:
   - unique normalized user email
   - session lookup by id
   - session lookup by user id/status
   - audit event created-at index
   - provider key unique if storing one row per provider
3. Ensure timestamps are stored consistently.
4. Ensure JSON fields use the database/ORM-native JSON type where available.

### Acceptance

- Database migration applies cleanly.
- `User.email` is unique and normalized lowercase.
- `User.role` cannot become anything except `ADMIN` in Phase 1.
- Session expiration/revocation can be queried efficiently.

---

## Checkpoint 3 — Seed/bootstrap admin

### Goal
Guarantee exactly one seeded admin exists after bootstrap.

### Actions

1. Implement bootstrap command or startup-safe bootstrap function according to repository style.
2. Read `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.
3. Normalize email lowercase.
4. If no admin exists, create one with:
   - role `ADMIN`
   - status `ACTIVE`
   - `isSeeded: true`
   - hashed password
5. If admin already exists, do not duplicate.
6. Do not store plaintext password beyond hashing.
7. Make operation idempotent.

### Acceptance

- Running bootstrap twice leaves one admin, not two.
- Stored password is a hash.
- Login works with the seed password after first bootstrap.
- Seed can be overridden by env without code changes.

---

## Checkpoint 4 — Auth primitives

### Goal
Implement reusable auth services before wiring routes.

### Actions

Create service-level functions equivalent to:

```ts
normalizeEmail(email: string): string
hashPassword(password: string): Promise<string>
verifyPassword(password: string, passwordHash: string): Promise<boolean>
createAuthSession(userId: string, requestMeta: RequestMeta): Promise<AuthSession>
revokeAuthSession(sessionId: string): Promise<void>
getValidSession(sessionId: string): Promise<{ session: AuthSession; user: User } | null>
writeAuthAuditEvent(input: AuthAuditInput): Promise<void>
```

### Rules

- Disabled users cannot authenticate.
- Expired sessions cannot authenticate.
- Revoked sessions cannot authenticate.
- `lastSeenAt` may be updated on protected request validation if desired.
- `lastLoginAt` must update on successful login.

### Acceptance

- Unit tests cover password verification success/failure.
- Unit tests cover revoked/expired session rejection.
- Audit records are written for success/failure/logout.

---

## Checkpoint 5 — Auth APIs and cookies

### Goal
Implement public auth endpoints.

### Endpoints

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/session`
- `GET /api/me`

### `POST /api/auth/login`

Input:

```json
{
  "email": "admin@agencyos.local",
  "password": "OperatorPass123!"
}
```

Success response:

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

### Actions

1. Validate email/password fields.
2. Return generic invalid credentials on any credential failure.
3. Rate limit login.
4. On success:
   - create session
   - set HTTP-only cookie
   - update `lastLoginAt`
   - write `LOGIN_SUCCEEDED`
5. On failure:
   - write `LOGIN_FAILED`
6. Logout:
   - revoke current session if present
   - clear cookie
   - write `LOGOUT`
7. Session:
   - read cookie
   - validate session
   - return bootstrap payload
   - return `401` if invalid/expired/revoked
8. `/api/me` returns current authenticated user.

### Acceptance

- Login succeeds with seeded admin.
- Login fails generically for wrong email/password.
- Duplicate submit/rate limiting cannot create runaway sessions.
- Logout revokes current session and clears cookie.
- `/api/auth/session` returns `401` after logout.

---

## Checkpoint 6 — Protected request context and route protection

### Goal
Centralize authorization for APIs and app routes.

### Request context

```ts
type RequestContext = {
  userId: string;
  role: 'ADMIN';
  sessionId: string;
};
```

### Actions

1. Implement middleware/helper that resolves current session from HTTP-only cookie.
2. Reject missing/expired/revoked/invalid sessions.
3. Reject non-active users.
4. Assert role is `ADMIN`.
5. Apply to:
   - `/api/preflight`
   - `/api/me`
   - all protected app routes under `/app/*`
6. Ensure unauthenticated browser route access redirects to `/login`.
7. Ensure unauthenticated API access returns `401` JSON.

### Acceptance

- Unauthenticated `/app` redirects to `/login`.
- Unauthenticated `/app/system-status` redirects to `/login`.
- Unauthenticated `/api/preflight` returns `401`.
- Authenticated admin can access all Phase 1 protected shell routes.

---

## Checkpoint 7 — Health and preflight

### Goal
Expose meaningful shell readiness without requiring Phase 2 providers.

### Endpoints

- `GET /api/health` — public or low-friction infra health.
- `GET /api/preflight` — admin-only readiness snapshot.

### `/api/health` should include

- API boot status
- uptime or boot timestamp
- database status
- optional worker/scheduler liveness if already exposed by architecture

### `/api/preflight` should include

- overall status
- DB status
- Redis status if applicable
- object storage status if applicable
- SendGrid configured/not configured
- OpenAI configured/not configured
- Telegram configured/not configured
- API boot status
- details JSON for diagnostics safe to expose to admin

### Status rules

- Core shell DB/API healthy and optional providers missing: `DEGRADED`, not `FAILED`.
- Core DB unavailable: `FAILED`.
- Provider missing: provider status should be `DEGRADED` or separately `NOT_CONFIGURED` in UI mapping.
- Telegram issues must fail open and must not block shell use.

### Acceptance

- `/api/health` works without auth.
- `/api/preflight` requires admin auth.
- Missing provider envs are visible but do not break login/app shell.
- Preflight result can drive `/app/system-status` UI.

---

## Checkpoint 8 — Login UI

### Goal
Implement the only public user entrypoint.

### Route

- `/login`

### Required states

- `IDLE`
- `SUBMITTING`
- `INVALID_CREDENTIALS`
- `NETWORK_ERROR`

### Actions

1. Add email field.
2. Add password field.
3. Add submit button.
4. Add loading state.
5. Prevent duplicate submit.
6. Display generic invalid credentials on `401`.
7. Display network error separately.
8. On successful login, redirect to `/app`.
9. If already authenticated, redirect to `/app` or skip login.

### Acceptance

- Login form is usable by keyboard.
- Duplicate submit is blocked.
- Invalid credentials show a clear generic error.
- Success redirects to `/app`.

---

## Checkpoint 9 — Protected app shell

### Goal
Implement the Phase 1 admin shell, not a campaign dashboard.

### Route

- `/app`

### Layout

- top bar
- product label
- authenticated user email
- logout button
- left nav or simple sidebar
  - Home
  - System Status
  - future sections disabled or hidden
- main content area

### First-page content

Show:

- auth/session confirmed
- system preflight summary
- provider configuration summary
- placeholder cards for future modules:
  - Campaigns
  - Sending Identities
  - Playbooks
  - Offers
  - Templates
  - Replies

Placeholder cards must say `Coming next` or be disabled.

### Protected shell states

- `BOOTSTRAPPING_SESSION`
- `READY`
- `SESSION_EXPIRED`
- `SYSTEM_DEGRADED`

### Acceptance

- Unauthenticated access redirects to `/login`.
- Authenticated admin sees email and logout.
- Future modules are not clickable active product features.
- Session expiration clears local state and redirects to `/login`.

---

## Checkpoint 10 — System status page

### Goal
Provide admin-visible runtime readiness.

### Route

- `/app/system-status`

### Show

- API status
- DB status
- Redis status if applicable
- Object storage status if applicable
- SendGrid configured/not configured
- OpenAI configured/not configured
- Telegram configured/not configured

### Card states

- `HEALTHY`
- `DEGRADED`
- `FAILED`
- `NOT_CONFIGURED`

### Acceptance

- Page is admin-only.
- Page loads from `/api/preflight`.
- Missing provider config is visible and non-fatal.
- Failed core status is visually distinct from optional missing provider config.

---

## Checkpoint 11 — Thin worker/scheduler boot stability

### Goal
Ensure non-web processes boot without Phase 2 campaign logic.

### Actions

1. Locate worker and scheduler entrypoints if present.
2. Remove assumptions that campaign/dispatch/reply domain logic exists in Phase 1.
3. Ensure each process can boot cleanly as a thin shell.
4. Optionally expose liveness, if the architecture already supports this.

### Acceptance

- Worker boot does not crash due to missing campaign logic.
- Scheduler boot does not crash due to missing campaign logic.
- No dispatch/campaign jobs are activated in Phase 1.

---

## Checkpoint 12 — End-to-end verification

### Goal
Prove the shell works from bootstrap to logout.

### Required flow

1. Start infra.
2. Run migration.
3. Run bootstrap.
4. Start API.
5. Start worker/scheduler if present.
6. Start web app.
7. Open `/login`.
8. Log in with seeded admin.
9. Land on `/app`.
10. View `/app/system-status`.
11. Confirm `/api/preflight` returns provider readiness.
12. Logout.
13. Confirm `/app` redirects to `/login`.
14. Confirm revoked session cannot access `/api/me` or `/api/preflight`.

### Acceptance

- All automated tests pass.
- Manual verification flow passes.
- Any non-passing item is documented with exact command output and next fix.
