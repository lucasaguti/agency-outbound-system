# Desired State Canon — v1.5 Product Architecture

## Purpose

This document is the **top-level desired-state source of truth** for the system’s v1.5 architecture.

It exists to answer, in one place:

- what the system is supposed to be
- what the primary product types are
- what the campaign types are
- what the readiness model is
- what sandbox authority is
- what client-layer boundaries are
- what is optional vs required
- what must remain true even during rollout

This document should be used as the primary reference for:
- read-only AI architecture audits
- drift detection
- implementation planning
- verifier design
- rollout governance

When current code, docs, or UI behavior disagree with this document, this document is the **desired-state truth** unless a newer explicitly approved canon supersedes it.

---

## 1) What the system is supposed to be

The system is a **dual-use outbound campaign orchestrator** that supports both:

- organizations sending on their own behalf
- agencies sending on their own behalf and on behalf of clients

The system is designed to preserve a full operating engine under the surface, including:

- playbooks
- playbook versions
- sequence presets
- templates and template coverage
- offers and offer readiness
- advanced review gates
- policy thresholds
- audit evidence

The system should be:

- **simple by default**
- **advanced when needed**
- **governed when policy requires it**

The operating engine remains rich and reusable, but default UX should expose only the minimum launch contract unless stronger governance is needed.

---

## 2) Primary product types

The system has exactly **two primary product types**:

### A. Business Account
An organization operating on its own behalf.

#### Characteristics
- can run business campaigns only
- no client-management layer exposed
- no client portal as part of the business account experience
- no weekly client summary layer by default
- uses the same underlying orchestration engine as agency accounts

### B. Agency Account
An organization that can operate both on its own behalf and on behalf of others.

#### Characteristics
- can run business campaigns for itself
- can run agency campaigns for clients
- retains client entities
- retains client portals
- retains weekly summaries
- retains client-scoped governance and reporting

#### Intended use pattern
- agency uses **business campaigns** to find its own clients
- agency uses **agency campaigns** to run campaigns for those clients

---

## 3) Campaign types

The system has exactly **two campaign types**:

### A. Business Campaign
A campaign run on behalf of the account owner organization.

#### Available to
- Business Accounts
- Agency Accounts

#### Characteristics
- no client binding required
- simplified launch setup
- uses the same orchestration engine underneath
- playbooks, versions, presets, and offers are defaulted and hidden unless expanded
- intended to feel minimal-input by default

#### Ideal uses
- self-operated outbound for a business account
- self-prospecting outbound for an agency account

### B. Agency Campaign
A campaign run on behalf of a client.

#### Available to
- Agency Accounts only

#### Characteristics
- requires client context
- supports client-facing portal/reporting/weekly summaries
- preserves the stronger client-governance model
- exposes more advanced controls and governance by default

#### Ideal use
- managed outbound for clients

---

## 4) Allowed account-type × campaign-type combinations

These combinations are the desired-state rules:

- **Business Account → Business Campaign only**
- **Agency Account → Business Campaign or Agency Campaign**

These rules must be enforced consistently across:
- schema and persistence
- policy layer
- auth/request context
- service invariants
- API contracts
- UI create/edit flows
- reporting and portal visibility
- worker/runtime scope

---

## 5) Client-layer boundaries

The client layer is an **agency-only product layer** in v1.5.

### Client entities
- client entities remain available for agency mode
- client entities are not exposed as part of business-account workflow

### Client portals
- client portals remain available for agency campaigns
- client portal behavior is retained for agency/client contexts
- business contexts should not route into or expose client-portal surfaces by default

### Weekly summaries
- weekly summaries remain available for agency campaigns
- weekly summaries remain client-contextual
- business accounts do not get weekly client-summary behavior by default

### Reporting boundaries
#### Business Campaign
- standard campaign reporting
- no client portal
- no weekly client summary

#### Agency Campaign
- campaign reporting
- client portal
- weekly summaries
- client-scoped review/status visibility

### Full client accounts
v1.5 does **not** treat client accounts as a full third primary product type.

Clients may still receive:
- portals
- weekly summaries
- selective reporting views

But clients are not a broad first-class main-product persona in v1.5 unless intentionally added later.

---

## 6) Campaign-context rules

These rules must remain true:

### Business Campaign
- `clientId = null`
- business-owned identity/reporting/runtime context
- no client-layer dependency is required for normal business-campaign operation

### Agency Campaign
- `clientId != null`
- client portal/reporting/weekly-summary context enabled
- client-layer governance is available and may be more visible or stricter

