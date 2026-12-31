import { useState } from 'react';
import Workspace from './Workspace.jsx';

/* Data traceable to PRD / Engineering Design Pack v1.0 (31 Dec 2026). See footnotes per section. */

const PROBLEMS = [
  [
    'Incomplete asset inventory',
    'Unknown scope and hidden spend',
    'Reconcile CMDB, cloud, code, runtime, contracts, and telemetry',
  ],
  [
    'Unknown dependencies',
    'Outages or failed downstream processes',
    'Build a dependency graph with confidence and source evidence',
  ],
  [
    'Fragmented retirement process',
    'Long lead time and missed approvals',
    'Workflow orchestration, owners, gates, and milestone tracking',
  ],
  [
    'Data retention ambiguity',
    'Legal, privacy, and audit exposure',
    'Policy-based archive, legal hold, retention, and retrieval checks',
  ],
  [
    'No closure proof',
    'Zombie resources and recurring cost',
    'Technical shutdown checks, billing verification, signed evidence pack',
  ],
];

const COMPARISON = [
  [
    'Discovery',
    'Spreadsheet CMDB, stale inventories, manual hunts for orphaned systems',
    'Multi-source reconciliation across CMDB, cloud, code, runtime, contracts & telemetry — with provenance and freshness on every asset',
    'FR-01 · FR-02',
  ],
  [
    'Dependencies',
    'Undocumented links discovered by outage; "who still calls this?" answered by hope',
    'Typed dependency & consumer graph with confidence, last-seen time and explicit unknowns; blast radius before any decision',
    'FR-04',
  ],
  [
    'Retirement decision',
    'Gut feel — or low usage alone (misses seasonality & hidden consumers)',
    'ROS (opportunity) and RRS (risk) scored separately, explainable, owner-validated. Low use ≠ retire.',
    'FR-03 · FR-05',
  ],
  [
    'Planning',
    'Ad-hoc tasks, no rollback, owners unclear',
    'Versioned migration + consumer-transition + archive plan: tasks, owners, tests, comms and rollback/containment',
    'FR-06',
  ],
  [
    'Data & records',
    'Delete-and-pray — or keep everything forever, just in case',
    'Policy-led disposition: classification, retention, legal hold, encrypted archive and retrieval rehearsal before anything is destroyed',
    'FR-06',
  ],
  [
    'Execution',
    'Big-bang shutdown in a quiet weekend window',
    'Dry-run → rehearsal → canary / dual-run → staged shutdown. Allowlisted tools, idempotent actions, pause & kill-switch',
    'FR-08',
  ],
  [
    'Verification',
    '"We think it\'s off." No independent check.',
    'Independent verifier checks residual traffic, jobs, integrations, IAM, DNS, resources, backups & billing — with evidence, not agent claims',
    'FR-09',
  ],
  [
    'Closure & savings',
    'Ticket closed; licences keep renewing; zombie cloud spend continues',
    'Signed, tamper-evident closure certificate; CMDB updated; forecast savings reconciled against actual invoices',
    'FR-10 · FR-12',
  ],
];

const STAGES = [
  [
    'Discover',
    'Ingest inventory, usage, contracts, telemetry and owners',
    'Candidate list with source evidence',
  ],
  [
    'Assess',
    'Calculate viability, risk, dependency impact and overlap',
    'Owner validates assumptions',
  ],
  [
    'Decide',
    'Generate options: retain · remediate · consolidate · retire',
    'Portfolio board approves the retirement case',
  ],
  [
    'Plan',
    'Dependency migration, consumer transition, archive & runbook',
    'Architecture, data, security & operations sign-off',
  ],
  [
    'Prepare',
    'Test migration, validate archive/retrieval, notify consumers, schedule change',
    'Change approval & readiness gate',
  ],
  [
    'Transition',
    'Route consumers, migrate workloads, observe dual-run / canary',
    'Cutover owner confirms acceptance',
  ],
  [
    'Decommission',
    'Disable in stages, revoke credentials, remove resources, terminate contracts',
    'High-risk shutdown approval (dual control)',
  ],
  [
    'Validate',
    'Check residual traffic, jobs, DNS, IAM, billing, backups & archive integrity',
    'Independent verification + owner sign-off',
  ],
  [
    'Close',
    'Compile evidence, mark lifecycle state, update CMDB & records',
    'Final Gate · closure certificate issued',
  ],
];

