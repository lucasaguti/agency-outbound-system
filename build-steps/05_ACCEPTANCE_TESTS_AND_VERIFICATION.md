# Acceptance Tests and Verification — Phase 1

Use the repository’s test framework. Add equivalent unit, integration, and browser/e2e tests where available.

---

## Unit tests

### Email normalization

- Input `Admin@AgencyOS.Local` becomes `admin@agencyos.local`.
- Leading/trailing whitespace is trimmed.

### Password hashing

- Hash is not equal to plaintext password.
- Correct password verifies.
- Incorrect password does not verify.

### Bootstrap

- First run creates seeded admin.
- Second run does not duplicate admin.
- Seeded admin has role `ADMIN`.
- Seeded admin has status `ACTIVE`.
- Seeded admin password is hashed.

### Session validation

- Active unexpired session validates.
- Revoked session is rejected.
- Expired session is rejected.
- Session for disabled user is rejected.
- Missing user is rejected.

### Audit events

- Login success writes `LOGIN_SUCCEEDED`.
- Login failure writes `LOGIN_FAILED`.
- Logout writes `LOGOUT`.

---

## API integration tests

### `POST /api/auth/login`

- Correct seeded admin credentials return `200`.
- Response includes session id and expiresAt.
- Response includes admin user id/email/role.
- HTTP-only session cookie is set.
- Wrong password returns `401` with generic error.
- Unknown email returns `401` with the same generic error.
- Disabled admin returns `401` with generic error.
- Multiple failed attempts trigger rate limiting if threshold is exceeded.

### `GET /api/auth/session`

- Valid cookie returns session bootstrap.
- Missing cookie returns `401`.
- Revoked session returns `401`.
- Expired session returns `401`.

### `POST /api/auth/logout`

- Valid session is revoked.
- Cookie is cleared.
- Subsequent `/api/auth/session` returns `401`.
- Logout is safe/idempotent if session is absent or already invalid, depending on project convention.

### `GET /api/me`

- Valid session returns authenticated user.
- Missing/invalid session returns `401`.

### `GET /api/health`

- Returns without auth.
- Includes API status.
- Includes DB status.
- Does not expose secrets.

### `GET /api/preflight`

- Missing auth returns `401`.
- Valid admin returns readiness payload.
- Missing SendGrid/OpenAI/Telegram envs do not crash endpoint.
- Core DB failure maps to `FAILED` where testable.
- Optional provider missing maps to degraded/not-configured readiness.

---

## UI/e2e tests

### Login page

- `/login` renders email/password form.
- Submit button disables while submitting.
- Empty fields show validation.
- Bad credentials show generic invalid credentials.
- Correct credentials redirect to `/app`.

### Protected routes

- Unauthenticated `/app` redirects to `/login`.
- Unauthenticated `/app/system-status` redirects to `/login`.
- Authenticated `/app` shows admin email.
- Authenticated `/app` shows logout button.
- Authenticated `/app` shows system summary.
- Future modules display as disabled or “Coming next.”

### System status page

- Authenticated `/app/system-status` loads preflight.
- Provider cards show configured/not configured.
- Degraded optional providers do not block shell.

### Logout

- Logout redirects to `/login`.
- Back navigation or direct `/app` after logout redirects to `/login`.
- API calls after logout receive `401`.

---

## Manual verification script

Run this flow after implementation:

1. Install dependencies.
2. Start infrastructure.
3. Apply migrations.
4. Run seed/bootstrap command.
5. Verify one seeded admin exists in DB.
6. Start API.
7. Start worker if present.
8. Start scheduler if present.
9. Start web app.
10. Open `/login`.
11. Log in with:

```txt
email: admin@agencyos.local
password: OperatorPass123!
```

12. Confirm redirect to `/app`.
13. Confirm admin email is visible.
14. Confirm preflight/provider summary is visible.
15. Open `/app/system-status`.
16. Confirm API/DB/provider readiness is visible.
17. Call `/api/health` without auth and confirm it returns shell health.
18. Call `/api/preflight` with auth and confirm readiness payload.
19. Logout.
20. Confirm `/app` redirects to `/login`.
21. Confirm previous session cannot call `/api/me`.

---

## Final completion report format

At the end, the coding AI should report:

```md
# Phase 1 Completion Report

## Implemented
- ...

## Files changed
- ...

## Migrations added
- ...

## Tests added
- ...

## Verification commands run
- command: result

## Manual flow result
- Login: pass/fail
- Protected shell: pass/fail
- System status: pass/fail
- Logout/revocation: pass/fail

## Known issues / not completed
- ...
```

Do not claim completion without command output or clearly stated manual verification.