---

## 7) Operating component model

These remain first-class underlying operating components for **both** campaign types:

- Playbook
- Playbook Version
- Sequence Preset
- Templates / Template Coverage
- Offer / Offer Readiness
- Advanced Review Gates
- Policy Thresholds
- Audit Evidence

### In Business Campaigns
These components are:
- preselected by defaults
- tucked into advanced configuration
- included in **Tier 2 Optional Checks**
- still available for inspection and override where permitted

### In Agency Campaigns
These components are:
- more visible
- more configurable
- more likely to be promoted into launch requirements by campaign policy
- more directly tied to client governance

The engine stays the same; the default exposure changes by campaign type.

---

## 8) Readiness model

The readiness model is a **2-tier launch-check model**.

### Tier 1 — Required Checks
These are the only checks that block launch by default.

They answer:

**Can this campaign safely and validly execute?**

The required groups are:

- `lead_readiness`
- `message_readiness`
- `delivery_readiness`
- `launch_authority_readiness`

#### Lead Readiness
The campaign has an executable lead substrate.

Typical underlying signals may include:
- contacts available via allowed source
- provenance complete
- sendability threshold met
- quality/confidence threshold met
- suppression/duplicate checks passed
- materialization complete if needed

#### Message Readiness
The campaign has a usable outbound message path.

Typical underlying signals may include:
- at least one usable template/composition path
- composition mode inputs are valid
- composer policy/config can execute
- fallback path available if required

#### Delivery Readiness
The campaign has a valid sending channel.

Typical underlying signals may include:
- sending identity ready
- provider/DNS/provider-auth readiness where required
- campaign or client send controls configured
- timing/send-window governance available

#### Launch Authority Readiness
The campaign is in a valid state for launch.

Typical underlying signals may include:
- launch checks run
- required review/policy outcomes satisfied
- campaign lifecycle can move forward

### Tier 2 — Optional Checks
These are visible and reviewable, but do **not** block launch by default unless campaign policy promotes them.

The optional groups are:

- `strategy_governance`
- `copy_governance`
- `playbook_governance`
- `preset_governance`
- `offer_governance`
- `optimization_signals`

---

## 9) What is required vs optional

### Required by default
These are required by default across the system:

- Lead Readiness
- Message Readiness
- Delivery Readiness
- Launch Authority Readiness

### Optional by default
These start optional by default unless campaign policy promotes them:

- explicit offer readiness
- approved playbook version
- approved sequence preset
- copy review status
- advanced review gates
- template coverage completeness beyond minimum viable execution
- optimization/economics signals

### Business Campaign default posture
Business campaigns should treat these governance-heavy items as optional by default and defaulted behind the scenes.

### Agency Campaign default posture
Agency campaigns should expose these more visibly and allow campaign policy to promote them more often.

---

## 10) Promotion model

Optional checks are promoted to required by **campaign policy**, not by account policy.

This means:
- a Business Campaign can remain minimal by default
- an Agency Account can run:
  - a lightweight Business Campaign for itself
  - a stricter Agency Campaign for a client
- the same agency account can have campaigns with different rigor levels depending on campaign policy

### Example policy profiles
#### Minimal Launch Policy
Good for:
- business campaigns
- agency self-prospecting business campaigns

Required:
- Lead readiness
- Message readiness
- Delivery readiness
- Launch authority readiness

Optional:
- explicit offer readiness
- approved playbook version
- approved sequence preset
- copy review
- advanced review gates

#### Governed Client Launch Policy
Good for:
- agency campaigns

May promote to required:
- explicit offer readiness
- approved playbook version
- approved sequence preset
- copy review
- advanced review gates
- stricter policy thresholds

---

## 11) Launch workspace UX model

The launch workspace is the main orchestration surface.

### Top section: Required
It should show exactly four top-level required cards:

- Lead Readiness
- Message Readiness
- Delivery Readiness
- Launch Authority Readiness

Each required card should show:
- status
- one-line reason
- one next action
- expandable evidence

### Middle section: Optional
Optional checks should:
- be clearly separated visually from required
- use softer language/treatment
- remain reviewable
- be collapsible by default for Business Campaigns
- be more visible by default for Agency Campaigns
- show promoted-to-required state explicitly when applicable

### Business Campaign UX
Should emphasize:
- target audience
- message/offer
- sending identity
- schedule/send rules
- required readiness
- optional checks collapsed or de-emphasized by default
- minimal-input launch flow

