Below is a practical **as-built E2E operating checklist** for the current system, assuming all 30 build steps were implemented as planned.

---

# 1. System shape at a glance

## Runtime components

Your current system should operate as **one deployed web console + three backend runtimes + shared infra**:

### Frontend

* `@repo/web-console`
* route surfaces:

  * `/admin`
  * `/operator`
  * `/client`
  * `/login`

### Backend services

* **API service**

  * main synchronous backend
  * auth
  * CRUD / read APIs
  * SendGrid webhook ingestion
  * internal orchestration endpoints
* **Worker service**

  * processes queued async jobs
  * sequence sends
  * reply processing
  * report generation
  * notification jobs
* **Scheduler service**

  * finds due work
  * enqueues send jobs
  * enqueues weekly report jobs
  * runs maintenance jobs

### Shared infra

* PostgreSQL
* Redis
* object storage
* SendGrid
* optional Telegram alerts

---

# 2. Environment and dependency checklist

## Required env categories

Before the system can operate, these should be present and valid:

### Core runtime

* `NODE_ENV`
* `APP_ENV`

### API / web

* `API_PORT`
* `NEXT_PUBLIC_API_BASE_URL`

### Data / queue

* `DATABASE_URL`
* `REDIS_URL`

### Object storage

* `S3_ENDPOINT`
* `S3_REGION`
* `S3_ACCESS_KEY`
* `S3_SECRET_KEY`
* `S3_BUCKET`
* `S3_FORCE_PATH_STYLE`

### SendGrid

* `SENDGRID_API_KEY`
* `SENDGRID_EVENT_WEBHOOK_SIGNING_PUBLIC_KEY`
* `SENDGRID_PARSE_WEBHOOK_TOKEN`

### Alerts

* `TELEGRAM_BOT_TOKEN`
* `TELEGRAM_ALERT_CHAT_ID`

## Required dependencies/services must be healthy

* database reachable
* Redis reachable
* object storage reachable
* SendGrid credentials/config present if outbound is enabled
* worker process alive
* scheduler process alive

---

# 3. Startup / preflight sequence

This is the expected runtime order.

## Step 1 — Infrastructure comes up

* PostgreSQL starts
* Redis starts
* object storage starts

## Step 2 — API starts

* loads env
* connects to DB
* health endpoint becomes available
* auth routes available
* domain APIs available
* webhook endpoints available

## Step 3 — Worker starts

* connects to Redis
* registers job processors
* begins consuming queues

## Step 4 — Scheduler starts

* connects to Redis
* registers cron/timed jobs
* begins enqueuing due work

## Step 5 — Web console starts

* `/login` available
* protected routes guarded
* health banner / system status available where implemented

## Step 6 — Preflight / runtime check

From UI or operator SOP, confirm:

* API health ok
* worker alive
* scheduler alive
* DB ok
* Redis ok
* object storage ok
* SendGrid config present if required
* recent timeline/events visible

---

# 4. Auth / session / middleware behavior

## Login behavior

### Frontend

* user lands on `/login`
* submits email + password
* login calls API auth endpoint
* token + claims stored in localStorage
* session provider hydrates user session

### Backend

* validates credentials
* returns JWT + claims
* claims include role and user type
* client users include `clientId` if applicable

## Session behavior

* session persists in localStorage
* explicit logout clears session
* any 401 from protected API calls:

  * clears local session
  * redirects to `/login`

## Middleware / route access

### `/admin`

Allowed:

* `ADMIN`
* `OPERATOR`

### `/operator`

Allowed:

* `ADMIN`
* `OPERATOR`

### `/client`

Allowed:

* `CLIENT`

### Expected behavior

* unauthorized users redirected away immediately
* protected layout guards also enforce surface access
* role mismatches should not rely only on UI hiding

---

# 5. Frontend / UI operating model

## Single web console

The system should now behave as **one consolidated Next app** with surface namespaces:

### Admin surface

Purpose:

* configure and control system/admin workflows

Core areas should include:

* offers
* campaigns
* launch checks
* sending identities
* playbooks/templates/presets (read-focused)
* system health / preflight
* ingestion control plane
* contacts/accounts/qualification/lead-pool visibility

### Operator surface

Purpose:

