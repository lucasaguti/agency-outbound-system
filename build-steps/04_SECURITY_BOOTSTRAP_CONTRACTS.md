# Security and Bootstrap Contracts — Phase 1

---

## Seed admin contract

```ts
type SeedAdminSpec = {
  email: 'admin@agencyos.local';
  passwordSeed: 'OperatorPass123!';
  role: 'ADMIN';
};
```

Environment overrides:

```env
SEED_ADMIN_EMAIL=admin@agencyos.local
SEED_ADMIN_PASSWORD=OperatorPass123!
```

---

## Bootstrap rules

On first startup or bootstrap command:

1. Normalize seed email lowercase.
2. Check for existing admin/seeded admin.
3. If no admin exists, create one.
4. Hash password before storing.
5. Set `role = ADMIN`.
6. Set `status = ACTIVE`.
7. Set `isSeeded = true`.
8. Do not duplicate on repeated runs.
9. Do not store plaintext seed password after hashing.
10. Do not log the plaintext password.

---

## Recommended password hashing

Use the repository’s existing secure password hashing library if present. Otherwise prefer a modern password hash such as Argon2id or bcrypt with strong parameters supported by the deployment environment.

Requirements:

- Salted hash.
- Slow password hashing algorithm.
- Constant-time verification behavior from the library.
- No custom cryptography.

---

## Session mechanics

Recommended model:

- HTTP-only cookie with opaque session id or signed opaque token.
- Server-side `AuthSession` table controls validity.
- Revocation is checked server-side.

Session creation:

1. Generate high-entropy session id/token.
2. Store session record with `ACTIVE` status.
3. Set `issuedAt` and `expiresAt`.
4. Capture IP/user-agent where available.
5. Set HTTP-only cookie.

Session validation:

1. Read session cookie.
2. Find session record.
3. Require `status = ACTIVE`.
4. Require `expiresAt > now`.
5. Load user.
6. Require `user.status = ACTIVE`.
7. Require `user.role = ADMIN`.
8. Return request context.

Logout:

1. Resolve current session if possible.
2. Mark current session `REVOKED`.
3. Set `revokedAt`.
4. Clear session cookie.
5. Write audit event.

---

## Cookie rules

Cookie should be:

```txt
HttpOnly: true
Secure: true in production HTTPS
SameSite: Lax or Strict
Path: /
Expires/Max-Age aligned with AuthSession.expiresAt
```

Do not store session secrets in localStorage.

---

## Login failure behavior

Use a generic response for all credential failures:

```json
{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password."
  }
}
```

Do not reveal:

- whether the email exists
- whether the password was wrong
- whether the account is disabled

Still write appropriate internal audit details in `AuthAuditEvent.detailsJson` without leaking them to the client.

---

## Rate limiting

Add rate limiting to `POST /api/auth/login`.

Minimum acceptable policy:

- Limit by IP.
- Limit by normalized email where feasible.
- Return a generic error or `429` after threshold.
- Avoid revealing whether email exists.

Example thresholds may be adapted to product needs:

- 5 attempts per minute per IP/email combination.
- Temporary cooldown after repeated failures.

---

## Audit events

Write audit events for:

- login success
- login failure
- logout
- explicit session revocation if implemented separately

Audit input should include when available:

```ts
type AuthAuditInput = {
  userId?: string | null;
  eventType: 'LOGIN_SUCCEEDED' | 'LOGIN_FAILED' | 'LOGOUT' | 'SESSION_REVOKED';
  emailTried?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  detailsJson?: Record<string, unknown> | null;
};
```

Never put plaintext passwords in audit logs.

---

## CSRF guidance

Because Phase 1 uses cookie-based auth, ensure state-changing protected requests have CSRF protection appropriate to the framework.

Acceptable strategies include:

- framework-native CSRF protection
- SameSite cookie plus origin/referer checks for unsafe methods
- synchronizer token or double-submit token if the stack already uses it

At minimum, do not leave cookie-authenticated mutation endpoints broadly vulnerable.

---

## Security acceptance checklist

- [ ] Password is stored as a hash.
- [ ] Plaintext seed is not persisted.
- [ ] Login failure message is generic.
- [ ] Login is rate limited.
- [ ] Sessions are server-side revocable.
- [ ] Session cookie is HTTP-only.
- [ ] Production cookie is secure.
- [ ] Logout revokes current session.
- [ ] Expired session cannot authorize.
- [ ] Revoked session cannot authorize.
- [ ] Disabled user cannot authorize.
- [ ] Audit events are written.
- [ ] No tenant/client/operator role drift was introduced.