### Agency Campaign UX
Should emphasize:
- client context
- target audience
- message/offer
- sending identity
- schedule/send rules
- required readiness
- more visible optional governance
- stronger governance visibility where policy requires it

---

## 12) Business-campaign defaulting behavior

Business campaigns should auto-bind defaults for:

- default playbook
- default playbook version
- default preset
- default template bundle or template path
- default offer or message strategy object

These should:
- remain part of the underlying engine
- remain visible in audit/provenance context
- not be required as primary setup inputs
- be inspectable and overrideable via advanced controls where permitted

This is how the system becomes simpler without deleting the deeper operating model.

---

## 13) Sandbox authority

Sandbox remains:

- advisory only
- no-dispatch
- separate from lifecycle authority

Sandbox is available in **both campaign types**, but it does not replace launch checks or lifecycle transitions.

### Business Campaign sandbox
Typical use:
- quick self-review
- lead/copy/system trace validation
- launch rehearsal

### Agency Campaign sandbox
Typical use:
- client-facing internal QA
- lead/copy/system trace validation
- prelaunch signoff support

### Non-negotiable sandbox rules
Sandbox may:
- run rehearsal checks
- prepare sandbox-scoped artifacts and evidence
- support advisory signoff

Sandbox may **not**:
- grant launch authority
- replace approval/activation
- imply lifecycle completion
- dispatch live sends

Launch authority remains in live lifecycle checks and transitions only.

---

## 14) Lead materialization role

Lead materialization remains part of the engine and belongs inside **Lead Readiness**.

### Required posture
Lead readiness remains Tier 1 required.

That means the system must preserve:
- executable lead substrate requirements
- provenance/sendability/quality trust boundaries
- suppression/duplicate protections
- launch authority tied to safe execution readiness

### UX posture
The launch UX should present lead readiness as:
- Ready
- Blocked
- Needs review

with evidence expandable beneath it.

How the system arrived at lead readiness does not always need to be foregrounded unless the user expands details.

---

## 15) What must remain true even during rollout

The following are rollout-safe invariants and must remain true even while compatibility layers exist.

### Product and tenancy invariants
1. The primary product types are **Business Account** and **Agency Account** only.
2. The campaign types are **Business Campaign** and **Agency Campaign** only.
3. Business Account → Business Campaign only.
4. Agency Account → Business Campaign or Agency Campaign.
5. Business Campaign must not require client-layer assumptions.
6. Agency Campaign must preserve client-context requirements and capabilities.

### Client-layer invariants
7. Client entities, client portals, and weekly summaries remain agency-only.
8. Business accounts do not expose a client layer by default.
9. Full client accounts are not a primary v1.5 product type.

### Readiness invariants
10. Grouped required/optional readiness is canonical.
11. Required readiness remains the main launch-blocking surface.
12. Optional checks are promoted to required by **campaign policy**, not account policy.
13. Lead readiness remains required.
14. Safety and continuity controls must remain required regardless of lane or campaign type.

### Sandbox invariants
15. Sandbox is advisory only.
16. Sandbox is no-dispatch.
17. Sandbox does not replace launch checks.
18. Sandbox does not replace approve/activate authority.

### Engine invariants
19. Playbooks, versions, presets, templates, offers, review gates, thresholds, and audit evidence remain part of the underlying engine.
20. Business simplicity must be achieved by **defaulting and hiding complexity**, not by deleting core operating models.

### Rollout invariants
21. Compatibility layers are transitional, not the desired end state.
22. New behavior must converge toward the grouped, policy-driven v1.5 model.
23. Drift in code, UI, docs, or fallback logic should be treated as implementation lag, not as desired-state truth.
24. Read-only AI audits should compare observed implementation against this canon first, then against the currently approved tranche plan.

---

## 16) How to use this document

### For read-only AI audits
Use this document as the **desired-state source of truth**.

The agent should treat:
- this document as desired-state truth
- current approved tranche plans as near-term subsystem truth
- current code as observed implementation only

### For implementation planning
Use this document to:
- define target invariants
- evaluate architectural drift
- resolve contradictory legacy assumptions
- prioritize seam-based refactors instead of broad rewrites

### For governance
When rollout behavior diverges from this canon:
- document the exception explicitly
- describe whether it is temporary compatibility or an intentional architecture change
- do not silently allow legacy behavior to redefine the target state

---

## 17) Canon status

This document is intended to be the **top-level v1.5 desired-state canon** until explicitly superseded by a newer approved architecture canon.
