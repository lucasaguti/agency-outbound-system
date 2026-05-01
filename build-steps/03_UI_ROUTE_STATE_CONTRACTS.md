# UI Route and State Contracts — Phase 1

Phase 1 UI must be an authenticated admin shell only. It is not the campaign dashboard.

---

## Public route: `/login`

### Purpose
Only public human entrypoint.

### Components

- product label
- email input
- password input
- submit button
- loading indicator
- validation error area
- generic invalid credentials error area
- network error area

### Login page states

```ts
type LoginState =
  | 'IDLE'
  | 'SUBMITTING'
  | 'INVALID_CREDENTIALS'
  | 'NETWORK_ERROR';
```

### Behavior

1. On submit, call `POST /api/auth/login`.
2. Prevent duplicate submit while `SUBMITTING`.
3. On success, redirect to `/app`.
4. On `401`, show generic invalid credentials.
5. On network or server unexpected failure, show network/system error.
6. If already authenticated, redirect to `/app`.

### UX requirements

- Field validation for empty email/password.
- Keyboard accessible form.
- Explicit loading state.
- No specific disclosure such as “user not found” or “wrong password.”

---

## Protected route: `/app`

### Purpose
Single Phase 1 admin landing page after login.

This is the protected shell, not a campaign dashboard.

### Layout

- top bar
  - product label
  - authenticated user email
  - logout button
- sidebar or simple left nav
  - Home
  - System Status
  - future sections disabled or hidden
- main content area

### Protected shell states

```ts
type ProtectedShellState =
  | 'BOOTSTRAPPING_SESSION'
  | 'READY'
  | 'SESSION_EXPIRED'
  | 'SYSTEM_DEGRADED';
```

### Required page content

Show:

- “Auth/session confirmed” or equivalent.
- Current authenticated admin email.
- System preflight summary.
- Provider configuration summary.
- Disabled or “Coming next” placeholder cards for:
  - Campaigns
  - Sending Identities
  - Playbooks
  - Offers
  - Templates
  - Replies

### Placeholder rules

Allowed:

- disabled card
- “Coming next” label
- no-op disabled button
- short description of future module

Not allowed:

- active campaign create buttons
- active dispatch/reply workflows
- fake campaign data tables
- partial domain forms
- route links that imply Phase 2 features exist

### Auth behavior

- Unauthenticated access redirects to `/login`.
- Invalid session during bootstrap redirects to `/login`.
- Invalid session during protected API call clears local auth state and redirects to `/login`.
- Logout calls `POST /api/auth/logout`, clears local state, then redirects to `/login`.

---

## Protected route: `/app/system-status`

### Purpose
Admin-only status page for shell readiness.

### Data source

- `GET /api/preflight`

### System status card states

```ts
type SystemStatusCardState =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'FAILED'
  | 'NOT_CONFIGURED';
```

### Show

- API status
- DB status
- Redis status if applicable
- Object storage status if applicable
- SendGrid configured/not configured
- OpenAI configured/not configured
- Telegram configured/not configured
- last checked/created timestamp

### Mapping guidance

- `HEALTHY`: component is available and ready.
- `DEGRADED`: optional provider missing or non-critical issue.
- `FAILED`: core shell dependency failed.
- `NOT_CONFIGURED`: provider envs absent or disabled.

The UI may map backend `DEGRADED + configured: false` to `NOT_CONFIGURED` for clarity.

---

## Navigation rules

### Public

- `/login`

### Protected

- `/app`
- `/app/system-status`

### Redirects

- `/` may redirect to `/app` if authenticated, otherwise `/login`.
- `/app/*` redirects to `/login` if unauthenticated.
- Unknown future module routes should not be active in Phase 1.

---

## Suggested frontend architecture

Adapt to the existing stack, but keep these concepts explicit:

```ts
type SessionBootstrap = {
  session: {
    id: string;
    expiresAt: string;
  };
  user: {
    id: string;
    email: string;
    role: 'ADMIN';
    status?: 'ACTIVE' | 'DISABLED';
  };
};
```

Suggested hooks/services:

```ts
useSessionBootstrap()
useLogout()
usePreflight()
requireAuthenticatedShell()
```

Suggested components:

```txt
LoginPage
ProtectedShellLayout
TopBar
SidebarNav
SystemSummaryCard
ProviderStatusCard
FutureModuleCard
SystemStatusPage
```

---

## Explicit action outcomes

Every user-triggered action in Phase 1 should have an explicit outcome:

- Login: loading, success redirect, invalid credentials, network error.
- Logout: loading/disabled, success redirect, best-effort local clear on error.
- Preflight retry: loading, success, failure.

Avoid silent failures.