const AGENTS = [
  [
    'Portfolio Discovery',
    'Correlates inventories, telemetry, ownership, contract & spend records',
    'Candidate records · source links · conflict detection',
    'Invent ownership or asset presence',
  ],
  [
    'Viability Intelligence',
    'Evaluates strategic fit, support status, economics, usage, risk & redundancy',
    'Transparent ROS, factor breakdown, confidence & rationale',
    'Treat a score as automatic retirement approval',
  ],
  [
    'Dependency Cartographer',
    'Builds upstream/downstream graph: services, consumers, data, jobs, APIs, owners',
    'Impact graph · critical path · confidence · unknowns',
    'Declare the graph complete without a coverage caveat',
  ],
  [
    'Retirement Architect',
    'Proposes target-state replacement, consolidation or retirement options',
    'Decision brief & migration strategy',
    'Assume replacement parity without evidence',
  ],
  [
    'Transition Planner',
    'Sequences consumer moves, compatibility changes, comms, tests & cutover',
    'Task plan · timeline · rollback · readiness checklist',
    'Skip rehearsal or rollback planning',
  ],
  [
    'Data Steward',
    'Determines archival, retention, legal hold, access, encryption & disposition',
    'Data plan & policy exceptions',
    'Recommend deletion while a legal hold is unresolved',
  ],
  [
    'Runbook Composer',
    'Generates controlled scripts/runbooks from approved templates',
    'Versioned commands · dry-run results · execution scope',
    'Use arbitrary commands or put secrets in text',
  ],
  [
    'Execution Orchestrator',
    'Manages tasks, windows, gates, limited actions & retries',
    'Durable state machine · logs · action receipts',
    'Execute outside the approved scope or window',
  ],
  [
    'Challenge / Red Team',
    'Finds overlooked consumers, shared assets, seasonal use, legal risks & unsafe assumptions',
    'Adversarial findings · blocking checklist — can block progression',
    "Rubber-stamp the plan or share the planner's assumptions",
  ],
  [
    'Independent Verification',
    'Validates migration, residual traffic, shutdown, archive access & cost removal',
    'Evidence-backed pass / fail with exceptions',
    'Accept agent claims without external signals',
  ],
  [
    'Audit & Closure',
    'Packages decision history, approvals, evidence, control mapping & savings',
    'Closure certificate & audit bundle',
    'Issue a certificate before the policy gate passes',
  ],
];

const ROS_WEIGHTS = [
  ['Low / declining business usage', 15],
  ['High operating / licensing cost', 20],
  ['Capability overlap / replacement available', 20],
  ['Unsupported / end-of-life status', 15],
  ['Low strategic alignment', 15],
  ['Operational redundancy / low criticality', 15],
];

const BLOCKERS = [
  'Legal hold',
  'Unknown critical consumer',
  'Unresolved high-criticality data',
  'Missing accountable owner',
];

const TIERS = [
  [
    'Tier 0 — Read-only',
    'Inventory scan, usage analysis',
    'Connector owner / tenant policy',
    'Read-only credentials · rate limits',
  ],
  ['Tier 1 — Planning', 'Draft migration & runbook', 'Asset-owner review', 'No production writes'],
  [
    'Tier 2 — Reversible change',
    'Route traffic, enable parallel service, reversible config',
    'Service owner + change manager + operations',
    'Approved window · canary · rollback trigger',
  ],
  [
    'Tier 3 — High impact',
    'Disable endpoint, stop job, revoke identity, remove resources',
    'Business owner + security + change manager + platform owner · dual control',
    'Exact scope · time-bound JIT token · staged execution',
  ],
  [
    'Tier 4 — Irreversible / data disposition',
    'Destroy retained source, delete records, terminate vendor contract',
    'Legal/data authority + business owner + finance/vendor owner + designated approver',
    'Manual or separately approved workflow · legal hold blocks',
  ],
];

const PERSONAS = [
  [
    'CIO / IT Portfolio Leader',
    'Prioritise spend, technical debt & risk',
    'Portfolio heatmap · savings forecast · decision brief',
  ],
  [
    'Application / Product Owner',
    'Own the lifecycle decision & consumer impact',
    'Candidate dossier · transition tasks · approvals',
  ],
  [
    'Enterprise Architect',
    'Understand capability overlap & target state',
    'Architecture graph · replacement mapping · standards',
  ],
  [
    'Platform / SRE / Operations',
    'Execute safe cutover & shutdown',
    'Runbooks · change windows · telemetry gates · rollback',
  ],
  [
    'Data Governance / Records',
    'Preserve records & enforce retention',
    'Archive policy · legal holds · retrieval tests · disposition evidence',
  ],
  [
    'Security / Privacy',
    'Assess exposure & validate controls',
    'Access review · secrets removal · vulnerability & data checks',
  ],
  [
    'Finance / Procurement',
    'Validate licences, contracts & savings',
    'TCO · renewal dates · termination clauses · realised savings',
  ],
  [
    'Auditor / Risk',
    'Review decisions & closure proof',
    'Immutable timeline · evidence export · control mapping',
  ],
];

const ASSETS = [
  [
    'Application / service',
    'Owner, business capability, usage, SLA, incidents, cost, lifecycle status',
  ],
  [
    'Infrastructure / cloud',
    'Resource IDs, utilisation, tags, billing, network links, backups, IAM',
  ],
  [
    'Data stores / pipelines',
    'Data classification, lineage, consumers, retention, legal hold, restore test',
  ],
  [
    'SaaS / licences',
    'Contract, renewal, usage, seats, export options, vendor termination requirements',
  ],
  [
    'Code / component',
    'Repository, package usage, runtime references, API consumers, release history',
  ],
  [
    'Integration / endpoint',
    'Traffic, caller identity, interface contracts, consumer inventory, error rates',
  ],
];

