# Taco Loco — Current Authoritative Project State
Updated: 2026-12-29
Mode: DELIVERY
Phase: IMPLEMENT / VALIDATE
Status: MVP_PILOT_BLOCKED
Active contract: Staging acceptance (#4, #12, #47, #62, #93)
Brand visual candidate: `23c1a6622f0b91d3a0ca2a95b0585a01acaef27c` (historical validated baseline)
Execution HEAD: resolve dynamically with `git rev-parse HEAD`.
Code and QA candidate: `5d721608fd8d6a5aa510c14ede2bd76c17da0309`
Frozen source: `sjo1848/taco-loco-foodtrack@a9a9e2c1c70d2a654f7d6b181bf2b18778b49f48`
Production: `NOT_AUTHORIZED`

## Storefront · 2026-12-29

- [PR #126](https://github.com/sjo1848/taco-loco/pull/126) is integrated. Staging serves `5d72160` at 100%. [Visual regression, release checks and rollback](docs/evidence/TL-STAGING-5D72160-2026-12-29.md).
- GitHub quality passed. Automatic Workers Builds failed. Read-only checks passed after transient asset 404s on activation. The cause is unconfirmed. Human acceptance and operational gates remain open.

## Previous staging release · 2026-12-29

- [PR #124](https://github.com/sjo1848/taco-loco/pull/124) is integrated. Staging previously served `6e9246f` at 100%. [Verification, initial script 404 and rollback](docs/evidence/TL-STAGING-6E9246F-2026-12-29.md).
- GitHub quality passed on the same tree. The automatic Cloudflare preview failed. The verified Wrangler package was activated on staging only.
- Physical WhatsApp return, operator acceptance, Google account isolation, historical 5xx, sustained load and pilot sign-off remain open. The entries below refer to earlier releases.

## Stabilization · 2026-12-28

- PRs #113 through #121 and #123 are integrated on `rework/tl-order-tracking-return-p0`. The live staging app is `a5a74b7960955b192959d5f2657009bed7f4a03e`. Main retains its own DICS workflows.
- Staging runs Worker `b1c43608-901e-4985-b415-6aa38f1fa3a2` at 100% in deployment `97015685-a040-4f2e-976e-48d37ec42ee1`. [Staging verification and rollback](docs/evidence/TL-STAGING-A5A74B7-2026-12-28.md).
- Two independent temporary operators completed a synthetic pickup test on c668f78 in staging, including SSE replay and revocation. Both users are inactive with zero sessions. The test order is cancelled. The newer duplicate Papas fritas listing is unpublished.
- Order displays use 24-hour Argentina time. GitHub quality passed for #121 and #123. Automatic Workers Builds failed. Provider diagnostics, sustained load, historical 5xx, real Google sessions, physical WhatsApp, operator UX and business acceptance remain open. Use the [staging preflight](docs/operations/TL-STAGING-PREFLIGHT.md) before the supervised pilot.
- The dated entries below describe earlier candidates. Their acceptance results apply only to those versions.

## Issue #47 — S6–S8 staging release candidate — 2026-11-06

- Execution HEAD: `185e3716cf322511d441d3c16c651c0309db09cd` (governance/evidence).
- Application candidate deployed: `8cbbc0170edaac69eddeb6d211039bb73eabd2ef`.
- Staging: `taco-loco-staging-20260913`, version `b8b8629c-e83e-4359-8b0d-777b57372bee`.
- S6/S7/S8 classification: `READY_FOR_SINGLE_HUMAN_FINAL_TEST_WITH_EXTERNAL_GATES`.
- Real staging operator lifecycle and public tracking passed; physical WhatsApp send/return remains an external gate.
- Real Google customer session, logout, re-login, favorite, saved address and DELIVERY address selection passed in staging; a second independent real Google account was not available for a two-account comparison.
- D1 read-only info, Time Travel bookmark and local recovery drill passed. Remote restore was not executed.
- Evidence: `docs/evidence/TL-ISSUE-47-S6-S8-STAGING-2026-11-06.md`; review: `docs/reviews/TL-ISSUE-47-CONSOLIDATED-REVIEW-2026-11-06.md`.
- Production remains `NOT_AUTHORIZED`.

## UX/UI roadmap — 2026-11-02

- Canonical tracker: GitHub Issue #19 with children #20, #21, #22, #23 and #24.
- Composition branch: `integration/tl-ux-roadmap-20261102`; resolve the exact HEAD dynamically.
- Draft source PRs: #25 menu/checkout, #26 admin operations, #27 account/tracking. The approved brand baseline from #21 is reused; no duplicate implementation was introduced.
- Local QA: typecheck, 30 files/101 tests and `build:vinext` PASS. Source PR CI is green.
- Evidence: `docs/evidence/TL-UX-ROADMAP-QA-2026-11-02.md`.
- Independent Critic and Integration Review: `PASS_WITH_CONDITIONS`; conditions are human visual acceptance, physical WhatsApp validation and staging authorization.
- No business logic, persistence, payment, authentication, infrastructure or production resources changed.

## Final roadmap composition — 2026-11-02

- Branch: `integration/tl-roadmap-final-20261102`; verified common ancestor `5d422c7fb731144971293ebce3446f7c5bb6d5ca`.
- PR #18 functional roadmap and PR #28 UX/UI composition are integrated locally without merging remote PRs. Exact technical candidate: `2fcb3931b567afca7d0cd470cfc159d0dc67e6b`.
- Material regressions corrected: manual order notes survive persistence; manual-order JSON safely serializes BigInt; D1 payment reporting is idempotent and allocates a non-null global event sequence only for the winning update.
- QA: 32 files/107 tests, typecheck, tracked-source lint and `build:vinext` PASS. Isolated SQLite/D1 regression proof PASS. Fresh browser inspection covered menu/checkout/account at 360, 390, 430, 768 and 1440 px.
- Evidence: `docs/evidence/TL-ROADMAP-FINAL-COMPOSITION-2026-11-02.md`; review: `docs/reviews/TL-ROADMAP-FINAL-COMPOSITION-review-2026-11-02.md`.
- Current boundary: local candidate ready for CI/independent review and staging authorization. Physical WhatsApp validation and human visual acceptance remain pending. Production remains `NOT_AUTHORIZED`.

## Final QA closure — 2026-11-02

- Technical candidate `1b568a91d0c7f32bdb1b7cf53073265af876edce` adds the audited `fflate` override (`0.7.5`) and passes the full QA rerun. Final execution HEAD after evidence synchronization: `1cc5ae4aee7ada47f5a0efe3765088eddaac1a53`.
- Fresh Playwright captures are preserved in `output/playwright/final-qa/` for required viewports and effective menu/checkout/account/tracking/admin surfaces.
- D1 local isolated migrations 0006/0007 and the manual-notes/payment-sequence regression proof pass. Production audit reports zero vulnerabilities.
- Classification: `READY_FOR_STAGING_AUTHORIZATION`; staging remains unexecuted and production remains `NOT_AUTHORIZED`.

## MVP operational audit — 2026-11-01

- Read-only staging smoke: health/menu/static asset PASS; anonymous customer session/history boundaries and invalid tracking 401/404 PASS.
- Operational audit evidence: `docs/evidence/TL-MVP-OPERATIONS-AUDIT-2026-11-01.md`.
- Pilot blockers: physical WhatsApp return validation pending; remote restore remains untested and account-specific retention is UNKNOWN.
- Read-only D1 `info --json` and Time Travel bookmark checks succeeded after an intermittent provider error 10000; no remote write occurred.
- Local export/import recovery drill passed. Versioned secret-free staging template, dry-run procedure and pilot runbook are recorded.
- No production, migration, deployment, resource creation or remote data mutation performed in this readiness block.

## MVP pilot operational readiness — 2026-11-01

- Canonical tracker: GitHub Issue #12, `MVP Pilot Operational Readiness`.
- Branch: `rework/mvp-pilot-readiness`.
- Evidence: `docs/evidence/TL-MVP-D1-LOCAL-RECOVERY-DRILL-2026-11-01.md`, `docs/operations/TL-D1-BACKUP-RECOVERY-RUNBOOK-2026-11-01.md`, `docs/operations/TL-MVP-PILOT-RUNBOOK-2026-11-01.md`.
- Classification: `MVP_PILOT_BLOCKED` until the owner records the four physical WhatsApp scenarios. Production remains `NOT_AUTHORIZED`.

## Customer tracking return P0 — closure checkpoint — 2026-11-01

- Base/merge verified: `fd1ee6be539755b50bb88cf9d118a1019a36bade`.
- Application candidate: `de368359ea18ced8571b8a36e20cd8f73f2f8d7a`; no P0 implementation changes were introduced after its validated staging evidence.
- Automated QA: full suite 30 files/101 tests, P0-specific 2 files/11 tests, typecheck, lint and `build:vinext` PASS.
- Independent Critic and Integration Review remain valid PASS for the unchanged candidate.
- Classification: `P0_TECHNICAL_PASS / P0_HUMAN_DEVICE_VALIDATION_PENDING`.
- Evidence: `docs/reviews/TL-TC-ORDER-TRACKING-RETURN-P0-closure-review-2026-11-01.md`.
- Pending only: real WhatsApp mobile-app, WhatsApp Web and no-app/device return checks. No message delivery is claimed.

## Taco Club P1b-B — claim policy checkpoint

- Branch: `feature/tl-taco-club-p1b-b`, based on integrated P1b-A merge `3197611bd8bf464c29fc1418cd2b5d4b9cefea7d`.
- No application code, remote data, migration or staging resource was changed.
- A single recommended guest-claim policy is recorded in `docs/contracts/TL-TC-TACO-CLUB-P1B.md`: authenticated session plus opaque tracking token; 30-day claim window; first atomic claim wins; same-customer retry idempotent; generic conflict for another owner; no self-unclaim; existing retention unchanged; no synthetic OrderEvent.
- Human approved the claim window, shared-link consequence, revocation and retention treatment on 2026-11-01. Local implementation and QA are complete; staging deployment is the next authorization boundary.

## Taco Club P1b-B — local implementation — 2026-11-01

- Candidate: `2c15d6f0255fe1df411ef1128d177dc1c8a8206a`.
- Added authenticated guest-order claim using the existing opaque tracking token, explicit confirmation, strict Origin requirement and atomic conditional `customerId` assignment with the 30-day predicate in the write.
- Same-customer retry is idempotent, competing owners receive a generic conflict, expired guest orders cannot be claimed, and no synthetic OrderEvent or parallel history was added.
- Local QA: 30 test files / 101 tests, typecheck, lint and `build:vinext` PASS; three pre-existing lint warnings remain.
- Independent Critic: `PASS`; `docs/reviews/TL-TC-TACO-CLUB-P1B-independent-critic-2c15d6f.md`.
- Integration Review: `PASS`; `docs/reviews/TL-TC-TACO-CLUB-P1B-integration-review-2c15d6f.md`.

## Taco Club P1b-B — staging validation — 2026-11-01

- Exact candidate `2c15d6f0255fe1df411ef1128d177dc1c8a8206a` deployed to the existing staging Worker as `bac79e88-f482-4b8b-9ad6-471e2c73de01`; no migration or new resource was created.
- Bounded real journey passed: synthetic guest order, private tracking, Google session, explicit claim confirmation and appearance in `Mis pedidos`.
- Health, menu, anonymous authorization boundaries, invalid tracking and unauthenticated claim smoke checks passed. Evidence: `docs/evidence/TL-TC-TACO-CLUB-P1B-B-STAGING-2026-11-01.md`.
- Local idempotency/conflict/expiry/parallel modeled tests remain PASS. Real D1 concurrent-claim contention is not claimed; the authenticated `wrangler d1 info` read returned provider error 10000 and no migration was retried.
- Classification: `P1B_B_STAGING_VALIDATED / INTEGRATION_AUTHORIZATION_REQUIRED`. PR #11 remains draft; merge and production remain unauthorized.

## Taco Club P1b-A — local implementation

- Base verified: integrated P1a merge `0a0a9ff370291be04a47d19232954979630fcd01`.
- Branch: `feature/tl-taco-club-p1b-a`.
- Authenticated public-menu orders now receive `Order.customerId` from the validated server-side customer session; guest orders remain `NULL`.
- `/api/customer/orders` provides bounded cursor pagination and a customer-scoped safe projection; `/cuenta` renders `Mis pedidos` only for authenticated customers.
- No new migration was required; P1a's nullable `Order.customerId` and index are reused.
- Local QA: 28 test files / 90 tests, typecheck, lint and `build:vinext` PASS; three pre-existing warnings remain.
- Independent Critic: `PASS`; `docs/reviews/TL-TC-TACO-CLUB-P1B-A-independent-critic-4b565f3.md`.
- Integration Review: `PASS`; `docs/reviews/TL-TC-TACO-CLUB-P1B-A-integration-review-4b565f3.md`.
- Evidence: `docs/evidence/TL-TC-TACO-CLUB-P1B-A-LOCAL-2026-10-31.md`.
- Staging, merge and production are not authorized.

## Taco Club P1b-A — staging validation — 2026-11-01

- Exact application candidate `4b565f3dec11940bb651518a1f4a786da52661c2` deployed to the existing staging Worker as version `b777951d-247e-4419-adcf-d4d562e0835f`; current governance HEAD is `f4e0cccca7dc775fc9c7e39dca8ad2e68243f71a`.
- Existing D1 binding verified and migrations reported no work; no migration or resource creation was performed.
- Authenticated `/cuenta` and `Mis pedidos` passed in the persistent browser session. A bounded authenticated PICKUP order was created and appeared in private history; D1 aggregate snapshot is 40 orders (1 customer-owned, 39 guest-owned), 3 customers and 3 identities.
- Health/menu/account, anonymous 401 boundaries, public tracking and WhatsApp handoff smoke checks passed. Evidence: `docs/evidence/TL-TC-TACO-CLUB-P1B-A-STAGING-2026-11-01.md`.
- Local Independent Critic and Integration Review remain PASS for the unchanged candidate. A second-account remote browser isolation journey and forced pagination threshold were not independently repeated; they remain covered by local tests and prior evidence, not by this new browser run.
- Classification: `P1B_A_READY_FOR_INTEGRATION`. PR #10 remains draft; no merge, production or P1b-B.

## Taco Club P1a code rework checkpoint — 2026-10-31

- Exact application candidate: `e6fd77a360c298cded9495ab79e9c805310f4487`.
- Local implementation: `TECHNICAL_PASS`; bounded `UNIQUE`/`SQLITE_BUSY` handling, atomic challenge consumption, post-consumption infrastructure failure handling, bounded challenge cleanup and GIS stale-callback recovery are implemented.
- Local QA: 27 test files / 85 tests, typecheck, lint and `build:vinext` PASS. Lint retains three pre-existing warnings.
- Independent Critic: `PASS_WITH_CONDITIONS`; authenticated staging evidence is complete, while real D1 identity concurrency remains explicitly unproven and accepted only for P1a integration. Evidence: `docs/reviews/TL-TC-TACO-CLUB-P1A-independent-critic-e6fd77a.md`.
- Integration Review: `PASS_WITH_CONDITIONS`; same residual-risk boundary. Evidence: `docs/reviews/TL-TC-TACO-CLUB-P1A-integration-review-e6fd77a.md`.
- PR #9 remains draft pending separate protected-merge authorization; P1b and production remain unauthorized.

## Taco Club P1a staging deployment — 2026-10-31

- Exact candidate `e6fd77a360c298cded9495ab79e9c805310f4487` is deployed to the existing staging Worker as version `eb1c652f-8e4f-4171-8450-f2c353df7f99`.
- Existing D1 binding verified against `taco-loco-staging-20260913` / `266d23b2-4056-41c0-82d9-4f063ba48d78`; migrations `0001`–`0005` are present and no migration or data write was performed.
- Smoke PASS: health, menu, account shell, anonymous customer session 401 and invalid tracking 404. Bindings are DB, Static Assets and version metadata only.
- Sanitized D1 snapshot: 3 customers, 3 identities, 5 active sessions, 0 duplicate identity keys and 0 orphan customers.
- Capturable Playwright validation now proves candidate-bound Google login, reload, logout→401, same-customer re-login, customer-to-admin isolation, guest checkout and tracking. Real provider-backed D1 identity concurrency remains unproven.
- Evidence: `docs/evidence/TL-TC-TACO-CLUB-P1A-STAGING-e6fd77a-2026-10-31.md`.

## Next action

Present PR #9 for explicit protected-merge authorization. Do not merge automatically, begin P1b or change production. The accepted real-D1 concurrency residual must be reopened on the documented triggers. Production remains `NOT_AUTHORIZED`.

## Taco Club P1a staging deployment checkpoint — 2026-10-28

- Exact application candidate: `48744dd5850ece461f3c2841b401da6797467b0a`; current HEAD descendants are governance-only for application surfaces.
- Existing staging D1 `taco-loco-staging-20260913` (`266d23b2-4056-41c0-82d9-4f063ba48d78`) applied `0005_google_auth_challenge.sql`; table, unique nonce-hash index and expiry/consumption indexes verified remotely.
- Staging Worker deployment: `2b0a11a7-cb99-45c1-930b-e2240a62419a`; health, menu, account shell and anonymous session smoke checks pass.
- Google config smoke: enabled, client ID present, challenge/cookies emitted without persisting values. Authenticated browser proof is pending one human account selection in the prepared Google chooser.
- Challenge race is proven locally and the persisted consume predicate is atomic. Real provider identity conflict recovery is not claimed after local `UNIQUE`/`SQLITE_BUSY` observations. Challenge cleanup is unresolved for integration: consumed/expired rows currently remain without a bounded cleanup job.
- Independent Critic and Integration Review remain `HUMAN_GATE`; evidence: `docs/reviews/TL-TC-TACO-CLUB-P1A-independent-critic-48744dd.md` and `docs/reviews/TL-TC-TACO-CLUB-P1A-integration-review-48744dd.md`.
- Follow-up diagnosis: `docs/evidence/TL-TC-TACO-CLUB-P1A-CONCURRENCY-CLEANUP-2026-10-29.md`; `UNIQUE` recovery is covered, `SQLITE_BUSY` recovery is deliberately not claimed, and bounded challenge cleanup is proposed but not implemented.

## Objective

Execute `TL-TC-ORDER-FLOW-01` only in staging: separate pending intent from kitchen operation, add RETIRO/DELIVERY branching, manual transfer verification for DELIVERY, a low-friction operator console, end-of-day pending closure, no-show evidence and manual refund tracking. Do not reopen production eligibility.

## Active architecture

```text
Client
  -> Cloudflare Workers + vinext
       -> Cloudflare D1
       -> Workers Static Assets
```

R2, Cloudflare Images, Hyperdrive, external PostgreSQL, KV, Durable Objects, queues and VPS are not part of the initial target.

## Proven staging checkpoint

Candidate `6eccc3aa81d351fc3e9e8ee718f781a77a9b48e3` remains the proven remote integration baseline. The later technical candidate recorded above includes the current staging asset/review work. Catalog parity remains PASS with 7 active categories and 31 canonical published products.

Existing staging resources remain the only validation environment:
- Worker: `taco-loco-staging-20260913`
- D1: `taco-loco-staging-20260913`

## Human decisions — 2026-09-14

- `TL-xxxx` is assigned when the customer sends/submits the order.
- Do not request general customer name or phone in v1.
- `TL-xxxx` is the primary correlation reference with WhatsApp.
- RETIRO does not require prepayment; operator confirms after matching the WhatsApp message.
- DELIVERY requires minimal address data, optional reference, fixed configurable delivery fee and transfer before approval.
- DELIVERY customer provides only the transfer account holder name needed for manual reconciliation.
- `TL-xxxx` and transfer-holder name must be visible in both WhatsApp and admin.
- DELIVERY is admitted to operation only after the owner confirms the transfer impacted.
- No receipt upload, customer account, registration or OTP in the normal flow.
- Progressive friction is the governing UX principle.
- Normal operator transitions should be one-action transitions.
- Unconfirmed PENDING stays outside kitchen; no short timeout. Remaining PENDING closes at end of service day.
- NO_SHOW is recorded per order without automatic identity tracking or penalties in v1.
- A paid cancelled delivery can be tracked as `REFUND_REQUIRED -> REFUNDED`; money movement remains manual in v1.
- Production remains explicitly deferred until a future direct instruction from the human.

## Design authority

- HLD: `docs/product/TL-HIGH-LEVEL-WORKFLOWS.md`
- Active Task Contract: `docs/contracts/TL-TC-ORDER-FLOW-01.md`

The HLD Human Review is closed and the Task Contract is ready for staging execution.

## Media review posture

The frozen prior repository contains the Taco Loco logo; the target repository already contains the same bytes as the proven Static Asset `/products/taco-carne.jpg`.

For staging manual review only, products without a dedicated asset may temporarily reuse that proven Static Asset. This is not a final product-photo decision.

## Source precedence
1. FALDEO Project Method v1.0 + Harness v1.
2. This file.
3. Active Task Contract / latest validated staging evidence.
4. `STATUS.json`.
5. Repo SHA + `docs/evidence/`.
6. Frozen source SHA.
7. Conversation is cache only.

## Current classifications
- Existing local implementation: PROVEN.
- Existing remote integration: PROVEN PASS.
- Catalog parity: PROVEN PASS.
- Manual staging review readiness of current baseline: PROVEN PASS.
- Staging WhatsApp number: PROVEN PASS; `MenuSettings.whatsappPhone = 5492615956912`.
- Static product assets in staging: PROVEN PASS; 26 real WebP assets, 5 staging placeholders.
- Order-flow HLD: HUMAN_REVIEW_CLOSED.
- Order-flow Stage A implementation: TECHNICAL_PASS; exact candidate `d8d98f7196284ffe0464a562033241aebbaf4c3c`.
- Stage A Independent Critic: PASS; evidence `docs/reviews/TL-TC-ORDER-FLOW-STAGE-A-independent-critic-d8d98f7.md`.
- Stage A Integration Review: PASS; evidence `docs/reviews/TL-TC-ORDER-FLOW-STAGE-A-integration-review-d8d98f7.md`.
- Order-flow Stages B–D implementation: REWORKED to make the D1 generic delivery guard unconditional when required; local 38-test/typecheck/lint/build evidence passes. Exact candidate `e6f2465d827f853690ebc96d65db7030de5c484e`.
- Order-flow Stages B–D Independent Critic: PASS; evidence `docs/reviews/TL-TC-ORDER-FLOW-STAGES-BCD-independent-critic-e6f2465.md`.
- Order-flow Stages B–D Integration Review: PASS; evidence `docs/reviews/TL-TC-ORDER-FLOW-STAGES-BCD-integration-review-e6f2465.md`.
- Remote staging validation: STAGING_ORDER_FLOW_PASS; DELIVERY and PICKUP bounded journeys, server-side fee, payment gating, idempotency, events/replay, admin/session and runtime PASS. Evidence `docs/evidence/TL-TC-ORDER-FLOW-STAGING-e6f2465-delivery-2026-09-15.md`.
- Corrective workflow review: STAGING_MANUAL_REVIEW_PASS; authenticated `/admin` opens the operational order board, product CRUD remains at `/admin/products`, and pending PICKUP/DELIVERY orders arrive through SSE without refresh. Exact candidate `ea99ca83d7e6831833a97a11e21d5585c0903273`; evidence `docs/evidence/TL-STAGING-MANUAL-REVIEW-WORKFLOW-94719f8-2026-09-15.md`.
- Corrective workflow Independent Critic: PASS; evidence `docs/reviews/TL-STAGING-MANUAL-REVIEW-independent-critic-ea99ca8.md`.
- Corrective workflow Integration Review: PASS; evidence `docs/reviews/TL-STAGING-MANUAL-REVIEW-integration-review-ea99ca8.md`.
- Active Task Contract: STAGES_BCD_IMPLEMENTED / STAGING_ONLY.
- Production: NOT_AUTHORIZED_BY_EXPLICIT_HUMAN_HOLD.

## Taco Club P1a identity validation — 2026-10-28

- Candidate: `0160ab3ecde59011b39ade25ead4ab6a2a55589c`; staging deployment: `3848a5bc-f97c-46ed-b827-aa41167ad93f`.
- D1 aggregate snapshot: 2 Customer, 2 CustomerIdentity, 5 active CustomerSession, 0 duplicate provider/subject keys, 0 orphan customers, 2 Google identities backing 2 customers. The fifth session is compatible with an additional login and does not indicate identity duplication.
- Human reports same-account login/logout/relogin completed. This remains `HUMAN_REPORTED`; exact raw Customer.id reuse was not persisted in evidence.
- Local QA: 25 files/70 tests, typecheck, lint and `build:vinext` PASS; lint retains three pre-existing warnings.
- Nonce hardening: server-issued per-browser nonce in an HttpOnly cookie, mandatory request/token match and one-time clear after successful authentication; tests PASS.
- Independent Critic: `HUMAN_GATE`; Integration Review: `HUMAN_GATE`. Evidence: `docs/evidence/TL-TC-TACO-CLUB-P1A-AUTHENTICATED-STAGING-2026-10-28.md`, `docs/reviews/TL-TC-TACO-CLUB-P1A-independent-critic-0160ab3.md` and `docs/reviews/TL-TC-TACO-CLUB-P1A-integration-review-0160ab3.md`.
- P1a is not `P1A_READY_FOR_INTEGRATION`: authenticated candidate-bound browser evidence and real D1 provider-concurrency evidence remain incomplete. PR #9 remains draft.

## Next action

In the prepared browser, select the authorized Google test account and complete login/logout/relogin so the same context captures authenticated session state, identity reuse and admin/customer isolation; then validate guest checkout/tracking. Real D1 provider concurrency remains a separate acceptance decision. Only after P1a integration approval may Issue #6/P1b-A be admitted; no P1b implementation or production work is authorized now.

## Current HEAD reconciliation — 2026-10-28

- The PR HEAD advanced beyond `0160ab3` through dependency/CI commits and the current atomic challenge candidate `48744dd5850ece461f3c2841b401da6797467b0a`.
- `GoogleAuthChallenge` is persisted in PostgreSQL/D1; challenge consumption is an atomic conditional update, not cookie deletion.
- CI `40713513428`: PASS. Local QA: 27 test files/75 tests, typecheck, lint and `build:vinext`: PASS; three pre-existing lint warnings remain.
- Isolated local D1 challenge race: exactly one update winner. Isolated local D1 identity race: one unique identity, with provider `UNIQUE` and `SQLITE_BUSY` outcomes; this is not a real application recovery PASS.
- Migration `0005_google_auth_challenge.sql` and candidate `48744dd` are not deployed to staging. Independent Critic and Integration Review are both `HUMAN_GATE` pending explicit staging authorization and candidate-bound authenticated evidence.

## Taco Club P1a UX correction — 2026-10-28

- Root cause confirmed: remote D1 had prior customer/identity/session rows, while `/cuenta` always rendered the login button and never queried the customer session after a successful POST.
- Candidate `c9dc733d9dd6fdd12655c36786aae1c783ff53de` adds explicit visitor/authenticating/authenticated/error UI states, welcome/logout, response validation and bounded customer-auth attempt limiting.
- Local validation: 23 test files/66 tests, typecheck, lint and `build:vinext` PASS; lint warnings remain pre-existing.
- Staging deployment: `360a1217-1a8f-4495-9c1a-b0cf364e6e18` on the existing Worker/D1 only.
- Real Google account journey remains pending human interaction; no staging PASS or critic PASS is claimed for this corrective candidate yet.

## Taco Club P1a — optional Google identity foundation — 2026-10-27

- Contract: `docs/contracts/TL-TC-TACO-CLUB-P1A.md`.
- Branch: `feature/tl-taco-club-p1a`.
- Substantive candidate: `2beb582f80c1326736fc95164ebdb1f8b807db99`; governance checkpoint: `4c5dffb` (`4c5dffb` is the current execution HEAD).
- Local implementation: `TECHNICAL_PASS`; evidence `docs/evidence/TL-TC-TACO-CLUB-P1A-LOCAL-2026-10-27.md`.
- Independent Critic: `PASS`; Integration Review: `PASS`.
- Added additive Customer, CustomerIdentity, CustomerSession and nullable Order.customerId structures for future optional identity. Added separate hashed-token customer sessions and server-side Google ID-token verification keyed by Google `sub`.
- Google Identity Services is disabled by default and does not load without an explicitly valid OAuth Client ID. Guest checkout, public tracking, WhatsApp-return recovery and admin authentication remain separate and unchanged.
- OAuth Client ID is configured only as a public staging variable. No client secret was used or uploaded. Remote migration and deployment are complete for the bounded staging checkpoint; real Google account validation remains pending. The next gate is `HUMAN_INPUT_REAL_GOOGLE_ACCOUNT`, not production authorization.
- Issue #6 history/claim, loyalty, promotions, guest-order claiming and account recovery are not implemented.

## Customer tracking return P0 — 2026-10-27

- Contract: `TL-TC-ORDER-TRACKING-RETURN-P0`.
- Root cause: the previous handoff existed only in the success-dialog session record; return events did not persist a pending tracking capability or navigate back to it.
- Candidate: `de368359ea18ced8571b8a36e20cd8f73f2f8d7a`.
- Local assurance: 53 tests PASS, typecheck PASS, lint PASS with three pre-existing warnings, `build:vinext` PASS. Conventional Next build retains the known Worker-only `cloudflare:workers` limitation.
- Staging deployment: `1a27db08-8753-4e17-8ded-238ad99a0a8c` on existing Worker/D1 only.
- Technical behavior: bounded 24-hour localStorage handoff, strict opaque path validation, return/reload recovery, desktop handoff initialization before popup, synchronous submitted-cart cleanup and stale/new-cart protection.
- Existing order creation, idempotency, D1, events, auth, payment, admin SSE and tracking polling were not changed.
- Independent Critic: PASS — `docs/reviews/TL-TC-ORDER-TRACKING-RETURN-P0-independent-critic-2026-10-27.md`.
- Integration Review: PASS — `docs/reviews/TL-TC-ORDER-TRACKING-RETURN-P0-integration-review-2026-10-27.md`.
- Browser staging simulation: PASS at 390×844 and 1440×900. Actual WhatsApp app/Web return remains human validation pending; message delivery is not claimed.
- Evidence: `docs/evidence/TL-TC-ORDER-TRACKING-RETURN-P0-2026-10-27.md`.
- Production: `NOT_AUTHORIZED`.

## Taco Club design checkpoint — 2026-10-27

- Planning authority: GitHub Epic #3 — `https://github.com/sjo1848/taco-loco/issues/3`.
- Independent issues: P0 #4, P1a #5, P1b #6, P1c #7, P2 #8.
- Design status: `HUMAN_GATE_PENDING`; no customer-account code, schema migration, external email provider or loyalty implementation authorized.
- Proposed P1 base: optional email/password identity with a separate hashed-token customer session, nullable `Order.customerId`, explicit claim from the existing tracking capability, and the existing `Order` + `OrderEvent` history as the only order history.
- Guest checkout and public tracking remain first-class and unchanged.
- Recovery email/provider, retention/erasure policy, guest-claim policy and commercial loyalty rules require explicit approval before implementation.
- Production remains `NOT_AUTHORIZED`.

## Brand visual checkpoint — 2026-09-19

- Source: supplied `manual tacoloco.pdf`; primary pattern is the approved green skull pattern.
- Asset: `public/brand/taco-loco-pattern-green.webp`; 302×336 WebP, extracted from the clean green pattern swatch without manual text or attribution.
- Tokens/docs: `docs/brand/TL-BRAND-SOURCE.md` and `docs/brand/TL-BRAND-TOKENS.md`.
- Local assurance: tests 50/50 PASS, typecheck PASS, lint PASS with three pre-existing warnings, `build:vinext` PASS; conventional `pnpm build` retains the known Worker-only `cloudflare:workers` health-route limitation.
- Critic: PASS — `docs/reviews/TL-TC-BRAND-VISUAL-01-independent-critic.md`.
- Integration: PASS — `docs/reviews/TL-TC-BRAND-VISUAL-01-integration-review.md`.
- Staging: PASS — existing Worker deployment `989ad8ef-48aa-4c57-a3c7-f94fff7ffd5d`; existing D1 and Static Assets only; no R2/Images/new resource.
- Evidence: `docs/evidence/TL-TC-BRAND-VISUAL-01-STAGING-2026-09-19.md`.
- Production: `NOT_AUTHORIZED`.
- Drive synchronization: `PASS_2026-09-19`; canonical brand contract, source/tokens, QA, reviews, evidence index and staging evidence synchronized to the existing Taco Loco Drive package.

## Customer tracking checkpoint — 2026-09-16

- Contract: `TL-TC-ORDER-TRACKING-01`.
- Candidate: `1d96410c5b10d5275beaf61943ddde10732ea171`.
- Stage A/B/C/D: PASS locally; 50 tests, typecheck, affected lint and `build:vinext` PASS.
- Independent Critic: PASS — `docs/reviews/TL-TC-ORDER-TRACKING-independent-critic-1d96410.md`.
- Integration Review: PASS — `docs/reviews/TL-TC-ORDER-TRACKING-integration-review-1d96410.md`.
- Public cursor is opaque; raw D1 sequence is not exposed. D1 safe-integer boundary is explicit and unsafe values fail safely.
- Remote staging: `REMOTE_INTEGRATION_PASS`; deployment `ef5cad20-2dbe-4e79-ba44-6a9e110f1143`, D1 migration `0003_order_tracking.sql`, bounded PICKUP/DELIVERY journeys and privacy/cursor/idempotency checks passed. Evidence: `docs/evidence/TL-TC-ORDER-TRACKING-STAGING-2026-09-16.md`.
- Production: `NOT_AUTHORIZED`.
- Drive snapshot: `PASS` — canonical state/evidence files and tracking artifacts synchronized to `Taco Loco — Codex / Cloudflare D1 — 2026-09-13`.
