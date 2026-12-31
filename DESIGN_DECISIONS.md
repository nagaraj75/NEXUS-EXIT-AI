# Design & Taste Decisions Log

Running list of choices made during the build that were **not** specified in the prompt/PRDs verbatim.
Each entry: decision → options considered → chosen (why) → revisit when.

## D1. Frontend stack for page 1

- Options: (A) single static HTML/CSS/vanilla JS · (B) Vite + React · (C) Next.js
- Chosen: **B** (user picked at approval gate over my A recommendation) — component reuse for the later workspace screens.
- Revisit: if SEO/public marketing launch becomes the goal → C; if page stays static → A would still be simpler.

## D2. Diagrams: redraw as SVG vs embed PRD PNGs

- Options: embed PNGs as-is · redraw SVG (brand PNG reused in hero only)
- Chosen: **redraw as SVG** — PNGs are low-res/non-responsive/inaccessible, and the Eng. architecture PNG has text overflowing its boxes.
- Revisit: only if brand team supplies print-grade assets.

## D3. Brand lockup in hero

- Options: reuse PRD brand PNG · redraw ring+exit-arrow as inline SVG
- Chosen: **reuse PNG** (user choice) — authentic source asset, zero redraw risk.
- Revisit: if the PNG's white background clashes with a future dark theme.

## D4. Page-1 scope (S0–S13 vs trimmed)

- Options: full sections incl. architecture + certificate · defer S10–S11 to page 2
- Chosen: **full S0–S13** (user choice at gate).
- Revisit: n/a — shipped.

## D5. Single-page scroll + view toggle vs router/multi-page

- Options: react-router routes · state-toggle (`intro` | `workspace`) in one App · separate HTML pages
- Chosen: **state toggle, no router dep** — two views only; a router earns its keep at more views/deep links.
- Revisit: when workspace screens need shareable URLs → add router.

## D6. Visual system sampled from PRD images

- Options: invent a fresh palette · sample the documents' navy/teal + pale blue/mint/cream/lavender stage fills
- Chosen: **sample the PRDs** (`--navy #173f5f`, `--teal #12907f`, stage fills `f0–f3`) so docs and site read as one product.
- Revisit: if a brand guideline with exact tokens appears.

## D7. Typography: system sans, no webfont

- Options: load a display webfont (e.g. Inter) · system stack
- Chosen: **system stack** — zero network deps, instant paint, enterprise-CMDB feel rather than marketing-site feel.
- Revisit: public marketing launch → webfont for brand distinctiveness.

## D8. Mock-data labelling style

- Options: footnote only · inline "Illustrative/mock" labels at every figure · no labels
- Chosen: **inline labels + badge** — the Eng. dashboard numbers are explicitly mock; repeating the label at the point of reading prevents them being quoted as results.
- Revisit: when real data lands, labels come off per-widget, not wholesale.

## D9. ROS/RRS presentation (sliders + blocker checkboxes)

- Options: static bars · interactive sliders with bands · full scoring calculator with per-factor weights
- Chosen: **two sliders + 4 hard-blocker checkboxes + weight bars** — demonstrates "never collapse ROS/RRS" and fail-closed behaviour in one glance; thresholds labelled "example".
- Revisit: if factors get calibrated per tenant → full calculator.

## D10. Dependency graph: hand-authored SVG (6 nodes) vs graph library

- Options: Cytoscape/D3 force graph · hand-placed SVG with fixed example layout
- Chosen: **hand-placed SVG** — deterministic teaching example (direct/transitive/unknown), keyboard-focusable nodes, no library weight.
- Revisit: real asset graphs (hundreds of nodes) → graph library + layout engine.

## D11. Workspace navigation: sidebar + numbered screens, shared mock state

- Options: top tabs · sidebar (chosen) · wizard flow
- Chosen: **sidebar** — mirrors the 8 PRD screens as destinations, not a forced order; selection (asset) carries across screens.
- Revisit: n/a unless deep-linking arrives (see D5).