const FAILURES = [
  [
    'Undiscovered consumer appears',
    'Stop shutdown, restore service if possible, update graph, require new approval',
  ],
  [
    'Migration validation fails',
    'Block cutover; retain source; open remediation task; re-run rehearsal',
  ],
  [
    'Archive retrieval or integrity fails',
    'Block source destruction; replicate archive; re-test with independent verifier',
  ],
  [
    'Unexpected traffic after disablement',
    'Automatic pause/rollback threshold; notify owner & SRE; preserve evidence',
  ],
  [
    'Connector data is stale or conflicting',
    'Mark uncertainty, reconcile the source of truth, prohibit critical decisions on stale evidence',
  ],
  [
    'Agent proposes an out-of-scope command',
    'Policy engine rejects it; record the violation; isolate the agent session',
  ],
  ['Owner or approver unavailable', 'Escalate or defer — no bypass based on schedule pressure'],
  [
    'Savings forecast not realised',
    'Post-close finance reconciliation; feed the learning back into the scoring model',
  ],
];

const PHASES = [
  [
    'Phase 0 — Foundation',
    'Asset ingestion, canonical model, dashboard, evidence provenance',
    'Inventory-quality baseline & access controls',
  ],
  [
    'Phase 1 — Intelligence',
    'Candidate discovery, viability scoring, dependency graph, explainable dossier',
    'Owner-validated shortlist & risk report',
  ],
  [
    'Phase 2 — Planning',
    'Retirement case, transition plan, archive policy, workflow approvals',
    'Approved end-to-end plan & rehearsal checklist',
  ],
  [
    'Phase 3 — Controlled execution',
    'Dry-run, staged orchestration, change integration, rollback controls',
    'Pilot execution with no critical control gaps',
  ],
  [
    'Phase 4 — Closure assurance',
    'Independent verification, closure certificate, savings reconciliation',
    'Auditable retirements & residual-resource proof',
  ],
  [
    'Phase 5 — Optimisation',
    'Portfolio forecasting, learning from outcomes, advanced agent teams',
    'Measured portfolio improvement & scalable governance',
  ],
];

const GRAPH_NODES = [
  {
    id: 'legacy',
    label: 'Legacy Order Status API',
    sub: 'retirement candidate',
    x: 120,
    y: 170,
    kind: 'candidate',
  },
  { id: 'consumerA', label: 'Consumer A', sub: 'direct consumer', x: 360, y: 80, kind: 'node' },
  { id: 'batch', label: 'Batch Job', sub: 'scheduled job', x: 360, y: 260, kind: 'node' },
  {
    id: 'gateway',
    label: 'Unified Order Gateway',
    sub: 'target state',
    x: 600,
    y: 170,
    kind: 'target',
  },
  {
    id: 'archive',
    label: 'Encrypted Archive',
    sub: 'retention + retrieval test',
    x: 600,
    y: 320,
    kind: 'node',
  },
  {
    id: 'unknown',
    label: 'Unknown consumer?',
    sub: 'explicit unknown — blocks Tier 3+',
    x: 600,
    y: 60,
    kind: 'unknown',
  },
];
const GRAPH_EDGES = [
  ['legacy', 'consumerA', 'direct'],
  ['legacy', 'batch', 'direct'],
  ['legacy', 'archive', 'direct'],
  ['consumerA', 'gateway', 'transitive'],
  ['batch', 'gateway', 'transitive'],
  ['legacy', 'unknown', 'direct'],
];

function SectionHead({ kicker, title, intro, source }) {
  return (
    <header className="sec-head">
      <p className="kicker">{kicker}</p>
      <h2>{title}</h2>
      <p className="intro">{intro}</p>
      {source && <p className="source">Source: {source}</p>}
    </header>
  );
}