* run day-to-day outbound operations

Core areas should include:

* reply SLA queue
* reply queue
* thread detail
* takeover
* manual send
* handoff lifecycle
* suppression actions
* ingestion exceptions/review
* contacts/accounts/qualification/lead-pool
* runtime/system status

### Client surface

Purpose:

* client-facing visibility

Core areas should include:

* campaign overview
* weekly reports list
* report detail
* CSV export
* handoff timeline/log
* limited observability / status surfaces if included

---

# 6. Backend domain checklist

These are the major functional modules that should now be operational.

## Core admin/config domains

* playbooks
* playbook versions
* templates
* sequence presets
* benchmark profiles
* offers
* offer readiness reviews
* clients
* client profiles
* sending identities
* campaigns
* campaign evaluation windows
* campaign copy reviews

## Candidate ingestion / qualification domains

* accounts
* contacts
* lead qualification
* lead-pool
* account source ingestion
* contact discovery/enrichment
* LLM assist
* exception review
* sendability gating

## Outbound execution domains

* sequence enrollments
* messages
* threads
* replies
* reply SLA
* handoffs
* suppressions

## Ops / audit domains

* event ledger
* weekly reports
* health / observability timeline
* alerts

---

# 7. Candidate ingestion: E2E operation

This is how the ingestion pipeline should now work end-to-end.

## Step 1 — Admin/operator defines campaign context

Required inputs:

* client
* client profile
* offer
* ICP
* geography
* playbook version
* sequence preset
* handoff type
* personalization mode

## Step 2 — Account sourcing runs

Using:

* primary structured account sources
* secondary registries/directories where relevant

Result:

* candidate accounts are produced

## Step 3 — Account normalization/canonicalization

System should:

* normalize company/account identity
* dedupe by domain/name/location
* attach provenance
* score fit
* assign candidate/import status

Status behavior:

* dry run successful candidates → `VALIDATED`
* non-dry successful candidates → `IMPORTED`

Access:

* ingestion endpoints are operator-only

## Step 4 — Contact discovery/enrichment runs

System should:

* find contacts for qualified accounts
* classify role
* validate contact/account linkage
* verify send-critical fields
* assign candidate state

## Step 5 — Exception review handles uncertain cases

When confidence/gates fail:

* candidate goes to `REVIEW_REQUIRED`

Operator/admin should be able to:

* review candidate
* approve
* reject/disqualify

Approve behavior:

* attempt canonical contact upsert
* if all required gates pass:

  * upsert Contact
  * `sendableStatus = SENDABLE`
* if gates still fail:

  * remain `REVIEW_REQUIRED`
  * explicit blocking reason shown

## Step 6 — LLM assist runs only as assist

LLM should only produce:

* role classification assist
* ICP fit scoring assist
* account/contact summary
* personalization notes

LLM should **not** be sole source of truth for send-critical fields.

Single-candidate execution is the first-pass control mode:

* queue list
* detail view
* run action
* rerun if supported
* provenance/evidence visible

## Step 7 — Candidate becomes sendable

A contact should only become sendable when:

* required fields exist
* provenance exists
* dedupe passed
* suppression passed
* qualification passed
* confidence thresholds passed

---

# 8. Campaign creation and launch: E2E operation

## Step 1 — Offer is created

Admin creates offer with:

* target outcome
* mechanism
* differentiator
* CTA
* timeframe if applicable

## Step 2 — Offer readiness review

System/admin validates:

* specific outcome
* mechanism
* differentiator
* CTA quality
* cold relevance

Offer must be approved before launch.

## Step 3 — Campaign is created

Campaign must bind:

* one client
* one client profile
* one playbook version
* one offer
* one sequence preset
* one ICP
* one geography scope
* one handoff type

## Step 4 — Launch checks run

Campaign cannot move to approved/active until checks pass:

* offer approved
* ICP narrow enough
* copy QA acceptable
* sending identity valid
* scheduling window configured
* sequence preset selected

## Step 5 — Evaluation/freeze window starts

Once launched:

* campaign enters evaluation window
* major edits blocked or require explicit override
* freeze/override controls available
* state visible in admin

---

# 9. Outbound sending: E2E operation

## Step 1 — Sendable contacts are enrolled