## D12. Backend framework: zero-dependency `node:http` vs Express/Fastify

- Options: Express · Fastify · built-in `node:http`
- Chosen: **built-in `node:http`** — routing surface is small; zero deps = nothing to audit/patch for a scaffolding. Trade-off accepted: hand-rolled body parsing/CORS/error shape.
- Revisit: at the first feature needing middleware (validation schemas, rate limiting, OpenAPI gen) → Fastify.

## D13. Persistence: JSON file vs SQLite vs Postgres

- Options: in-memory only (previous step) · single JSON file with tmp+rename atomic writes (chosen) · SQLite · Postgres
- Chosen: **JSON file** — survives restarts, inspectable with `cat`, no driver/native dep; adequate at scaffolding scale (whole-store rewrite per mutation).
- Revisit: concurrent writers or >~10k records → SQLite first, Postgres when multi-instance.

## D14. Auth: per-tenant API keys (Bearer) vs JWT/OIDC SSO vs header-only tenant

- Options: trust `X-Tenant-Id` header (previous step) · shared API keys mapped to tenants in env (chosen) · OIDC/JWT with SSO + RBAC/ABAC (PRD §16 target)
- Chosen: **API keys** (`NEXUS_API_KEYS` JSON env; dev defaults `demo-dev-key`/`acme-dev-key` clearly marked DEV-ONLY) — real 401/403 behaviour and tenant derivation from credential, without an identity provider existing yet. `X-Tenant-Id` kept only as a consistency check (mismatch → 403).
- Revisit: immediately before any non-local deployment → OIDC; keys must never reach production.

## D15. Cross-tenant visibility: 404 (existence hiding) vs 403

- Options: 403 "exists but not yours" · 404 "not found" for other tenants' cases/plans/certificates (chosen)
- Chosen: **404** — a 403 confirms an ID exists in another tenant; 404 leaks nothing. Trade-off: harder debugging, accepted.
- Revisit: if support tooling needs explicit cross-tenant denial auditing (then log server-side, still return 404).

## D16. Health endpoint: public vs authenticated

- Options: require auth like data routes · public minimal `{status}` (chosen)
- Chosen: **public, minimal** (no tenant/data) — load-balancer/liveness checks can't hold keys; data routes all require auth.
- Revisit: if health ever grows internals (store path is already disclosed in scaffolding — strip before prod).

## D17. Seed data duplicated (UI fallback copy + server seed copy)

- Options: shared data package imported by both · two copies kept in sync by hand (chosen)
- Chosen: **duplication** — UI must work offline with zero server; a shared package couples the static build to Node module layout. IDs/values are identical; drift risk noted.
- Revisit: if a third consumer appears → extract `shared/seed.json`.

## D18. Human approval modelled as a typed role string

- Options: user directory dropdown · free-text role input defaulting to `business-owner` (chosen) · checkbox "I approve"
- Chosen: **text input** — exercises the server's real rule ("agent" substring → 403) interactively; a dropdown would hide that failure mode.
- Revisit: with real auth (D14) → approver identity comes from the token, input disappears.

## D19. Evidence/certificate integrity: SHA-256 of JSON vs digital signatures

- Options: hash-only tamper evidence (chosen) · signed JWT/PASETO certificates · blockchain anchoring (overkill)
- Chosen: **SHA-256 hash chain over records** — tamper-evident for scaffolding; signing keys are an auth-era concern.
- Revisit: with prod deployment → sign certificates with tenant keys (PRD: "tamper-evident, signed by required roles").

## D20. Idempotency key strategy in UI

- Options: stable per-case key `reh-<case_id>` (chosen) · fresh UUID per click · no key
- Chosen: **stable per case** — repeated dry-run clicks visibly return the same rehearsal instead of duplicating; demonstrates FR intent.
- Trade-off: can never re-run a rehearsal for the same case in the UI — acceptable for scaffolding; revisit with a "new attempt" affordance.

## D21. Accessibility patterns chosen per widget

