# Copy/Paste Task Prompts for Coding AI

Use these prompts one at a time. Do not ask the coding AI to complete all phases at once unless the repository is very small.

---

## Prompt 0 — Repository discovery

```txt
Read the project and create an implementation map for AgencyOS v2 Phase 1 Auth Shell. Do not modify code yet.

Identify:
- framework and package manager
- API routing pattern
- web routing pattern
- database/ORM/migration pattern
- auth-related existing code
- env/config validation pattern
- health endpoint if any
- worker/scheduler entrypoints if any
- test/lint/typecheck/build commands

Then propose the exact files to add/modify for Phase 1, keeping scope limited to seeded admin auth, sessions, protected /app shell, /api/health, and admin-only /api/preflight.

Do not implement campaigns, candidates, dispatch, replies, lanes, playbooks, offers, templates, sending identities, operator/client roles, tenant context, SSO, MFA, or password reset.
```

---

## Prompt 1 — Config and data schema

```txt
Implement Phase 1 config and persistence schema.

Add env/config support for:
- SESSION_COOKIE_NAME
- SESSION_SECRET
- SEED_ADMIN_EMAIL default admin@agencyos.local
- SEED_ADMIN_PASSWORD default OperatorPass123!
- optional SENDGRID_API_KEY
- optional OPENAI_API_KEY
- optional TELEGRAM_BOT_TOKEN
- optional TELEGRAM_CHAT_ID

Add repository-native migrations/models/enums for:
- User
- AuthSession
- AuthAuditEvent
- ProviderConfigState
- SystemPreflightSnapshot

Enums:
- UserRole: ADMIN only
- UserStatus: ACTIVE, DISABLED
- AuthSessionStatus: ACTIVE, REVOKED, EXPIRED
- PreflightStatus: HEALTHY, DEGRADED, FAILED

Constraints:
- unique normalized lowercase user email
- only ADMIN role in Phase 1
- useful indexes for session lookup and audit createdAt

Run migration generation/checks if available. Do not implement UI yet. Do not implement Phase 2 domain features.
```

---

## Prompt 2 — Seed admin and auth services

```txt
Implement idempotent seeded admin bootstrap and auth service primitives.

Seed contract:
- email from SEED_ADMIN_EMAIL, default admin@agencyos.local
- password seed from SEED_ADMIN_PASSWORD, default OperatorPass123!
- role ADMIN
- status ACTIVE
- isSeeded true

Rules:
- create admin only if no admin exists
- do not duplicate on repeated bootstrap
- hash the password before persistence
- never log or persist plaintext seed password

Implement reusable services:
- normalizeEmail
- hashPassword
- verifyPassword
- createAuthSession
- revokeAuthSession
- getValidSession
- writeAuthAuditEvent

Add unit tests for hashing, bootstrap idempotency, session validity, revoked/expired session rejection, and audit writes.

Do not add operator/client roles or tenant context.
```

---

## Prompt 3 — Auth APIs and middleware

```txt
Implement Phase 1 auth API routes and protected request context.

Endpoints:
- POST /api/auth/login
- POST /api/auth/logout
- GET /api/auth/session
- GET /api/me

Session model:
- HTTP-only cookie preferred
- server-side AuthSession record controls validity
- logout revokes current session and clears cookie

RequestContext:
{ userId: string; role: 'ADMIN'; sessionId: string }

Login behavior:
- validate email/password
- normalize email
- generic invalid credentials response for all credential failures
- rate limit login endpoint
- create session and set cookie on success
- update lastLoginAt
- write LOGIN_SUCCEEDED / LOGIN_FAILED audit events

Authorization:
- reject missing, expired, revoked, invalid sessions
- reject disabled users
- require ADMIN

Add API tests. Do not implement product-domain features.
```

---

## Prompt 4 — Health and preflight

```txt
Implement Phase 1 health and preflight endpoints.

GET /api/health:
- public or low-friction
- returns API boot status, uptime/boot timestamp, DB status
- must not expose secrets

GET /api/preflight:
- admin-only
- returns overallStatus plus checks for API, DB, Redis if applicable, object storage if applicable, SendGrid, OpenAI, Telegram
- provider config should show configured/enabled status
- missing SendGrid/OpenAI/Telegram config should not crash shell
- missing optional providers should be DEGRADED or NOT_CONFIGURED in UI mapping, not FAILED core shell
- DB/API failure should be FAILED

Persist or compute SystemPreflightSnapshot according to the project style.

Add integration tests for unauthenticated/authorized preflight and missing provider config behavior.
```

---

## Prompt 5 — Login UI and protected shell

```txt
Implement the Phase 1 UI.

Routes:
- /login public
- /app protected
- /app/system-status protected

/login states:
- IDLE
- SUBMITTING
- INVALID_CREDENTIALS
- NETWORK_ERROR

/app shell states:
- BOOTSTRAPPING_SESSION
- READY
- SESSION_EXPIRED
- SYSTEM_DEGRADED

/app layout:
- top bar with product label, authenticated user email, logout button
- sidebar/nav with Home and System Status
- main content with auth/session confirmed, preflight summary, provider config summary
- placeholder cards labeled Coming next or disabled for Campaigns, Sending Identities, Playbooks, Offers, Templates, Replies

/app/system-status:
- loads /api/preflight
- shows API, DB, Redis if applicable, object storage if applicable, SendGrid, OpenAI, Telegram
- card states HEALTHY, DEGRADED, FAILED, NOT_CONFIGURED

Auth behavior:
- unauthenticated /app/* redirects to /login
- invalid session during protected API call clears local auth and redirects to /login
- logout calls POST /api/auth/logout then redirects to /login

Do not implement active campaign dashboard features.
```

---

## Prompt 6 — Worker/scheduler boot and verification

```txt
Make Phase 1 process boot stable and verify end to end.

If worker/scheduler processes exist:
- ensure they boot cleanly as thin shells
- remove assumptions that campaign/dispatch/reply logic exists in Phase 1
- do not activate dispatch jobs or campaign jobs
- expose liveness only if the architecture already supports it

Run:
- install/check command if needed
- migrations
- bootstrap
- lint
- typecheck
- tests
- build

Manually verify:
- /login loads
- seeded admin can log in
- /app loads as protected admin shell
- /app/system-status shows readiness
- /api/health works without auth
- /api/preflight works with auth and rejects without auth
- logout revokes session
- /app redirects to /login after logout

Return a Phase 1 completion report listing implemented items, files changed, migrations, tests, commands run, and any known issues.
```