A valid sequence enrollment should exist with:

* campaign
* contact
* sending identity
* current step
* allowed send days
* recipient timezone
* next send time

## Step 2 — Scheduler finds due work

Scheduler should:

* scan for due sequence work
* enqueue jobs into Redis

## Step 3 — Worker processes send jobs

Worker should:

* re-check send eligibility
* render message
* send via SendGrid
* log event
* update message + enrollment state

## Step 4 — SendGrid event webhook updates status

API receives events such as:

* delivered
* bounced
* complaint-related signal if modeled

System should:

* write event ledger entries
* update message status
* trigger safety rules if needed

## Step 5 — Campaign safety triggers

If bounce spike / complaint spike thresholds are hit:

* campaign auto-pauses
* event written
* operator/admin UI reflects it
* alert may fire
* business flow continues even if alert fails

---

# 10. Reply handling and operator loop: E2E operation

This is one of the most important closed loops.

## Step 1 — Reply arrives

SendGrid inbound parse hits API.

System should:

* create inbound message
* attach to thread
* classify initial reply
* stop future automated sends for that contact/thread
* create reply record
* start reply SLA if required

## Step 2 — Thread moves into operator control

Expected state:

* thread exits automated progression
* enters review/human-owned path
* appears in operator reply/SLA queue

## Step 3 — Reply queue shows work

Operator UI should show:

* priority
* dueAt
* thread/contact/account context
* reply classification
* SLA state

Queue sort should prioritize:

* priority first
* dueAt second

## Step 4 — Operator opens thread detail

Should see:

* message history
* account/contact context
* qualification context
* suppression state
* evidence/timeline
* manual actions

## Step 5 — Operator takes over

Operator can:

* send manual reply
* create handoff
* create/clear suppression
* close thread appropriately

Manual reply sending identity should resolve:

1. thread enrollment identity
2. campaign default identity
3. reject if unresolved

## Step 6 — Reply SLA updates

If responded in time:

* SLA marked resolved
  If not:
* SLA marked breached
* visible in queue and evidence timeline

---

# 11. Handoff flow: E2E operation

## Step 1 — Operator logs handoff

Handoff is still manual-first in V1.

Should capture:

* handoff type
* scheduled status
* qualification status
* notes
* account/contact/thread linkage

## Step 2 — Handoff state evolves

Expected states:

* proposed
* scheduled
* held
* disqualified
* no_show
* canceled
* closed_no_action

## Step 3 — Handoff visible in UI

* operator sees lifecycle in thread detail / handoff views
* client sees handoff log/timeline as appropriate
* reports include handoff summaries

---

# 12. Suppression flow: E2E operation

## Step 1 — Operator can suppress from thread context

Should support:

* create suppression
* choose scope
* choose reason

## Step 2 — Operator can clear suppression from thread context

Should support:

* clear relevant suppression
* update visible state immediately

## Step 3 — Eligibility state updates

After create/clear:

* contact/account/thread eligibility should reflect immediately
* queue/sendability views should update accordingly

---

# 13. Reporting flow: E2E operation

## Step 1 — Scheduler enqueues weekly reports

Based on client timezone and weekly window:

* Monday–Sunday
* client timezone

## Step 2 — Worker generates report

Should:

* aggregate report data
* produce summary snapshot
* produce CSV artifact
* persist report metadata
* write event evidence

## Step 3 — Client portal shows reports

Client should see:

* reports list
* report detail
* metadata preview
* CSV download action

CSV should be:

* download-only
* not full inline raw CSV

---

# 14. Health / preflight / observability: E2E operation

## Runtime health

Health endpoint should confirm:

* DB
* Redis
* object storage

UI should show:

* current health status
* degraded state when present

## Preflight

Current expectation:

* operational preflight is surfaced via runtime operations/preflight UI
* history may be event-ledger-backed
* checks may include:

  * API health
  * worker alive
  * scheduler alive
  * required env/config present
  * SendGrid config presence
  * object store reachable
  * queue readiness

## Timeline / evidence

UI should be able to show:

* generic timeline from event ledger
* event IDs
* request/job IDs when available
* action/result evidence
* mutation outcomes
* recent failures

## Alerts

Telegram alerts should:

* attempt delivery
* fail open
* never block core business flow