export default function App() {
  const [view, setView] = useState('intro');
  const [mode, setMode] = useState('agentic');
  const [stage, setStage] = useState(0);
  const [agent, setAgent] = useState(2);
  const [ros, setRos] = useState(72);
  const [rrs, setRrs] = useState(38);
  const [blocked, setBlocked] = useState([]);
  const [graphMode, setGraphMode] = useState('all');
  const [activeNode, setActiveNode] = useState('legacy');
  const [persona, setPersona] = useState(0);
  const [tierOpen, setTierOpen] = useState(3);
  const [openFailure, setOpenFailure] = useState(0);

  const rosBand = ros >= 70 ? 'Review shortlist' : ros >= 50 ? 'Investigate' : 'Defer';
  const rrsBand =
    rrs >= 70
      ? 'Enhanced review · restricted execution'
      : rrs >= 40
        ? 'Standard enhanced checks'
        : 'Normal gates';
  const isBlocked = blocked.length > 0;
  const nodeById = Object.fromEntries(GRAPH_NODES.map((n) => [n.id, n]));
  const active = nodeById[activeNode];

  if (view === 'workspace') return <Workspace onBack={() => setView('intro')} />;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <nav className="topnav" aria-label="Sections">
        <a href="#top" className="brand-mini">
          <span className="ring" aria-hidden="true" />
          NEXUS <b>EXIT</b>
        </a>
        <span className="nav-links">
          <a href="#problem">Problem</a>
          <a href="#compare">Traditional vs Agentic</a>
          <a href="#flow">Workflow</a>
          <a href="#agents">Agents</a>
          <a href="#scoring">Scoring</a>
          <a href="#governance">Governance</a>
          <a href="#proof">Proof</a>
          <button type="button" className="ws-nav-open" onClick={() => setView('workspace')}>
            Open workspace →
          </button>
        </span>
      </nav>

      <main id="main">
        {/* S0 HERO */}
        <section className="hero" id="top" aria-labelledby="hero-h">
          <div className="hero-copy">
            <p className="eyebrow">Autonomous Software Product Retirement &amp; Decommissioning</p>
            <h1 id="hero-h">
              Plan safely. Transition completely.
              <br />
              Prove closure.
            </h1>
            <p className="lede">
              Enterprises accumulate redundant, unsupported, underused and costly software — but
              retiring it blind causes outages, data loss and broken integrations. NEXUS EXIT turns
              fragmented end-of-life work into a governed, evidence-backed lifecycle programme.
            </p>
            <p className="safety">
              <strong>Autonomous where it is safe, human where it matters:</strong> agents discover,
              analyse, recommend, coordinate and verify. Irreversible or high-impact actions always
              require explicit approval, least-privilege credentials, a change window and a
              rollback/containment plan.
            </p>
            <div className="hero-ctas">
              <a className="btn primary" href="#compare">
                See Traditional vs Agentic ↓
              </a>
              <a className="btn ghost" href="#flow">
                Walk the 9-stage flow
              </a>
              <button type="button" className="btn ghost" onClick={() => setView('workspace')}>
                Open product workspace →
              </button>
            </div>
            <ul className="hero-evidence">
              <li>
                <b>Evidence before recommendation</b> — confidence &amp; provenance always visible
              </li>
              <li>
                <b>Fail closed</b> — missing evidence, approvals or gates stop the workflow
              </li>
              <li>
                <b>No self-approval</b> — planner, challenger and verifier are separate roles
              </li>
            </ul>
          </div>
          <figure className="hero-brand">
            <img
              src="brand.png"
              alt="NEXUS EXIT — lifecycle ring with a controlled exit arrow. Autonomous Product Retirement. Plan safely. Transition completely. Prove closure."
            />
            <figcaption>
              Brand concept: retirement as a managed transition, not an abrupt deletion.{' '}
              <span className="source">PRD Table 0</span>
            </figcaption>
          </figure>
        </section>

        {/* S1 PROBLEM */}
        <section id="problem" aria-labelledby="problem-h">
          <SectionHead
            kicker="01 · The problem"
            title="Retirement stalls because five things are missing"
            source="PRD §3, Table 1"
            intro="Premature retirement can cause outages, data loss, regulatory violations and broken integrations — so organisations delay, and zombie assets keep costing money and carrying risk."
          />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Problem</th>
                  <th>Business impact</th>
                  <th>NEXUS EXIT response</th>
                </tr>
              </thead>
              <tbody>
                {PROBLEMS.map((r) => (
                  <tr key={r[0]}>
                    {r.map((c) => (
                      <td key={c}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* S2 COMPARISON */}
        <section id="compare" aria-labelledby="compare-h">
          <SectionHead
            kicker="02 · Traditional vs Agentic"
            title="Same retirement. Completely different evidence."
            intro="Toggle between the manual status quo and the NEXUS EXIT approach across the eight moments where retirements usually succeed or fail."
            source="PRD Tables 1, 6–8, 11 (FR-01…FR-12)"
          />
          <div className="segmented" role="group" aria-label="Comparison mode">
            <button
              type="button"
              aria-pressed={mode === 'traditional'}
              className={mode === 'traditional' ? 'sel' : ''}
              onClick={() => setMode('traditional')}
            >
              Traditional approach
            </button>
            <button
              type="button"
              aria-pressed={mode === 'agentic'}
              className={mode === 'agentic' ? 'sel' : ''}
              onClick={() => setMode('agentic')}
            >
              NEXUS EXIT · Agentic
            </button>
          </div>
          <div className="compare-grid">
            {COMPARISON.map((r) => (
              <article className={`compare-card ${mode}`} key={r[0]}>
                <h3>
                  {r[0]} <span className="chip">{r[3]}</span>
                </h3>
                <p>{mode === 'traditional' ? r[1] : r[2]}</p>
              </article>
            ))}
          </div>
          <p className="callout danger">
            <strong>What breaks first in the traditional path:</strong> an undocumented consumer
            appears after shutdown (PRD Table 15). NEXUS EXIT treats that as an explicit unknown in
            the graph — and a hard blocker, not a surprise.
          </p>
        </section>

        {/* S3 FLOW */}
        <section id="flow" aria-labelledby="flow-h">
          <SectionHead
            kicker="03 · End-to-end flow"
            title="Nine stages, a human gate at every one"
            intro="Click or arrow through the stages. Agents do the legwork; accountable humans own each gate. The underlying state machine (Eng. Table 2) adds PAUSED, ROLLBACK and REOPENED exits — a case can always stop safely."
            source="PRD Table 6 · Eng. Table 2"
          />
          <ol className="stepper">
            {STAGES.map((s, i) => (
              <li key={s[0]}>
                <button
                  type="button"
                  className={`step ${i === stage ? 'on' : ''}`}
                  aria-current={i === stage ? 'step' : undefined}
                  onClick={() => setStage(i)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') setStage(Math.min(8, i + 1));
                    if (e.key === 'ArrowLeft') setStage(Math.max(0, i - 1));
                  }}
                >
                  <span className="step-n">{i + 1}</span>
                  {s[0]}
                </button>
              </li>
            ))}
          </ol>
          <div className="detail-panel" role="status">
            <div>
              <h3>
                Stage {stage + 1} — {STAGES[stage][0]}
              </h3>
              <p>
                <b>Agent / system:</b> {STAGES[stage][1]}
              </p>
            </div>
            <div className="gate-box">
              <span className="gate-label">Human gate / output</span>
              <p>{STAGES[stage][2]}</p>
            </div>
          </div>
          <svg
            className="flow-svg"
            viewBox="0 0 1000 150"
            role="img"
            aria-label="Diagram: Discover candidate, Assess value risk and impact, Approve retirement case, Plan migration and archive, Transition consumers, Shutdown in stages, Prove closure."
          >
            {[
              'Discover candidate',
              'Assess value, risk & impact',
              'Approve retirement case',
              'Plan migration & archive',
              'Transition consumers',
              'Shutdown in stages',
              'Prove closure',
            ].map((t, i) => (
              <g key={t}>
                <rect
                  x={10 + i * 142}
                  y={45}
                  width={128}
                  height={64}
                  rx={12}
                  className={`fb f${i % 4}`}
                />
                <text x={74 + i * 142} y={72} textAnchor="middle" className="ft">
                  {t.split(' ')[0]}
                </text>
                <text x={74 + i * 142} y={92} textAnchor="middle" className="ft">
                  {t.split(' ').slice(1).join(' ')}
                </text>
                {i < 6 && (
                  <path
                    d={`M${140 + i * 142} 77 h14 m-6 -5 l6 5 -6 5`}
                    className="arrow"
                    fill="none"
                  />
                )}
              </g>
            ))}
          </svg>
        </section>

        {/* S4 AGENTS */}
        <section id="agents" aria-labelledby="agents-h">
          <SectionHead
            kicker="04 · Agent pipeline"
            title="Eleven specialised agents — two of them exist to say “no”"
            intro="Every agent follows Understand → Decompose → Plan → Execute (permitted analysis only) → Challenge → Verify → Refine → Final Gate, and returns structured, evidence-cited artifacts — never free-form assertions. The Challenge agent operates independently and can block progression."
            source="PRD §9–10, Table 7 · Eng. Table 5"
          />
          <div className="agent-layout">
            <div className="agent-list" role="list">
              {AGENTS.map((a, i) => (
                <button
                  type="button"
                  key={a[0]}
                  className={`agent-btn ${i === agent ? 'on' : ''} ${i === 8 || i === 9 ? 'guard' : ''}`}
                  aria-pressed={i === agent}
                  onClick={() => setAgent(i)}
                >
                  <span>{a[0]}</span>
                  {(i === 8 || i === 9) && <em>independent blocker</em>}
                </button>
              ))}
            </div>
            <article className="detail-panel tall" role="status">
              <h3>{AGENTS[agent][0]}</h3>
              <p>
                <b>Responsibilities:</b> {AGENTS[agent][1]}
              </p>
              <p>
                <b>Required output:</b> {AGENTS[agent][2]}
              </p>
              <p className="forbidden">
                <b>Forbidden:</b> {AGENTS[agent][3]}
              </p>
              <p className="note">
                If required evidence is absent, the agent returns <code>NEEDS_EVIDENCE</code> and
                stops. It never self-approves, broadens its tool scope, or claims success without a
                signed tool receipt. <span className="source">Eng. §7</span>
              </p>
            </article>
          </div>
        </section>

        {/* S5 SCORING */}
        <section id="scoring" aria-labelledby="scoring-h">
          <SectionHead
            kicker="05 · Viability & risk scoring"
            title="Two scores. Never one."
            intro="Opportunity and risk are deliberately kept separate — a high-opportunity asset can still be far too risky to touch. Drag the example sliders and tick blockers to see the gates react. Thresholds below are the PRD's suggested starting model; they are tenant-configurable."
            source="PRD §11, Tables 9–10"
          />
          <div className="score-grid">
            <div className="score-card">
              <label htmlFor="ros">
                Retirement Opportunity (ROS): <b>{ros}</b>
              </label>
              <input
                id="ros"
                type="range"
                min="0"
                max="100"
                value={ros}
                onChange={(e) => setRos(+e.target.value)}
              />
              <p className="band">
                → <b>{rosBand}</b>{' '}
                <span className="source">(≥70 shortlist · 50–69 investigate · &lt;50 defer)</span>
              </p>
              <div className="weights">
                {ROS_WEIGHTS.map(([w, v]) => (
                  <div className="weight" key={w}>
                    <span>{w}</span>
                    <div className="bar">
                      <i style={{ width: `${v * 5}%` }} />
                    </div>
                    <b>{v}%</b>
                  </div>
                ))}
              </div>
            </div>
            <div className="score-card">
              <label htmlFor="rrs">
                Retirement Risk (RRS): <b>{rrs}</b>
              </label>
              <input
                id="rrs"
                type="range"
                min="0"
                max="100"
                value={rrs}
                onChange={(e) => setRrs(+e.target.value)}
              />
              <p className="band">
                → <b>{rrsBand}</b>{' '}
                <span className="source">(≥70: enhanced review, restricted execution)</span>
              </p>
              <fieldset>
                <legend>Hard blockers (any one stops progression)</legend>
                {BLOCKERS.map((b) => (
                  <label key={b} className="check">
                    <input
                      type="checkbox"
                      checked={blocked.includes(b)}
                      onChange={() =>
                        setBlocked((prev) =>
                          prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]
                        )
                      }
                    />{' '}
                    {b}
                  </label>
                ))}
              </fieldset>
            </div>
          </div>
          <p className={`callout ${isBlocked ? 'danger' : 'ok'}`} role="status">
            {isBlocked ? (
              <>
                ⛔ <b>BLOCKED:</b> {blocked.join(' · ')} — workflow pauses; no shutdown path exists
                until resolved or formally excepted.
              </>
            ) : (
              <>
                ✅ No hard blockers selected. Scoring{' '}
                <b>prioritises review — it never authorises shutdown</b>. Even a perfect score needs
                owner validation, a retirement case and sign-offs.
              </>
            )}
          </p>
        </section>

        {/* S6 GRAPH */}
        <section id="graph" aria-labelledby="graph-h">
          <SectionHead
            kicker="06 · Dependency galaxy"
            title="See the blast radius before you touch anything"
            intro="Worked example from the Engineering Pack: a legacy API with direct consumers, transitive paths to its replacement, an archive target — and one explicit unknown."
            source="Eng. image 1 · PRD FR-04"
          />
          <div className="segmented" role="group" aria-label="Graph edges">
            <button
              type="button"
              aria-pressed={graphMode === 'all'}
              className={graphMode === 'all' ? 'sel' : ''}
              onClick={() => setGraphMode('all')}
            >
              Direct + transitive
            </button>
            <button
              type="button"
              aria-pressed={graphMode === 'direct'}
              className={graphMode === 'direct' ? 'sel' : ''}
              onClick={() => setGraphMode('direct')}
            >
              Direct only
            </button>
          </div>
          <div className="graph-layout">
            <svg
              className="graph-svg"
              viewBox="0 0 760 380"
              role="img"
              aria-label="Dependency graph: Legacy Order Status API connects to Consumer A, a Batch Job, an encrypted archive and one unknown consumer. Consumer A and the Batch Job both lead transitively to the Unified Order Gateway target."
            >
              {GRAPH_EDGES.map(([a, b, kind]) => {
                const A = nodeById[a],
                  B = nodeById[b];
                const dim = graphMode === 'direct' && kind === 'transitive';
                return (
                  <line
                    key={a + b}
                    x1={A.x}
                    y1={A.y}
                    x2={B.x}
                    y2={B.y}
                    className={`edge ${kind} ${dim ? 'dim' : ''}`}
                  />
                );
              })}
              {GRAPH_NODES.map((n) => (
                <g
                  key={n.id}
                  className={`node ${n.kind} ${activeNode === n.id ? 'on' : ''}`}
                  tabIndex={0}
                  role="button"
                  aria-label={`${n.label}: ${n.sub}`}
                  onClick={() => setActiveNode(n.id)}
                  onFocus={() => setActiveNode(n.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveNode(n.id);
                    }
                  }}
                >
                  <circle cx={n.x} cy={n.y} r="26" />
                  <text x={n.x} y={n.y + 44} textAnchor="middle" className="nt">
                    {n.label.length > 20 ? n.label.slice(0, 20) + '…' : n.label}
                  </text>
                </g>
              ))}
            </svg>
            <article className="detail-panel" role="status">
              <h3>{active.label}</h3>
              <p>{active.sub}.</p>
              <p className="note">
                {active.kind === 'unknown' &&
                  'An unknown consumer is not a footnote — graph uncertainty on a critical path blocks execution (PRD §11). '}
                {active.kind === 'candidate' &&
                  'Candidates carry provenance: owner, usage, cost and lifecycle evidence from multiple sources (FR-02). '}
                {active.kind === 'target' &&
                  'Replacement parity must be evidenced, not assumed — the Retirement Architect is forbidden from doing otherwise. '}
              </p>
            </article>
          </div>
          <p className="source">
            Graph confidence is probabilistic and labelled per edge in the real product; critical
            unknowns block execution. <span>PRD Table 19</span>
          </p>
        </section>

        {/* S7 GOVERNANCE */}
        <section id="governance" aria-labelledby="gov-h">
          <SectionHead
            kicker="07 · Governance"
            title="Authority scales with irreversibility"
            intro="Read-only analysis needs almost no ceremony. Destroying retained data needs legal, business, finance and a designated approver — and a legal hold blocks it outright."
            source="Eng. Table 6 · PRD Table 8"
          />
          <div className="tiers">
            {TIERS.map((t, i) => (
              <div className={`tier ${tierOpen === i ? 'open' : ''}`} key={t[0]}>
                <button
                  type="button"
                  aria-expanded={tierOpen === i}
                  onClick={() => setTierOpen(tierOpen === i ? -1 : i)}
                >
                  <span>{t[0]}</span>
                  <span aria-hidden="true">{tierOpen === i ? '−' : '+'}</span>
                </button>
                {tierOpen === i && (
                  <div className="tier-body">
                    <p>
                      <b>Example:</b> {t[1]}
                    </p>
                    <p>
                      <b>Approvals:</b> {t[2]}
                    </p>
                    <p>
                      <b>Limits:</b> {t[3]}
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
          <ul className="control-chips" aria-label="Execution controls">
            {[
              'Plan-then-execute',
              'Policy evaluation per action',
              'Sandboxed allowlist — no unrestricted shell',
              'Evidence + integrity hash per action',
              'Idempotency keys (safe retries)',
              'Pause / resume',
              'Kill switch · revoke JIT credentials',
              'No silent exceptions',
            ].map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>

        {/* S8 PERSONAS + ASSETS */}
        <section id="people" aria-labelledby="people-h">
          <SectionHead
            kicker="08 · People & assets"
            title="Eight roles, six asset classes, one evidence standard"
            intro="Retirement fails when ownership is unclear. Every asset in scope needs named evidence — no owner, no case."
            source="PRD Tables 4–5"
          />
          <div className="persona-tabs" role="tablist" aria-label="Personas">
            {PERSONAS.map((p, i) => (
              <button
                type="button"
                key={p[0]}
                role="tab"
                aria-selected={persona === i}
                className={persona === i ? 'on' : ''}
                onClick={() => setPersona(i)}
              >
                {p[0]}
              </button>
            ))}
          </div>
          <article className="detail-panel" role="tabpanel">
            <h3>{PERSONAS[persona][0]}</h3>
            <p>
              <b>Need:</b> {PERSONAS[persona][1]}
            </p>
            <p>
              <b>Key experience:</b> {PERSONAS[persona][2]}
            </p>
          </article>
          <div className="asset-grid">
            {ASSETS.map(([a, ev]) => (
              <article key={a} className="asset-card">
                <h3>{a}</h3>
                <p>
                  <b>Required evidence:</b> {ev}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* S9 FAILURES */}
        <section id="failures" aria-labelledby="fail-h">
          <SectionHead
            kicker="09 · Failure modes"
            title="Designed for the day something surprises you"
            source="PRD Table 15 · Eng. Table 10 (RET-T001…T012)"
          />
          <div className="failures">
            {FAILURES.map((f, i) => (
              <div className="failure" key={f[0]}>
                <button
                  type="button"
                  aria-expanded={openFailure === i}
                  onClick={() => setOpenFailure(openFailure === i ? -1 : i)}
                >
                  <span>{f[0]}</span>
                  <span aria-hidden="true">{openFailure === i ? '−' : '+'}</span>
                </button>
                {openFailure === i && (
                  <p>
                    <b>Safeguard:</b> {f[1]}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* S10 DASHBOARD + ARCHITECTURE */}
        <section id="proof" aria-labelledby="proof-h">
          <SectionHead
            kicker="10 · Product preview & architecture"
            title="What the portfolio view shows — and what sits underneath"
            intro="Dashboard values below are the Engineering Pack's labelled mock concept (128 candidates · $4.8M · 17 high-risk · 23 in-flight) — illustrative only, not measured results. In the real product, savings count only after post-retirement invoice reconciliation."
            source="Eng. image 1 · PRD §21"
          />
          <div className="mockdash" aria-label="Illustrative dashboard mock">
            <div className="mockdash-head">
              <b>NEXUS EXIT</b>
              <span>Portfolio · Cases · Evidence</span>
            </div>
            <div className="kpis">
              {[
                ['Retirement candidates', '128'],
                ['Potential annual savings*', '$4.8M'],
                ['High-risk cases', '17'],
                ['In-flight retirements', '23'],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <div className="readiness">
              <p className="ok-row">Business owner confirmed</p>
              <p className="ok-row">Dependency review: 92%</p>
              <p className="ok-row">Archive retrieval test: PASS</p>
              <p className="pend-row">Change approval: PENDING — Tier 3 cannot proceed</p>
            </div>
            <p className="mock-note">
              *Illustrative mock data from the design pack — not actual portfolio metrics. PRD
              success targets are ≥90% candidate evidence coverage, 100% approval compliance and
              100% closure evidence (Table 3).
            </p>
          </div>

          <svg
            className="arch-svg"
            viewBox="0 0 1000 340"
            role="img"
            aria-label="Reference architecture: enterprise sources feed a connector gateway, then the asset and dependency graph, the agent runtime, the policy and approval control plane, and finally the execution sandbox. Workflow database, evidence store and event bus run beneath; the web UI sits on top."
          >
            {[
              [10, 30, 'Enterprise sources', 'CMDB · Cloud · ITSM · APM'],
              [175, 30, 'Connector gateway', 'Normalise · validate'],
              [340, 30, 'Asset & dependency', 'Graph / catalog'],
              [505, 30, 'Agent runtime', 'Plan · Challenge · Verify'],
              [670, 30, 'Policy & approval', 'Control plane'],
              [835, 30, 'Execution', 'Sandbox'],
              [340, 210, 'Workflow DB', 'Cases · tasks · gates'],
              [505, 210, 'Evidence store', 'Logs · hashes · packs'],
              [670, 210, 'Event bus', 'Notifications'],
              [10, 210, 'Web UI', 'Portfolio · graph · cockpit'],
            ].map(([x, y, t, s], i) => (
              <g key={t}>
                <rect x={x} y={y} width={155} height={74} rx={12} className={`fb f${i % 4}`} />
                <text x={x + 77} y={y + 34} textAnchor="middle" className="ft">
                  {t}
                </text>
                <text x={x + 77} y={y + 54} textAnchor="middle" className="fs">
                  {s}
                </text>
              </g>
            ))}
            {[
              [165, 67, 175],
              [330, 67, 340],
              [495, 67, 505],
              [660, 67, 670],
              [825, 67, 835],
            ].map(([x1, y, x2], i) => (
              <path
                key={i}
                d={`M${x1} ${y} h${x2 - x1 - 8} m-6 -5 l6 5 -6 5`}
                className="arrow"
                fill="none"
              />
            ))}
            <path d="M417 104 v92 m-6 -6 l6 6 6 -6" className="arrow" fill="none" />
            <path d="M582 104 v92 m-6 -6 l6 6 6 -6" className="arrow" fill="none" />
            <path d="M747 104 v92 m-6 -6 l6 6 6 -6" className="arrow" fill="none" />
            <path d="M87 210 V112 m-6 6 l6-6 6 6" className="arrow" fill="none" />
          </svg>
          <p className="source">
            Redrawn from Eng. Pack image 2 (source labels overflowed their boxes). Layers:
            experience → API/workflow → agent runtime → knowledge → execution → data → security →
            observability. PRD Table 13.
          </p>
        </section>

        {/* S11 CERTIFICATE */}
        <section aria-labelledby="cert-h">
          <SectionHead
            kicker="11 · Proof of closure"
            title="Every retirement ends with a certificate, not a closed ticket"
            source="PRD Table 20, §23"
          />
          <article className="certificate">
            <p className="cert-id">
              Retirement case <b>RETC-2026-00421</b> · worked example
            </p>
            <h3>Legacy Order Status API — Production</h3>
            <dl>
              <div>
                <dt>Decision</dt>
                <dd>Retire; transition consumers to Unified Order Gateway</dd>
              </div>
              <div>
                <dt>Approvals</dt>
                <dd>
                  Business Owner · Enterprise Architecture · Security · Data Governance · Change
                  Manager
                </dd>
              </div>
              <div>
                <dt>Migration</dt>
                <dd>Consumer inventory reconciled · contract tests passed · cutover accepted</dd>
              </div>
              <div>
                <dt>Archive</dt>
                <dd>Retention confirmed · encrypted archive stored · retrieval rehearsal passed</dd>
              </div>
              <div>
                <dt>Shutdown</dt>
                <dd>Endpoint disabled · traffic monitored · jobs removed · secrets revoked</dd>
              </div>
              <div>
                <dt>Residual checks</dt>
                <dd>
                  No active consumer traffic · no running workloads · billing line item removed
                </dd>
              </div>
            </dl>
            <p className="cert-close">
              Final Gate passed · certificate signed · inventory updated — case closed only now.
            </p>
          </article>
        </section>

        {/* S12 ROADMAP + FINAL GATE */}
        <section id="roadmap" aria-labelledby="road-h">
          <SectionHead
            kicker="12 · Roadmap & Final Gate"
            title="Foundation first, irreversible power last"
            source="PRD Tables 17–18, §23"
          />
          <div className="phase-grid">
            {PHASES.map(([p, c, e], i) => (
              <article key={p} className="phase-card">
                <span className="phase-n">{i}</span>
                <h3>{p}</h3>
                <p>{c}</p>
                <p className="exit">
                  <b>Exit:</b> {e}
                </p>
              </article>
            ))}
          </div>
          <div className="final-gate">
            <h3>Final Gate — a retirement is “done” only when…</h3>
            <ul>
              <li>
                Business owner confirms it is no longer required and consumer transition is accepted
              </li>
              <li>
                All direct &amp; critical transitive dependencies migrated, retired, or formally
                excepted
              </li>
              <li>
                Archive integrity-checked, retrieval-tested, encrypted, access-controlled; retention
                &amp; legal hold verified
              </li>
              <li>
                No unexplained traffic, jobs, calls, credentials, DNS routes or infrastructure
                remain
              </li>
              <li>
                Shutdown approved, recorded and independently verified; contracts adjusted; costs
                reconciled
              </li>
              <li>
                CMDB, catalogues, runbooks &amp; monitoring updated; signed, tamper-evident evidence
                pack exportable
              </li>
            </ul>
          </div>
        </section>
      </main>

      <footer>
        <p>
          <b>NEXUS EXIT</b> — Plan safely. Transition completely. Prove closure.
        </p>
        <p>
          Introduction concept built from <i>NEXUS EXIT Autonomous Product Retirement PRD</i> and{' '}
          <i>Engineering Design Pack</i> v1.0 (31 Dec 2026). Dashboard figures are labelled
          mock/illustrative data from the design pack. Scoring thresholds shown are the PRD's
          example starting model, tenant-configurable in product.
        </p>
        <p className="source">
          Stack: React + Vite · diagrams redrawn as SVG · brand lockup from PRD.
        </p>
      </footer>
    </>
  );
}