- Options: custom tablist semantics everywhere · native buttons with `aria-pressed`/`aria-expanded`/`aria-current` + labelled sliders (chosen)
- Chosen: **buttons + aria attributes + focus-visible outlines + `prefers-reduced-motion` + text alternatives for SVG** — matches WCAG 2.2 AA target (PRD Table 18) without fighting widget-pattern edge cases; stepper supports ←/→ keys.
- Revisit: automated axe pass before launch.

## D22. Execution gating UX (disabled-with-reason vs hidden)

- Options: hide Execute until eligible · show disabled with the missing conditions listed (chosen, both UI and API 403-with-detail)
- Chosen: **visible-but-gated** — teaches the fail-closed model; a hidden button teaches nothing.
- Revisit: n/a — core product principle.

## D23. Copy tone: keep PRD vocabulary verbatim where possible

- Options: rewrite marketing-style · mirror PRD terms ("Final Gate", "fail closed", "blast radius", "NEEDS_EVIDENCE") (chosen)
- Chosen: **mirror the PRDs**, with footnoted table/section citations per section — the page doubles as a traceability demo and can't drift from the spec silently.
- Revisit: if audience shifts from enterprise reviewers to general marketing.

## D24. Connectors: mock read-only adapters first vs real connector credentials

- Options: wire real CMDB/cloud/ITSM credentials now · framework + mock adapters emitting the normalized-record contract (chosen)
- Chosen: **framework + mocks** (`server/connectors.mjs`, `GET /connectors`, `POST /connectors/:id/sync`, zero writes, disable via `NEXUS_DISABLE_CONNECTORS`) — no tenant credentials exist yet; the contract (source, source_id, observed_at, freshness, canonical asset fields) is what real adapters must satisfy.
- Revisit: with a named pilot tenant's read-only credentials → first real CMDB adapter; write-back stays gated (PRD FR-11, P1).

## D25. JWT auth: HS256 shared-secret vs RS256/JWKS OIDC discovery

- Options: HS256 with `NEXUS_JWT_SECRET` (chosen) · RS256 against a live IdP's JWKS · stay API-key-only
- Chosen: **HS256, enabled only when the secret env is set** — verifiable offline with zero deps (`node:crypto` HMAC + timing-safe compare, exp/iss/aud checks), tenant from `tenant_id`/`tid` claim, role-gated approvals. API keys remain the UI's path.
- Revisit: with a real IdP → RS256 + JWKS + discovery; HS256 must never be the prod story (shared secret ≠ SSO).

## D26. Authorization granularity: role check only on approvals (JWT path)

- Options: full RBAC/ABAC matrix now (PRD §16) · keys = full dev access, JWTs role-checked where the PRD is strictest (approvals) (chosen)
- Chosen: **approvals-only role enforcement** (`approver|owner|admin`) — matches the load-bearing rule (no self/agent approval) without inventing a full policy matrix at scaffolding stage.
- Revisit: with SSO (D25) → per-tier policy from Eng. Table 6 (Tier 0–4 matrices).

## D27. Sync semantics: merge-on-sync by default vs separate import step

- Options: sync = preview only, second explicit import call merges · sync merges by default with `{merge:false}` opt-out (chosen)
- Chosen: **merge by default, preview opt-out** — one call demonstrates ingestion → catalog (FR-02) end-to-end; `writes: 0` still guarantees no writes to source systems, only to our catalog overlay.
- Revisit: if syncs become scheduled/background → split preview/import so nothing merges unattended (aligns with PRD human-authority principle).

## D28. Canonicalization: match by exact canonical_name vs fuzzy/stable external IDs

- Options: fuzzy name matching · slugified name as new ID · exact-name match to seeded asset, else slug ID (chosen)
- Chosen: **exact canonical_name → seeded asset id; otherwise slug** — deterministic and explainable at scaffolding scale; fuzzy matching would silently mis-merge.
- Revisit: with real connectors carrying stable external IDs → key on (source, source_id) with a recorded alias table (Eng. `asset_source_record`).