---

# 15. Middleware and UX checklist

## Middleware should enforce

* unauthenticated users redirected to `/login`
* wrong-surface access blocked early
* route prefix protection by role

## UX states every major screen should support

* loading
* empty
* success
* error
* retry path
* field-level validation
* server validation rendering
* no duplicate-submit behavior
* action evidence after mutation

## Critical pages that should not be shell-only anymore

### Admin

* offers
* campaigns
* identities
* preflight/system
* ingestion

### Operator

* reply queue
* thread detail
* handoff lifecycle
* qualification review
* contacts/accounts/lead-pool
* ingestion exceptions

### Client

* reports
* campaign overview
* handoff timeline/log

---

# 16. APIs: what should now be live and meaningful

You should now expect working API coverage for:

## Auth

* login
* current principal/session bootstrap if implemented
* protected route access

## Health / ops

* health
* timeline/evidence
* preflight execution/history if implemented in Step 25

## Admin/config

* offers
* readiness reviews
* campaigns
* campaign launch checks
* evaluation windows
* copy reviews
* sending identities
* playbook/template/preset read APIs

## Ingestion/data ops

* accounts import/upsert/list/detail
* contacts import/upsert/list/detail
* lead qualification list/detail/review
* lead-pool list/detail/snapshots
* account-source ingestion
* contact-discovery review
* LLM assist run endpoints
* ingestion run/candidate/exception/sendable APIs

## Outbound/reply ops

* sequence enrollment
* thread detail
* reply queue
* reply SLA queue
* manual send
* handoff APIs
* suppression APIs

## Reporting

* reports list/detail
* CSV export

---

# 17. Daily operator checklist

This is how an operator should use the current system day to day.

## Start of day

* check runtime/system health
* confirm no paused campaigns due to infra issues
* check reply SLA queue
* check ingestion exceptions / review_required queue
* check qualification review queue

## During day

* respond to replies
* take over threads
* send manual replies
* schedule/log handoffs
* apply or clear suppressions
* review sendability blockers
* inspect lead-pool warnings if campaigns look exhausted

## End of day

* verify no stale SLA breaches remain unexplained
* verify critical handoffs logged
* verify paused campaigns are explained/documented
* verify key ingestion exceptions resolved or triaged

---

# 18. Daily admin checklist

## Admin should be able to:

* review system health/preflight
* review paused/failed campaigns
* review sending identity state
* approve/update offers
* approve/review launch readiness
* review campaign freeze overrides
* monitor ingestion program health
* inspect event timeline for failures

---

# 19. Client-facing checklist

A client should be able to:

* log in
* access only `/client`
* view campaign summaries
* view weekly reports
* download CSV exports
* view handoff log/timeline
* understand current state without needing backend access

---

# 20. Blocking gates that should pass before trusting the system

At minimum, the current build should reliably support:

## Core auth

* login works
* session persists
* 401 clears session and redirects

## Core async

* sequence-enrollment worker processing passes
* weekly report generation passes

## Core operator loop

* reply arrives
* queue visible
* takeover works
* manual send works
* SLA updates
* handoff logging works

## Core data ops

* account/account-candidate ingestion works
* contact discovery works
* qualification review works
* sendability state is explainable

## Core observability

* health endpoint works
* timeline endpoint works
* UI shows evidence/status
* alerts do not block core flows

---

# 21. Quick “done means working” summary

Your current E2E system should now behave like this:

1. **Admin** can configure offers, campaigns, identities, and approve launch readiness.
2. **Ingestion** can discover accounts, enrich contacts, score with LLM assist, and route exceptions to review.
3. **Qualified/sendable contacts** can be enrolled into campaigns.
4. **Scheduler + worker** execute outbound sends safely.
5. **SendGrid webhooks** update delivery/reply state.
6. **Replies** stop automation and land in the operator SLA queue.
7. **Operator** can take over, reply manually, log handoffs, and manage suppressions.
8. **Reports** are generated weekly and exported to clients.
9. **Health, timelines, and evidence** make the whole system auditable and operable from the console.
10. **Client** has a usable, restricted visibility surface.

If you want, I can turn this into a **compressed go-live checklist** or a **table of expected screens, routes, APIs, and success conditions**.
