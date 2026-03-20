# @repo/web-console

Canonical V1 frontend for the Agency Outbound System.

## Route namespaces
- `/admin/*`
- `/operator/*`
- `/client/*`

## Auth/guard model
- Shared JWT bootstrap in one app shell.
- Practical ops access policy:
  - operator tokens can access `/admin` and `/operator`
  - client tokens can access `/client` only

## Notes
- Legacy apps remain in repo for transition only.
- New frontend work should target this package.