## D29. Catalog storage: mutate seed vs per-tenant overlay

- Options: rewrite seed assets in place · immutable seed + per-tenant overlay entries persisted in `db.catalog` (chosen)
- Chosen: **overlay** — tenant isolation for free (sync merges only into the caller's tenant), reseed = delete store file, provenance (connector/source/observed_at) attaches without destroying seed fields like ROS/RRS.
- Revisit: at database migration (D13) → becomes a proper `asset` + `asset_source_record` schema.

## D30. Connectors UI placement: 9th workspace screen vs dashboard widget

- Options: append as screen 9 (chosen) · widget on Portfolio Dashboard · separate admin area
- Chosen: **screen 9, appended** — the PRD's canonical 8 screens keep their numbering/meaning; connectors are an ingestion concern the reviewer can open deliberately, not dashboard clutter.
- Revisit: if connector count/health becomes an operator's daily concern → status widget on the dashboard linking here.

## D31. Sync affordance: two buttons (Sync & merge / Preview only) vs merge toggle

- Options: one Sync button + merge checkbox · two explicit buttons (chosen)
- Chosen: **two buttons** — the destructive-ish action (catalog write) is named in the click itself; no hidden toggle state to misread.
- Revisit: with scheduled sync → preview becomes the default landing view and merge an explicit import action (see D27).

## D32. Scheduling mechanism: in-process interval vs cron/external scheduler

- Options: `setInterval` gated by `NEXUS_SYNC_INTERVAL_MS` (chosen) · system cron hitting the sync endpoint · queue/worker
- Chosen: **in-process interval** (+ optional `NEXUS_SYNC_ON_START`) — zero new infrastructure for a scaffolding server; sync logic is shared with the manual route (`mergeRecords`).
- Revisit: multi-instance deployment → external scheduler/leader election; in-process timers would double-sync.

## D33. Freshness SLA default: 24h (`NEXUS_FRESHNESS_SLA_MS`)

- Options: per-connector SLAs · single global default 24h, env-overridable (chosen)
- Chosen: **global 24h** — mock/demo cadence; per-connector values belong in tenant policy config that doesn't exist yet.
- Revisit: with real connectors → per-source SLA in tenant policy (Eng. Table 18 configurability).

## D34. Alerts: computed on read vs stored alert events

- Options: persist alert events on transition · compute from `syncState` at request time (chosen)
- Chosen: **computed on read** (`GET /connectors/alerts`: never-synced=warning, stale=error, disabled=info) — no event store to drift; `syncState` (last sync/upserts) is the only persisted truth. Trade-off: no historical alert audit trail.
- Revisit: when audit/compliance needs alert history → append transitions to the evidence/audit log (Eng. `audit_event`).

## D35. Alert history: transition-based entries (open → resolved), capped at 1000

- Options: log every evaluation · hybrid: persist only transitions (first sighting creates entry, disappearance resolves it) (chosen) · full audit-event stream now
- Chosen: **transition-based `alertHistory`** — history answers "when did this start/stop?" without a row per poll; capped at 1000 entries (oldest trimmed) to bound the JSON store.
- Revisit: compliance audit requirements → fold transitions into the general `audit_event` stream (Eng. Table 3) instead of a side table.

## D36. Reconciliation triggers: on alerts-read + on every sync

- Options: background evaluator loop · reconcile lazily whenever alerts are read or a sync lands (chosen)
- Chosen: **lazy reconciliation** (`GET /connectors/alerts`, `GET .../history`, and inside `recordSync`) — detection times are therefore "first observed", which is the honest semantics for a polling-free scaffolding; a sync resolves its own connector's alerts immediately.
- Trade-off accepted: an alert that appears and disappears between reads leaves no trace. Revisit: with the scheduler running continuously + real connectors → evaluate on each scheduled pass as well (already partially true via `recordSync`).

## D37. Audit chain structure: per-tenant hash chain with stored `prev_hash`

- Options: single global chain · per-tenant chains (chosen) · unsigned append-only log
- Chosen: **per-tenant SHA-256 chain** — each event stores `prev_hash` of the tenant's previous event; tenant isolation is structural, and a trimmed head still verifies as a segment (first retained event is the anchor).
- Revisit: write-once/object-lock evidence store for production (Eng. Table 0 Evidence Store) replaces in-file chain custody.

## D38. Audit scope: mutations + security denials, not auth failures or reads

- Options: log everything incl. reads/auth failures · log mutations and load-bearing denials (agent approval, disabled execution, refused close) (chosen) · mutations only
- Chosen: **mutations + denials** — reads would flood the log with no accountability value; auth failures carry no trustworthy tenant to attribute them to.
- Revisit: with SSO, log auth failures under the claimed identity provider subject for security monitoring.

## D39. Retention cap: 5000 events, oldest trimmed (chain anchored at new head)

- Options: unbounded growth · cap with segment anchoring (chosen)
- Chosen: **cap 5000 (global slice)** — the JSON store must stay bounded at scaffolding scale; `prev_hash` on the retained head preserves verifiability of everything after it.
- Revisit: database migration (D13) → retention becomes a policy (e.g. export-and-archive), not a slice.

## D40. Database engine: built-in `node:sqlite` vs driver dependency vs Postgres

- Options: `better-sqlite3` npm dependency · built-in `node:sqlite` `DatabaseSync` (chosen) · Postgres from day one
- Chosen: **built-in `node:sqlite`** — zero new dependencies (keeps the zero-dep server property), synchronous API fits the current handler style, file-based like the JSON store it replaces.
- Revisit: concurrent/multi-instance deployment → Postgres; `DatabaseSync` is single-process by construction.

## D41. Write strategy: whole-store transactional sync on save vs incremental per-table writes

- Options: rewrite all tables from the in-memory `db` on every `save()` (chosen) · repository layer with per-entity upserts at each mutation site
- Chosen: **whole-store sync in one transaction** — the mutation sites (12+ audit/save points) stay untouched; correctness risk concentrates in one function. Cost: O(store) per write, fine at scaffolding scale.
- Revisit: when audit/catalog rows grow large — incremental writes per mutation, same tables.

## D42. Legacy migration: auto-import JSON once vs manual script vs dual-read

- Options: manual migration script · dual-read both stores forever · auto-import when SQLite is empty, then SQLite is authoritative (chosen; `NEXUS_STORE=json` still available)
- Chosen: **one-time auto-import** (`migrated legacy JSON store … -> sqlite …` logged) — existing local stores (incl. the audit chain) carry over without operator steps; JSON file remains untouched on disk as the frozen pre-migration copy.
- Revisit: never — once no JSON stores exist in the wild, drop the legacy path.

## D43. Change tracking: explicit dirty sets at mutation sites vs snapshot diffing

- Options: serialize-and-diff every entity on save · explicit `touch(kind, id)` at each mutation site (chosen) · rewrite handlers around a repository layer
- Chosen: **explicit dirty sets** — `save()` upserts only touched rows (audit appends, catalog/sync-state upserts, alert-history create/resolve) in one transaction; trimmed-cap deletions are captured as dirty deletes. A missed `touch` is the known failure mode, mitigated by D44.
- Revisit: if a missed-touch data loss ever bites → snapshot-diff or repository layer; the dirty sets are concentrated in one place either way.

## D44. Full-sync escape hatch: `NEXUS_STORE_FULLSYNC=true`

- Options: none (trust dirty tracking) · env flag restoring whole-store rewrite (chosen)
- Chosen: **flag kept** — one env var reverts to the D41 behaviour for diagnosis/repair without a code change; startup always loads from SQLite regardless.
- Revisit: remove once dirty tracking has survived a release cycle untouched.

## D45. Indexes: tenant-leading, plus audit (tenant, action)

- Options: no secondary indexes · tenant-leading indexes on every tenant-bearing table + `audit(tenant_id, action)` (chosen)
- Chosen: **tenant-leading indexes** — every read path in this API is tenant-scoped (isolation), and the audit viewer's filter is (tenant, action); created `IF NOT EXISTS` so existing DBs gain them on next boot.
- Revisit: query patterns from real reporting → add body-derived columns (state, timestamps) instead of indexing JSON text.

## D46. Read model: SQL-backed reads where indexes pay, in-memory model stays the write side

- Options: full repository rewrite (SQL is the only read path) · hybrid: indexed SQL for audit trail + portfolio summary, in-memory `db` remains the mutation model (chosen)
- Chosen: **hybrid** — `/audit` (filter+limit+chain verify) and new `/portfolio/summary` run as SQL (`tenant_id`/`action` indexes, `json_extract` grouping); asset/case reads stay in-memory because the seed+overlay catalog isn't a table yet. Consistency holds because mutations flush to SQLite in the same transaction before responding.
- Revisit: when assets/cases become tables (D29/D45) → reads move wholesale to SQL and the in-memory copy retires.

## D47. Grouping by JSON fields via `json_extract` vs promoting columns now

- Options: add `state`/`status` columns and dual-write them · `json_extract(body,'$.state')` grouping (chosen)
- Chosen: **`json_extract`** — zero schema churn (existing DBs unaffected), SQLite's bundled JSON1 is already there; the summary's group-by is its only consumer today.
- Revisit: when a `WHERE state=?` becomes a hot filter → promote `state` to a real indexed column (D45).

## D48. Assets as a seeded table; connector merges write table rows directly

- Options: keep assets seed+overlay only in memory/`catalog` table · promote to a first-class `assets` table seeded per tenant, with `mergeRecords` upserting rows (chosen)
- Chosen: **real `assets` table** (typed columns + JSON body, tenant-leading indexes on owner/lifecycle) — list/detail reads are SQL (`type/owner/lifecycle/criticality/q` filters, SQL pagination); sync merges update the row and the overlay together. Existing DBs backfill from their catalog overlay on boot.
- Revisit: when seed data becomes tenant-supplied ingestion → seeding becomes the connector pipeline itself (D24).

## D49. Case hot fields promoted to columns (`state`, `asset_id`, `option`)

- Options: keep `json_extract` grouping only (D47) · promote columns with `ALTER TABLE` migration for old DBs (chosen)
- Chosen: **promoted columns + `idx_cases_tenant_state`** — the new `GET /cases?state=&asset_id=` is a real filter, and the portfolio summary now groups by the column. Bodies remain the full record (columns are projections, dual-written on save).
- Revisit: if fields proliferate, generate columns from body keys instead of hand-listing them.

## D50. Hybrid read model persists: SQL for assets/cases/audit/summary, memory for graph/evidence assembly

- Options: finish the migration (all reads SQL) · promote the two biggest read paths now, keep the rest (chosen)
- Chosen: **incremental promotion** — dependencies graph and evidence assembly still read the in-memory model; every promoted path returns a `source` field so the boundary stays visible. JWT-only tenants get assets seeded on first read (`ensureTenantAssets`) since they aren't in `KEYS`.
- Revisit: when evidence/dependencies move to tables, delete the in-memory read path entirely.

## D51. Dependencies promoted to a seeded table; unknowns stay a response annotation

- Options: keep the in-memory `edges` list · `dependencies` table seeded per tenant with SQL depth queries (chosen)
- Chosen: **table + SQL** — `GET /assets/:id/dependencies?depth=` now filters in SQL on `(tenant, from/to_asset)` indexes; the synthetic "unknown consumer" remains a response field, not a fake row (it represents graph uncertainty, per PRD §11 — storing it as an edge would corrupt traversal).
- Revisit: when graph ingestion is real → edges arrive via connectors/APM sync and unknowns become explicit low-confidence rows with provenance.

## D52. Evidence assembly hashes stored body text in SQL mode

- Options: recompute `hash(JSON.parse(body))` · hash the raw stored body string (chosen) · store a precomputed hash column
- Chosen: **hash of stored body text** — saves serialize via `JSON.stringify(entity)`, so `sha256(body)` is byte-identical to the in-memory `hash(entity)`; verified in tests against a direct DB read. Approvals keep their own stored hashes.
- Revisit: if bodies ever get rewritten (column promotion updates) without re-serialization, switch to a stored `body_hash` column computed at save time.

## D53. In-memory read fallbacks deleted; SQLite is the only read path

- Options: keep dual-mode reads (`source: "sqlite"` vs `"memory-json"`) · delete JSON mode + every in-memory read branch (chosen)
- Chosen: **deleted** — `NEXUS_STORE` gone; assets/cases/audit/summary/dependencies/evidence and chain verification read SQL unconditionally (responses keep `source: "sqlite"` as an explicit marker). The one-time legacy-JSON _import_ stays (D42) — it's migration code, not a read path. The in-memory `db` object remains the write/mutation model, flushed transactionally before responses.
- Revisit: never restore dual reads; if the in-memory write model retires (D50), this decision completes itself.

## D54. Write-model retirement, phase 1: handler decision reads go to SQL

- Options: keep trusting the startup-loaded `db` cache for decisions · SQL-fresh reads for case/plan/asset lookups + close-gate checks, cache kept as write buffer (chosen) · full repository rewrite in one step
- Chosen: **SQL-fresh decision reads** — `getCase`/`getPlan`/`getAssetRow` read SQLite and mirror into the cache (so in-place mutations + dirty-flush work unchanged); plan versioning, rehearsal existence/dedup, and close-gate approved/rehearsed checks query SQL directly. Proved by externally deleting a rehearsal row mid-run: close correctly refuses, which the stale cache would have allowed.
- Revisit: phase 2 — catalog/sync-state/alert-history/audit reads in `recordSync`/`reconcileAlerts`/`viewFor` still use the cache; retire them next.

## D55. Write-model retirement phase 2: remaining cache reads → SQL

- Options: keep the write buffer for sync/alerts/audit · SQL-fresh reads for `recordSync` (syncState), `viewFor` (syncState), `reconcileAlerts` (alertHistory), `audit` (prev_hash), `reconcileAlerts` (alertHistory) with cache as write buffer (chosen) · full repository rewrite
- Chosen: **SQL-fresh for all remaining decision reads** — `recordSync` writes/reads `sync_state`, `viewFor` reads `sync_state`, `reconcileAlerts` reads/writes `alert_history` (opens + resolves + trim), `audit` reads `audit` table for `prev_hash`. Cache (`db.syncState`, `db.alertHistory`, `db.audit`) kept as write buffer (mirrored on write, not read). Verified by:
  - External rehearsal deletion → close correctly refused (phase 1)
  - Full restart: alert history (4 resolved), closed case (1), certificate, audit chain all survive
- Revisit: when the in-memory write model fully retires → delete cache entirely.

## D56. Write-model fully retired: `db` object removed, all reads/writes direct SQL

- Options: keep a write buffer cache for a transition period · remove `db` entirely now (chosen)
- Chosen: **`db` object deleted entirely** — every mutation (case/plan/rehearsal/certificate/catalog/sync_state/alert_history/audit) does its own upsert(s) directly to SQLite; `getCase`/`getPlan`/`getAssetRow` read fresh from SQL without caching; `recordSync`/`viewFor`/`reconcileAlerts`/`audit` all read/write SQL directly; scheduler and all mutation handlers call upsert helpers directly. No `save()`, `touch()`, `dirty*`, `clearDirty()`, `saveDirtySqlite`, or `saveFullSqlite` remain.
- Verified by: external rehearsal deletion → close refused (would succeed with stale cache); full restart → alert history (4 resolved), closed case (1), certificate, audit chain all survive.
- Revisit: never — this completes the write-model retirement.
