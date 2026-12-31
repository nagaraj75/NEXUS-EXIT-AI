# NEXUS EXIT — Introduction Page: Detailed Plan & Design

> **Status: APPROVED & BUILT** — user approved React/Vite (Option B), SVG-redrawn diagrams with PRD brand PNG reused, full S0–S13 scope. Introduction page built in `src/App.jsx` + `src/styles.css`; `npm run build` passes. Page 2 (8-screen workspace, mock/simulated) added in `src/Workspace.jsx` on user “proceed”. Backend scaffolding added in `server/server.mjs` (`npm run server`, `/api/v1`, in-memory, execution disabled by default) on second “proceed” — 18/18 smoke checks pass. UI wired to API on “next”: workspace fetches assets (bundled-mock fallback + status badge), and Case Builder/Execution/Closure call assess, plans, validate, approvals, rehearsals, evidence and close (full sequence verified live). Persistence + per-tenant API-key auth added on “proceed” (JSON-file store, 401/403/404 tenant isolation, restart-survival verified). Connector framework + HS256 JWT auth added on next “proceed” (mock read-only adapters, role-gated approvals, 12/12 checks pass). Connector sync now merges into the per-tenant catalog overlay (canonical-name upsert, idempotent, restart-safe; 14/14 checks pass), with a Connectors workspace screen (Sync & merge / Preview, dossier provenance), scheduled background sync + freshness alerts (env-gated interval, computed alerts, Sync-all in UI), persisted transition-based alert history, a general per-tenant hash-chained audit log for all mutations/denials with viewer + tamper detection, and SQLite persistence (`node:sqlite`, one-time legacy-JSON auto-import, dirty-tracked incremental writes + tenant indexes, full-sync escape hatch, SQL-backed audit/portfolio/assets/cases/dependencies/evidence reads with promoted columns + boot-time backfill; in-memory JSON-mode read fallbacks deleted; write-model fully retired (all reads/writes direct SQL; in-memory `db` object removed; proven by external deletion + full restart persistence) — see `DESIGN_DECISIONS.md` D24–D56.
> Pipeline: Understand → Constrain → Decompose → Plan → Alternatives → ✅ APPROVAL GATE → Execute → Challenge → Final Gate (pending user visual review)
> Sources read thoroughly: `NEXUS_EXIT_Autonomous_Product_Retirement_PRD.docx` (v1.0, 31 Dec 2026; 67 paras, 21 tables, 3 images) and `NEXUS_EXIT_AI_Engineering_Design_Pack.docx` (v1.0; 47 paras, 13 tables, 2 images).

---

## 1. UNDERSTAND — What the PRDs actually say

**Product:** NEXUS EXIT — Autonomous Software Product Retirement & Decommissioning Intelligence.
Tagline: _"Plan safely. Transition completely. Prove closure."_
Brand: lifecycle ring with controlled exit arrow — "retirement as a managed transition, not an abrupt deletion" (PRD Table 0).

**Promise (PRD §1, Table 0):** Reduce retirement cost, hidden-dependency risk, operational exposure, and audit uncertainty — while proving every retired asset is safely closed.

**Safety boundary (both docs, critical for honest copy):**

- NOT an unattended destructive automation tool. Agents discover/analyze/recommend/coordinate/verify; irreversible or high-impact actions require explicit approval, least-privilege/JIT credentials, change windows, rollback/containment.
- Fail closed when evidence/approvals/safety gates are missing. Agent cannot approve its own plan. Deterministic policy sits _outside_ the LLM.

**Problem → response (PRD Table 1):** incomplete inventory → reconcile CMDB/cloud/code/runtime/contracts/telemetry · unknown dependencies → confidence-labelled graph · fragmented process → orchestrated workflow+gates · data-retention ambiguity → policy archive/legal-hold/retrieval tests · no closure proof → shutdown checks + billing verification + signed evidence pack.

**8 personas (PRD Table 4):** CIO/Portfolio Leader, App/Product Owner, Enterprise Architect, Platform/SRE/Ops, Data Governance/Records, Security/Privacy, Finance/Procurement, Auditor/Risk.

**6 asset classes (PRD Table 5):** application/service, infrastructure/cloud, data stores/pipelines, SaaS/licenses, code/component, integration/endpoint — each with required evidence examples.

**9-stage workflow (PRD Table 6) vs 12-state machine (Eng Table 2) vs diagrams (§2.2):**
Discover → Assess → Decide → Plan → Prepare → Transition → Decommission → Validate → Close,
mapped to states DISCOVERED, ASSESSED, CASE_PROPOSED, PLAN_READY, REHEARSAL, READY_FOR_CHANGE, TRANSITIONING, CUTOVER_VALIDATED, DECOMMISSIONING, VERIFYING, CLOSED (+RETAIN/DEFERRED/PAUSED/ROLLBACK/REOPENED exits).

**11 agents (PRD Table 7):** Portfolio Discovery, Viability Intelligence, Dependency Cartographer, Retirement Architect, Transition Planner, Data Steward, Runbook Composer, Execution Orchestrator, Challenge/Red-Team, Independent Verification, Audit & Closure. Each: Understand → Decompose → Plan → Execute → Challenge → Verify → Refine → Final Gate (PRD §10).

**Scoring (PRD §11):** ROS (Retirement Opportunity, 0–100) and RRS (Retirement Risk, 0–100) are **separate — never collapsed**. Example thresholds: ROS ≥70 shortlist, 50–69 investigate, <50 defer; RRS ≥70 = enhanced review. ROS weights: low usage 15%, high cost 20%, overlap/replacement 20%, unsupported/EOL 15%, low strategic alignment 15%, redundancy/low criticality 15%. **Hard blockers:** legal hold, unknown critical consumer, unresolved high-criticality data, missing owner.

**Governance:** risk tiers 0–4 (Eng Table 6: read-only → planning → reversible → high-impact dual-control → irreversible/legal); controls: plan-then-execute, sandbox/allowlist, evidence capture with hashes, idempotency, pause/resume, kill switch, no silent exceptions (PRD Table 8).

**Screens (PRD Table 14 / Eng Table 7):** Portfolio Dashboard, Asset Dossier, Dependency Galaxy/Explorer, Case Builder, Transition Cockpit, Execution Control Room, Data Archive & Records, Closure & Audit Center.

**Architecture (Eng §2–3, Table 0–1):** Enterprise sources → Connector Gateway → Asset & Dependency Graph/Catalog → Agent Runtime (Plan·Challenge·Verify) → Policy & Approval Control Plane → Execution Sandbox; Workflow DB, Evidence Store, Event Bus beneath; Web UI on top. 11 logical services listed in Eng §3.

**Proof concepts in PRDs:** success metrics (≥90% candidate evidence coverage, 100% approval compliance, 100% closure evidence — PRD Table 3); failure modes + safeguards (Table 15, e.g. RET-T001…T012 in Eng Table 10); example closure certificate RETC-2026-00421 / Legacy Order Status API → Unified Order Gateway (PRD Table 20); roadmap Phase 0–5 (Table 17); business model = forecast vs _verified_ savings only.

**Embedded images (5, extracted and viewed):**

1. PRD brand lockup (ring + exit arrow, navy/teal).
2. PRD "Retirement Governance Workflow" — 7 boxes: Discover → Assess → Approve case → Plan migration & archive → Transition consumers → Shutdown in stages → Prove closure.
3. PRD "Agent Pipeline — Human-approved, evidence-driven" — 6 boxes: Inventory & evidence → Dependency mapping → Retirement readiness score → Migration & archive plan → Execution orchestration → Evidence & closure gate.
4. Eng "NEXUS EXIT" dashboard concept — Dependency & Retirement Opportunity Map (Legacy API, Consumer A, Batch Job, New Gateway, Archive) + readiness checklist. **Caption in image: "values are mock data, not actual portfolio metrics" (128 candidates, $4.8M, 17 high-risk, 23 in-flight).**
5. Eng reference architecture diagram (text overflows box edges in source — will redraw, not embed as-is).

---

## 2. CONSTRAIN — Boundaries for the Introduction page

| #   | Constraint                                                                                                                                                                                                                           | Source                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| C1  | This deliverable = **one interactive Introduction page** (first page of website), not the full enterprise app (8 screens, APIs, agents are _described_, not built).                                                                  | User ask; PRD §15/Appendix build prompt deferred |
| C2  | No claim of unattended/auto destructive retirement; every flow shows a human gate.                                                                                                                                                   | PRD §1, §7; Eng §1                               |
| C3  | ROS and RRS always shown separately; thresholds labelled "example, tenant-configurable".                                                                                                                                             | PRD §11                                          |
| C4  | All numbers from the dashboard concept labelled **Illustrative / mock**. No invented savings, %, or customer claims.                                                                                                                 | Eng image 4 caption; PRD §21                     |
| C5  | No fabricated evidence: every content block traceable to a PRD/Eng table (cited in §4 below).                                                                                                                                        | Eng §7 agent contract principle                  |
| C6  | Accessibility WCAG 2.2 AA target: keyboard-nav, focus-visible, labelled charts/graphs, `prefers-reduced-motion`.                                                                                                                     | PRD Table 18                                     |
| C7  | Brand: reuse navy/teal palette + ring/exit-arrow motif from PRD images; redraw flow/architecture diagrams as native SVG (crisp, responsive, accessible) instead of embedding low-res PNGs. Original brand PNG may be reused in hero. | PRD Table 0; Eng image 5 flaw                    |
| C8  | Static, no backend, no real data, no auth. Interactive = client-side only (tabs, steppers, sliders, graph hover, toggles).                                                                                                           | Ponytail: smallest complete thing                |

**Non-goals for this page:** login, live portfolio data, actual agent execution, pricing/buy CTAs beyond "request pilot"-style placeholder only if approved, multi-page site.

---

## 3. DECOMPOSE — Page sections (build order = reading order)

| §   | Section                                           | Purpose                                                                                                                                        | Interactivity                                                                                                       |
| --- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| S0  | Sticky nav + hero                                 | Brand lockup, tagline, promise, safety boundary line, CTA scroll-links                                                                         | Anchor nav, scroll-spy                                                                                              |
| S1  | The problem (5 rows)                              | Why retirement stalls; cost of zombie assets                                                                                                   | Table, hover highlight                                                                                              |
| S2  | **Traditional vs Agentic comparison** ⭐ core ask | Side-by-side across 8 dimensions (discovery, dependencies, decision, planning, data, execution, verification, closure) + "what breaks" callout | **Tab/toggle switch** Traditional ↔ NEXUS EXIT; per-row evidence chip                                               |
| S3  | End-to-end flow (9 stages)                        | Discover→…→Close with human gate per stage                                                                                                     | Clickable stepper; detail panel per stage (agent activity + human gate/output)                                      |
| S4  | Agent pipeline (11 agents)                        | Who does what; Challenge + Independent Verification highlighted as blockers                                                                    | Clickable agent cards → detail (responsibilities, outputs/controls, forbidden behaviour)                            |
| S5  | Scoring: ROS vs RRS                               | Two separate dials; weights bar; hard-blocker flags                                                                                            | Interactive sliders → banding (shortlist/investigate/defer; enhanced review) + blocker toggles that force "BLOCKED" |
| S6  | Dependency Galaxy (mini)                          | Legacy API example graph (from Eng dashboard image)                                                                                            | SVG graph: hover node, toggle direct/transitive, unknowns flagged                                                   |
| S7  | Governance & risk tiers                           | Tiers 0–4 ladder; kill-switch/pause/idempotency controls                                                                                       | Tier selector accordion                                                                                             |
| S8  | Personas & asset classes                          | 8 personas (JTBD) + 6 asset classes with required evidence                                                                                     | Filterable tabs/cards                                                                                               |
| S9  | Failure modes & safeguards                        | 8 failure→safeguard rows (Table 15)                                                                                                            | Table with expandable rows                                                                                          |
| S10 | Dashboard preview + architecture                  | Redrawn mock dashboard (labelled mock) + reference architecture SVG                                                                            | Static visuals, labelled illustrative                                                                               |
| S11 | Proof: closure certificate example                | RETC-2026-00421 worked example                                                                                                                 | Certificate card mock                                                                                               |
| S12 | Roadmap + metrics + Final Gate                    | Phase 0–5 timeline; success-metric targets; Definition of Done (10 bullets) condensed                                                          | Timeline; checklist                                                                                                 |
| S13 | Footer                                            | Sources note ("Concept based on PRD v1.0, 31 Dec 2026"), mock-data disclaimer                                                                  | —                                                                                                                   |

Comparison content (S2) — draft rows, each traceable:
Discovery: manual CMDB spreadsheets, stale → multi-source reconciliation with provenance & freshness (FR-01/02) · Dependencies: undocumented, found by outage → typed graph w/ confidence + unknowns (FR-04) · Decision: gut feel / low-use-only → ROS+RRS separate, explainable, owner-validated (FR-03/05) · Planning: ad-hoc tasks → versioned migration+archive+rollback plan (FR-06) · Data: delete-and-pray → policy-led archive, legal hold, retrieval test (FR-06) · Execution: big-bang shutdown → dry-run/canary/dual-run/staged, allowlisted, idempotent (FR-08) · Verification: "we think it's off" → independent checks: traffic/jobs/IAM/DNS/billing (FR-09) · Closure: ticket closed → signed tamper-evident certificate + CMDB/billing reconciliation (FR-10).

---

## 4. PLAN — Design specification

**4.1 Visual system (from PRD images):** navy `#1b4f6e`-family headings, teal `#14a08c`-family accents/arrows, pale blue `#dbeef7`, mint `#e0f2ec`, cream `#fdf0dc`, lavender `#ece8f6` stage fills (exact sampled palette finalised at build). Sans-serif (system stack — no webfont dependency). Ring+exit-arrow logo mark drawn in SVG.

**4.2 Layout:** single scrolling page, max-width container, 12-col → 1-col collapse <768px; sticky top nav (Portfolio·Workflow·Agents·Scoring·Governance·Proof anchors); hero with brand lockup; sections S1–S13 above in order; generous whitespace, card-based tables that become stacked cards on mobile.

**4.3 Interactive components (vanilla JS, no framework — see Alternatives):**

1. Traditional/Agentic toggle (S2) — segmented control, `aria-pressed`, keyboard arrow support.
2. Stepper (S3) — 9 stages, click/arrow-key, detail panel updates, progress line.
3. Agent explorer (S4) — 11 cards, selected detail pane incl. "cannot self-approve" note for Challenge/Verifier.
4. ROS/RRS simulator (S5) — two sliders + 4 blocker checkboxes; output band + blocking message; disclaimer "example thresholds".
5. Dependency graph (S6) — inline SVG, node hover/focus tooltip, direct/transitive toggle dims edges.
6. Tier accordion (S7), persona/asset tabs (S8), failure-row expanders (S9) — `<details>`-style accessible patterns.
   All motion respects `prefers-reduced-motion`; every chart/graph has text alternative (`aria-label` + visually-hidden table/description).

**4.4 Imagery:** reuse PRD brand PNG in hero (or SVG redraw — decision at gate); redraw workflow, pipeline, architecture, dashboard as SVG/HTML labelled "Illustrative". Do **not** embed Eng architecture PNG (text overflow) or present dashboard PNG numbers without mock label.

**4.5 Content traceability:** each section cites source (e.g. "PRD Table 6") in small print — doubles as evidence-discipline demo, matching product principle "confidence and provenance always visible".

**4.6 Files (after approval, Option A):**

```
index.html          # whole page (sections S0–S13)
assets/brand.png    # extracted PRD brand lockup (or SVG inline — TBD at gate)
styles.css          # design tokens + layout + responsive + a11y
app.js              # toggle/stepper/sliders/graph/tabs (~vanilla, no deps)
README.md           # how to open (double-click / any static server), mock-data note
```

Verify: open in browser, keyboard-only pass, 375px + 1280px widths, reduced-motion, no console errors, links/anchors all resolve. No build step, no tests framework (one-off manual checklist in Challenge phase).

---

## 5. ALTERNATIVES CONSIDERED

| Option                                          | What                                            | Pros                                                                                                                               | Cons                                                                                               | Verdict                                   |
| ----------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **A. Single static page (HTML/CSS/vanilla JS)** | `index.html`+`styles.css`+`app.js`, zero deps   | Fastest to review/iterate; works offline by double-click; trivial to later port into React/Next; matches "introduction page" scope | Inline SVG graphs hand-authored; state lives in JS                                                 | ✅ **Recommended (ponytail)**             |
| B. Vite + React SPA                             | Componentised, ready for real app screens later | Scales to 8 product screens; team-familiar                                                                                         | Build toolchain, deps, slower first review; overkill for one intro page                            | Defer until page 2+ approved              |
| C. Next.js                                      | SSR/SEO-ready marketing site                    | Best if public marketing launch imminent                                                                                           | Heaviest; needs signing/hosting decisions not in PRD                                               | Only if user commits to public launch now |
| D. Embed PRD PNG diagrams as-is                 | Fastest visuals                                 | Zero redraw                                                                                                                        | Low-res on retina, inaccessible, Eng architecture text overflows, dashboard mock numbers look real | ❌ Rejected (except brand lockup)         |

**Open choices needing approval (see Final Gate questions):** stack A/B/C · brand PNG vs SVG redraw · include S10 architecture + S11 certificate on intro page or defer to page 2 · CTA presence/type.

---

## 6. CHALLENGE — Adversarial review of this plan (self red-team)

1. **PRD internal inconsistencies to not paper over:** agent count 11 (PRD) vs 10 (Eng Table 5 — Execution Orchestrator folded in); workflow shown as 9 stages / 7 boxes / 6 pipeline boxes / 12 states. Plan handles by showing 9-stage flow + 12-state mapping note, and 11 agents with Eng-contract details. _Risk if ignored: page contradicts its own sources._
2. **Mock-data risk:** dashboard numbers (128 / $4.8M…) are explicitly mock. Page must label every such figure "Illustrative". No "% savings" claims anywhere — PRD §21 requires verified post-retirement reconciliation.
3. **Over-claim risk:** thresholds (ROS≥70, RRS≥70) are _examples_; ≥90%/100% metrics are _targets_. Copy must say "example/target", never "guaranteed".
4. **"Autonomous" misreading:** hero must pair "autonomous discovery/analysis/verification" with "human-approved irreversible actions" in the same viewport (PRD §1), else page misrepresents product safety boundary.
5. **Scope creep:** Eng pack's Appendix build prompt asks for full app (APIs, agents, tenants). Building that now would blow the ask ("first let us build an Introduction page"). Explicitly deferred.
6. **A11y risk:** graph/stepper/sliders are the failure-prone parts → keyboard patterns + text alternatives budgeted in §4.3, not bolted on.
7. **Image quality:** Eng architecture PNG text overflows boxes — redraw required (cost: ~1 diagram). PRD workflow/pipeline PNGs are legible but non-responsive → redraw as SVG regardless.

---

## 7. EXECUTE (only after approval) — build sequence

1. Extract/copy brand asset; set design tokens (palette above).
2. Scaffold `index.html` skeleton S0→S13 with traceability footnotes.
3. Fill S1, S2 (comparison), S8 tables from PRD tables verbatim-condensed.
4. Build S3 stepper + S4 agent explorer + S5 ROS/RRS simulator (JS).
5. Build S6 SVG dependency graph; S10 redrawn dashboard/architecture; S11 certificate card.
6. Styles/responsive/a11y pass; wire nav scroll-spy.
7. Challenge pass: keyboard-only run, mobile width, reduced-motion, mock-label audit, claim audit vs §2 constraints C2–C5.
8. Final Gate checklist (§8) → present for user review; iterate content before any page-2 work.

Estimated size: 1 HTML file (~1,200 lines incl. SVG), 1 CSS (~600 lines), 1 JS (~300 lines). No dependencies.

---

## 8. FINAL GATE — Definition of Done for the Introduction page

- [ ] All sections S0–S13 present; Traditional vs Agentic comparison prominent (S2) and after hero/problem.
- [ ] Every stage/agent/score claim traceable to PRD/Eng table (footnote per section).
- [ ] ROS≠RRS everywhere; thresholds labelled example; hard blockers demonstrable in simulator.
- [ ] Human gate visible in every flow; no auto-delete/autonomous-shutdown claim.
- [ ] Mock/illustrative labelling on dashboard + certificate; zero invented metrics.
- [ ] Keyboard operable, focus visible, reduced-motion honoured, graph/stepper have text alternatives; works at 375px and 1280px; zero console errors.
- [ ] Opens by double-click (no build/server required) — Option A.
- [ ] **User approval of this plan recorded before any file above is created.**

### Approval needed to proceed

1. Stack: **A static (recommended)** / B React+Vite / C Next.js
2. Brand asset: reuse PRD brand PNG / redraw as inline SVG
3. Scope of page 1: full S0–S13 / trim S10–S11 (architecture + certificate) to page 2
4. CTA: none / "Explore the workflow" scroll-only / placeholder "Request a pilot" (non-functional)

_No website files will be created until these are answered._
