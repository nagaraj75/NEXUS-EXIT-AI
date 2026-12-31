import { useEffect, useMemo, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8787/api/v1';
const API_KEY = import.meta.env.VITE_API_KEY || 'demo-dev-key'; // DEV-ONLY scaffold key (tenant: demo)
const authHeaders = (extra = {}) => ({
  Authorization: `Bearer ${API_KEY}`,
  'X-Tenant-Id': 'demo',
  ...extra,
});
const fmtAge = (sec) =>
  sec == null
    ? ''
    : sec < 60
      ? `${sec}s ago`
      : sec < 3600
        ? `${Math.round(sec / 60)}m ago`
        : `${Math.round(sec / 3600)}h ago`;
const normalize = (a) => ({
  ...a,
  cost: typeof a.cost === 'number' ? `$${Math.round(a.cost / 1000)}k/yr` : a.cost,
  capability: a.capability || '—',
  usage: a.usage || 'Seed data (API mock store)',
  freshness: a.freshness || 'API mock store',
  evidence: a.evidence?.length ? a.evidence : ['Source: API scaffolding seed (mock)'],
});
import './workspace.css';

/* Page 2 — product workspace. ALL data illustrative/mock; execution is simulated in-browser only. */

const FALLBACK_ASSETS = [
  {
    id: 'legacy-api',
    name: 'Legacy Order Status API',
    env: 'Production',
    type: 'Application / API',
    owner: 'Order Platform',
    capability: 'Order tracking',
    lifecycle: 'Candidate',
    ros: 78,
    rrs: 42,
    cost: '$182k/yr',
    usage: 'Declining — seasonal peaks',
    criticality: 'Medium',
    freshness: 'CMDB 2h ago · APM live',
    blockers: [],
    evidence: [
      'Owner confirmed (Order Platform)',
      'Usage: product analytics, 90d',
      'Cost: cloud bill + support contract',
      'Replacement: Unified Order Gateway (parity evidenced)',
    ],
  },
  {
    id: 'reporting-batch',
    name: 'Legacy Reporting Batch',
    env: 'Production',
    type: 'Batch job',
    owner: 'Finance Systems',
    capability: 'Monthly reporting',
    lifecycle: 'Candidate',
    ros: 85,
    rrs: 18,
    cost: '$96k/yr',
    usage: '1 run/mo, superseded',
    criticality: 'Low',
    freshness: 'Scheduler 1d ago',
    blockers: [],
    evidence: [
      'Scheduler inventory',
      'Replacement report live since Q1',
      'No downstream consumers in graph',
    ],
  },
  {
    id: 'portal-v1',
    name: 'Customer Portal v1',
    env: 'Production',
    type: 'Application',
    owner: 'Digital Experience',
    capability: 'Self-service',
    lifecycle: 'Assessed',
    ros: 64,
    rrs: 55,
    cost: '$310k/yr',
    usage: 'Steady, migrating to v2',
    criticality: 'High',
    freshness: 'CMDB 1d ago · contracts 6d',
    blockers: [],
    evidence: [
      'v2 feature-parity matrix 87%',
      'Consumer inventory reconciled 80%',
      'Peak-season traffic flagged',
    ],
  },
  {
    id: 'notify-lib',
    name: 'Shared Notification Library',
    env: 'Production',
    type: 'Shared library',
    owner: 'Platform',
    capability: 'Notifications',
    lifecycle: 'Assessed',
    ros: 52,
    rrs: 71,
    cost: '$48k/yr',
    usage: 'Embedded in 14 services',
    criticality: 'High',
    freshness: 'Repo scan 3d ago',
    blockers: ['Shared component — 14 consumers'],
    evidence: ['Package usage graph', '14 runtime references', 'Replacement library in beta'],
  },
  {
    id: 'analytics-pipe',
    name: 'Old Analytics Pipeline',
    env: 'Production',
    type: 'Data pipeline',
    owner: 'Data Platform',
    capability: 'Analytics',
    lifecycle: 'Candidate',
    ros: 71,
    rrs: 63,
    cost: '$240k/yr',
    usage: 'Daily, declining',
    criticality: 'High',
    freshness: 'Catalog 5h ago',
    blockers: ['Legal hold on 1 dataset'],
    evidence: ['Lineage graph', 'Retention policy POL-DATA-7', 'Legal hold LH-118 (1 dataset)'],
  },
  {
    id: 'crm-sync',
    name: 'Duplicate CRM Sync',
    env: 'Non-prod',
    type: 'Integration',
    owner: 'CRM Team',
    capability: 'CRM sync',
    lifecycle: 'Deferred',
    ros: 44,
    rrs: 24,
    cost: '$22k/yr',
    usage: 'Low but recent growth',
    criticality: 'Low',
    freshness: 'ITSM 4d ago',
    blockers: [],
    evidence: ['Two sync paths detected', 'Usage rising last 30d — defer per ROS<50'],
  },
];

const SCREENS = [
  'Portfolio Dashboard',
  'Asset Dossier',
  'Dependency Galaxy',
  'Case Builder',
  'Transition Cockpit',
  'Execution Control Room',
  'Data Archive & Records',
  'Closure & Audit Center',
  'Connectors',
];
const FALLBACK_CONNECTORS = [
  {
    id: 'cmdb-mock',
    name: 'CMDB (mock)',
    type: 'CMDB',
    mode: 'mock-readonly',
    readonly: true,
    enabled: true,
    health: 'ok',
  },
  {
    id: 'cloud-mock',
    name: 'Cloud inventory (mock)',
    type: 'Cloud',
    mode: 'mock-readonly',
    readonly: true,
    enabled: true,
    health: 'ok',
  },
  {
    id: 'itsm-mock',
    name: 'ITSM (mock)',
    type: 'ITSM',
    mode: 'mock-readonly',
    readonly: true,
    enabled: true,
    health: 'ok',
  },
  {
    id: 'apm-mock',
    name: 'APM telemetry (mock)',
    type: 'APM',
    mode: 'mock-readonly',
    readonly: true,
    enabled: true,
    health: 'ok',
  },
];
const band = (ros) => (ros >= 70 ? 'Shortlist' : ros >= 50 ? 'Investigate' : 'Defer');

const ARCHIVE = [
  [
    'orders_legacy_2023',
    'Internal',
    '7 years (POL-DATA-7)',
    'None',
    'Encrypted · integrity OK',
    'PASS',
  ],
  [
    'customer_export_2024',
    'Confidential',
    '3 years',
    'Legal hold LH-118',
    'Encrypted · integrity OK',
    'PASS — retrieval blocked by hold for disposition',
  ],
  ['event_logs_raw', 'Internal', '1 year', 'None', 'Replicating…', 'PENDING'],
  [
    'support_tickets_archive',
    'Personal data',
    '2 years',
    'None',
    'Encrypted · integrity OK',
    'PASS',
  ],
];

const COCKPIT_ITEMS = [
  'Consumer inventory reconciled',
  'Migration rehearsal passed',
  'Archive retrieval test passed',
  'Consumer comms sent (30-day notice)',
  'Rollback plan tested',
  'Change window booked',
  'Owner acceptance confirmed',
];

const CLOSURE_CHECKS = [
  'Business owner confirmation',
  'Dependencies migrated / excepted',
  'Archive integrity + retrieval verified',
  'No residual traffic, jobs, DNS, IAM',
  'Credentials & secrets revoked',
  'Billing line item removed',
  'Contracts terminated / adjusted',
  'CMDB & catalogues updated',
];

export default function Workspace({ onBack }) {
  const [screen, setScreen] = useState(0);
  const [assets, setAssets] = useState(FALLBACK_ASSETS);
  const [apiOk, setApiOk] = useState(false);
  const [caseNote, setCaseNote] = useState('');
  const [assetId, setAssetId] = useState('legacy-api');
  const [connectors, setConnectors] = useState(FALLBACK_CONNECTORS);
  const [syncingId, setSyncingId] = useState('');
  const [syncResults, setSyncResults] = useState({});
  const loadAssets = async () => {
    try {
      const r = await fetch(`${API_BASE}/assets?limit=100`, { headers: authHeaders() });
      if (!r.ok) throw new Error(String(r.status));
      const h = await r.json();
      if (h.data?.length) {
        setAssets(h.data.map(normalize));
        setApiOk(true);
        return true;
      }
    } catch {
      setApiOk(false);
    }
    return false;
  };
  useEffect(() => {
    loadAssets(); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, []);
  const [alerts, setAlerts] = useState([]);
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    if (!apiOk || screen !== 0) return;
    fetch(`${API_BASE}/portfolio/summary`, { headers: authHeaders() })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [apiOk, screen]);
  const loadConnectors = async () => {
    try {
      const [cr, ar] = await Promise.all([
        fetch(`${API_BASE}/connectors`, { headers: authHeaders() }),
        fetch(`${API_BASE}/connectors/alerts`, { headers: authHeaders() }),
      ]);
      if (cr.ok) {
        const h = await cr.json();
        if (h.connectors?.length) setConnectors(h.connectors);
      }
      if (ar.ok) {
        const h = await ar.json();
        setAlerts(h.alerts || []);
      }
    } catch {
      /* offline: keep fallback list, alerts stay empty */
    }
  };
  useEffect(() => {
    if (apiOk) loadConnectors(); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [apiOk]);
  const [query, setQuery] = useState('');
  const [bandFilter, setBandFilter] = useState('All');
  const [graphMode, setGraphMode] = useState('all');
  const [depData, setDepData] = useState(null);
  const [depLoading, setDepLoading] = useState(false);
  const [depError, setDepError] = useState('');
  const [option, setOption] = useState('Retire');
  const [caseSent, setCaseSent] = useState(false);
  const [cockpit, setCockpit] = useState(COCKPIT_ITEMS.map((_, i) => i < 3));
  const [execLog, setExecLog] = useState([]);
  const [dryRun, setDryRun] = useState(false);
  const [execState, setExecState] = useState('Idle');
  const [approvalsOk, setApprovalsOk] = useState(false);
  const [checks, setChecks] = useState(CLOSURE_CHECKS.map(() => false));
  const [gateSent, setGateSent] = useState(false);
  const [liveCaseId, setLiveCaseId] = useState('');
  const [livePlanId, setLivePlanId] = useState('');
  const [liveMsg, setLiveMsg] = useState('');
  const [approver, setApprover] = useState('business-owner');
  const [evidenceMsg, setEvidenceMsg] = useState('');
  const [apiCert, setApiCert] = useState('');

  const asset = assets.find((a) => a.id === assetId) || assets[0];
  const filtered = useMemo(
    () =>
      assets.filter(
        (a) =>
          (bandFilter === 'All' || band(a.ros) === bandFilter) &&
          (a.name + a.owner + a.type).toLowerCase().includes(query.toLowerCase())
      ),
    [assets, query, bandFilter]
  );
  const cockpitPct = Math.round((cockpit.filter(Boolean).length / COCKPIT_ITEMS.length) * 100);
  const allChecks = checks.every(Boolean);
  const log = (m) => setExecLog((p) => [...p, `${new Date().toLocaleTimeString()} — ${m}`]);
  const submitCase = async () => {
    setCaseSent(true);
    log(`Case submitted: ${option} for ${asset.name} (simulated)`);
    try {
      const r = await fetch(`${API_BASE}/retirement-cases`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ asset_id: asset.id, option, rationale: 'From workspace UI (mock)' }),
      });
      const h = await r.json();
      if (r.ok) setLiveCaseId(h.case_id);
      setCaseNote(
        r.ok
          ? `API case created: ${h.case_id} · state ${h.state}`
          : `API rejected (${r.status}) — keeping local simulation`
      );
    } catch {
      setCaseNote('API offline — case kept local only (start it with: npm run server)');
    }
  };
  const apiCall = async (path, method = 'GET', body) => {
    const r = await fetch(`${API_BASE}${path}`, {
      method,
      headers: authHeaders({
        'Content-Type': 'application/json',
        ...(path.includes('rehearsals')
          ? { 'Idempotency-Key': `reh-${liveCaseId || asset.id}` }
          : {}),
      }),
      body: body ? JSON.stringify(body) : undefined,
    });
    return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
  };
  const syncConnector = async (c, merge) => {
    setSyncingId(c.id);
    try {
      const { ok, data } = await apiCall(`/connectors/${c.id}/sync`, 'POST', { merge });
      setSyncResults((p) => ({
        ...p,
        [c.id]: ok
          ? `${merge ? 'Merged' : 'Preview'}: ${data.catalog_upserts}/${data.count} upserts · catalog size ${data.catalog_size} · ${data.records.map((r) => r.asset_id || r.asset.canonical_name).join(', ')}`
          : `Sync rejected: ${data.detail || 'error'}`,
      }));
      if (ok && merge) await loadAssets();
      if (ok) await loadConnectors();
    } catch {
      setSyncResults((p) => ({
        ...p,
        [c.id]: 'API offline — sync not run (start it with: npm run server)',
      }));
    }
    setSyncingId('');
  };
  const syncAll = async () => {
    for (const c of connectors.filter((x) => x.enabled)) await syncConnector(c, true);
  };
  const [alertHistory, setAlertHistory] = useState(null);
  const [auditData, setAuditData] = useState(null);
  const loadAudit = async () => {
    try {
      const { ok, data } = await apiCall('/audit?limit=20');
      setAuditData(ok ? data : { events: [], chain: null });
    } catch {
      setAuditData({ events: [], chain: null });
    }
  };
  const loadAlertHistory = async () => {
    try {
      const { ok, data } = await apiCall('/connectors/alerts/history?limit=20');
      setAlertHistory(ok ? data.history : []);
    } catch {
      setAlertHistory([]);
    }
  };
  const loadDependencies = async () => {
    setDepLoading(true);
    setDepError('');
    try {
      const r = await fetch(`${API_BASE}/assets/${asset.id}/dependencies?depth=2`, {
        headers: authHeaders(),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const h = await r.json();
      // Build graph layout from API data
      const nodes = new Map();
      const edges = [];
      let cx = 150,
        cy = 160;
      nodes.set(asset.id, { id: asset.id, label: asset.name, x: cx, y: cy, kind: 'cand' });
      // Direct edges from API
      for (const e of h.edges || []) {
        if (!nodes.has(e.to)) {
          cx += 250;
          if (cx > 700) {
            cx = 410;
            cy += 160;
          }
          nodes.set(e.to, {
            id: e.to,
            label: e.to,
            x: cx,
            y: cy,
            kind: e.relation === 'shared-library' ? 'unk' : 'node',
          });
        }
        edges.push({
          from: e.from,
          to: e.to,
          x1: nodes.get(e.from)?.x || 150,
          y1: nodes.get(e.from)?.y || 160,
          x2: nodes.get(e.to)?.x || 410,
          y2: nodes.get(e.to)?.y || 80,
          kind:
            e.relation === 'shared-library' ? 'unk' : e.relation === 'consumer' ? 'direct' : 'data',
        });
      }
      // Add unknowns as nodes
      for (const u of h.unknowns || []) {
        cx += 250;
        if (cx > 700) {
          cx = 410;
          cy += 160;
        }
        nodes.set(u.detail, { id: u.detail, label: u.detail, x: cx, y: cy, kind: 'unk' });
        edges.push({ from: asset.id, to: u.detail, x1: 150, y1: 160, x2: cx, y2: cy, kind: 'unk' });
      }
      setDepData({
        nodes: Array.from(nodes.values()),
        edges,
        unknowns: (h.unknowns || []).map((u) => u.detail),
      });
    } catch (err) {
      setDepError(err.message);
    }
    setDepLoading(false);
  };
  const needLive = () => {
    if (!liveCaseId) {
      setLiveMsg('No API case yet — submit the case above with the API running (npm run server).');
      return false;
    }
    return true;
  };
  const assessCase = async () => {
    if (!needLive()) return;
    try {
      const { ok, data } = await apiCall(`/cases/${liveCaseId}/assess`, 'POST', {});
      setLiveMsg(
        ok
          ? `Assess: ROS ${data.ros} · RRS ${data.rrs} · blockers: ${data.blockers.join('; ') || 'none'} · hash ${String(data.hash).slice(0, 12)}…`
          : `Assess rejected (${data.detail || 'error'})`
      );
    } catch {
      setLiveMsg('API offline.');
    }
  };
  const createPlan = async () => {
    if (!needLive()) return;
    try {
      const { ok, data } = await apiCall(`/cases/${liveCaseId}/plans`, 'POST', {
        target_state: 'Unified Order Gateway',
      });
      if (ok) setLivePlanId(data.plan_id);
      setLiveMsg(
        ok
          ? `Plan created: ${data.plan_id} v${data.version} · ${data.tasks.length} tasks · rollback defined`
          : `Plan rejected (${data.detail || 'error'})`
      );
    } catch {
      setLiveMsg('API offline.');
    }
  };
  const validatePlan = async () => {
    if (!livePlanId) {
      setLiveMsg('Create a plan first.');
      return;
    }
    try {
      const { ok, data } = await apiCall(`/plans/${livePlanId}/validate`, 'POST', {});
      setLiveMsg(
        ok
          ? `Challenge: state ${data.state} · findings: ${data.findings.map((f) => `[${f.severity}] ${f.detail}`).join(' · ')}`
          : 'Validate failed'
      );
    } catch {
      setLiveMsg('API offline.');
    }
  };
  const approvePlan = async () => {
    if (!livePlanId) {
      setLiveMsg('Create a plan first.');
      return;
    }
    try {
      const { ok, status, data } = await apiCall(`/plans/${livePlanId}/approvals`, 'POST', {
        approver,
        decision: 'approve',
        gate: 'owner',
      });
      setLiveMsg(
        ok
          ? `Approved by ${data.approver} (hash ${String(data.hash).slice(0, 12)}…)`
          : `Approval rejected (${status}): ${data.detail || 'error'} — agents cannot approve; use a human role`
      );
    } catch {
      setLiveMsg('API offline.');
    }
  };
  const runDryRun = async () => {
    setDryRun(true);
    setExecState('Dry-run complete');
    log('Dry-run (simulated): 0 production writes, diff reviewed');
    if (!liveCaseId) {
      log('No API case linked — rehearsal kept local only');
      return;
    }
    try {
      const { ok, data } = await apiCall(`/cases/${liveCaseId}/rehearsals`, 'POST', {});
      log(
        ok
          ? `API rehearsal ${data.run_id}: ${data.result}, production_writes=${data.production_writes}`
          : `API rehearsal rejected: ${data.detail || 'error'}`
      );
    } catch {
      log('API offline — rehearsal kept local only');
    }
  };
  const loadEvidence = async () => {
    if (!needLive()) {
      setEvidenceMsg(liveMsg);
      return;
    }
    try {
      const { ok, data } = await apiCall(`/cases/${liveCaseId}/evidence`);
      setEvidenceMsg(
        ok
          ? `API evidence manifest: ${data.evidence.length} items · ${data.evidence.map((e) => `${e.kind}:${String(e.hash).slice(0, 8)}…`).join(' · ')}`
          : 'Evidence load failed'
      );
    } catch {
      setEvidenceMsg('API offline — no live evidence manifest.');
    }
  };
  const requestGate = async () => {
    setGateSent(true);
    if (!liveCaseId) return;
    try {
      const { ok, data } = await apiCall(`/cases/${liveCaseId}/close`, 'POST', {});
      if (ok) setApiCert(data.certificate_id);
      else
        setEvidenceMsg(`API Final Gate refused (${data.title || 'error'}): ${data.detail || ''}`);
    } catch {
      setEvidenceMsg('API offline — certificate below is local/mock only.');
    }
  };

  const go = (target, id) => {
    if (id) setAssetId(id);
    setScreen(target);
  };

  return (
    <div className="ws">
      <header className="ws-head">
        <button type="button" className="ws-back" onClick={onBack}>
          ← Introduction page
        </button>
        <div>
          <b>NEXUS EXIT</b>{' '}
          <span>
            Product workspace — illustrative mock data · execution simulated, nothing real is
            touched
          </span>{' '}
          <span className="ws-apistatus">
            {apiOk ? '● API connected (mock store)' : '○ API offline — bundled mock data'}
          </span>
        </div>
      </header>
      <div className="ws-body">
        <nav className="ws-nav" aria-label="Workspace screens">
          {SCREENS.map((s, i) => (
            <button
              key={s}
              type="button"
              className={screen === i ? 'on' : ''}
              aria-current={screen === i ? 'page' : undefined}
              onClick={() => setScreen(i)}
            >
              <span>{i + 1}</span>
              {s}
            </button>
          ))}
        </nav>

        <main className="ws-main">
          {screen === 0 && (
            <section aria-label="Portfolio Dashboard">
              <h2>Retirement Portfolio</h2>
              <p className="ws-sub">
                Candidate scorecards — ROS (opportunity) and RRS (risk) always separate. Scores
                prioritise review; they never authorise shutdown. <span>PRD Table 14 · FR-12</span>
              </p>
              <div className="ws-kpis">
                {[
                  ['Candidates in portfolio', assets.length],
                  ['Shortlist (ROS ≥70)', assets.filter((a) => a.ros >= 70).length],
                  ['High-risk (RRS ≥70)', assets.filter((a) => a.rrs >= 70).length],
                  ['With hard blockers', assets.filter((a) => a.blockers.length).length],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              {summary && (
                <div className="ws-kpis" aria-label="Live database summary">
                  {[
                    [`Cases in DB (${summary.source})`, summary.cases_total],
                    ['Certificates issued', summary.certificates],
                    ['Audit events', summary.audit_events],
                    ['Open connector alerts', summary.open_alerts],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <span>{k}</span>
                      <b>{v}</b>
                    </div>
                  ))}
                </div>
              )}
              <div className="ws-filters">
                <label>
                  Search{' '}
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="name, owner, type…"
                  />
                </label>
                <label>
                  ROS band{' '}
                  <select value={bandFilter} onChange={(e) => setBandFilter(e.target.value)}>
                    {['All', 'Shortlist', 'Investigate', 'Defer'].map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Asset</th>
                      <th>Owner</th>
                      <th>ROS</th>
                      <th>RRS</th>
                      <th>Band</th>
                      <th>Blockers</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <b>{a.name}</b>
                          <br />
                          <small>
                            {a.type} · {a.env}
                          </small>
                        </td>
                        <td>{a.owner}</td>
                        <td>
                          <span className="score ros">{a.ros}</span>
                        </td>
                        <td>
                          <span className={`score ${a.rrs >= 70 ? 'risk' : ''}`}>{a.rrs}</span>
                        </td>
                        <td>{band(a.ros)}</td>
                        <td>{a.blockers.length ? a.blockers.join('; ') : '—'}</td>
                        <td>
                          <button type="button" className="ws-btn" onClick={() => go(1, a.id)}>
                            Open dossier
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!filtered.length && (
                      <tr>
                        <td colSpan="7">No assets match this filter.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <p className="ws-note">
                Example starting thresholds (PRD §11) — tenant-configurable. ROS/RRS are advisory.
              </p>
            </section>
          )}

          {screen === 1 && (
            <section aria-label="Asset Dossier">
              <h2>Asset Retirement Dossier</h2>
              <div className="ws-filters">
                <label>
                  Asset{' '}
                  <select value={assetId} onChange={(e) => setAssetId(e.target.value)}>
                    {assets.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <article className="ws-card">
                <h3>
                  {asset.name} <span className="chip">{asset.lifecycle}</span>{' '}
                  <span className="chip">
                    ROS {asset.ros} · RRS {asset.rrs}
                  </span>
                </h3>
                <dl className="ws-dl">
                  {[
                    ['Type / environment', `${asset.type} · ${asset.env}`],
                    ['Owner', asset.owner],
                    ['Business capability', asset.capability],
                    ['Criticality', asset.criticality],
                    ['Annual cost (baseline)', asset.cost],
                    ['Usage', asset.usage],
                    ['Evidence freshness', asset.freshness],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <h4>Evidence</h4>
                <ul>
                  {asset.evidence.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
                {asset.provenance && (
                  <p className="ws-note">
                    Catalog provenance: synced from <b>{asset.provenance.connector}</b> · source `
                    {asset.provenance.source_id}` · observed{' '}
                    {new Date(asset.provenance.observed_at).toLocaleString()}
                  </p>
                )}
                {asset.blockers.length > 0 && (
                  <p className="ws-blocked">
                    ⛔ Hard blocker: {asset.blockers.join('; ')} — case cannot progress to
                    execution.
                  </p>
                )}
                <div className="ws-actions">
                  <button type="button" className="ws-btn primary" onClick={() => go(3)}>
                    Create retirement case
                  </button>
                  <button type="button" className="ws-btn" onClick={() => go(2)}>
                    View dependencies
                  </button>
                </div>
              </article>
            </section>
          )}

          {screen === 2 && (
            <section aria-label="Dependency Galaxy">
              <h2>Dependency Galaxy — {asset.name}</h2>
              <p className="ws-sub">
                Direct and transitive consumers with confidence. Unknowns are shown, never hidden.{' '}
                <span>FR-04</span>
              </p>
              <div className="segmented" role="group" aria-label="Graph depth">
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
              <div className="ws-card">
                <button type="button" className="ws-btn" onClick={loadDependencies}>
                  Load from API
                </button>
                {depLoading && <span className="ws-note">Loading…</span>}
                {depError && <p className="ws-blocked">{depError}</p>}
              </div>
              <div className="ws-card" style={{ maxWidth: 900 }}>
                {depData ? (
                  <svg
                    className="ws-graph"
                    viewBox="0 0 860 320"
                    role="img"
                    aria-label={`Graph for ${asset.name}: direct consumers and transitive paths to target state, plus explicit unknowns.`}
                  >
                    {depData.nodes.map((n) => (
                      <g key={n.id}>
                        <circle cx={n.x} cy={n.y} r={30} className={`n ${n.kind}`} />
                        <text x={n.x} y={n.y + 52} textAnchor="middle">
                          {n.label}
                        </text>
                      </g>
                    ))}
                    {depData.edges.map((e) => (
                      <line
                        key={`${e.from}-${e.to}-${e.relation}`}
                        x1={e.x1}
                        y1={e.y1}
                        x2={e.x2}
                        y2={e.y2}
                        className={`e ${e.kind}`}
                      />
                    ))}
                  </svg>
                ) : (
                  <p className="ws-note">
                    Click "Load from API" to fetch live dependency graph from the server.
                  </p>
                )}
              </div>
              {depData && (
                <ul className="ws-list">
                  <li>
                    <b>Direct:</b>{' '}
                    {depData.edges
                      .filter((e) => e.kind === 'direct')
                      .map((e) => e.to)
                      .join(', ') || '—'}
                  </li>
                  <li>
                    <b>Transitive:</b>{' '}
                    {depData.edges
                      .filter((e) => e.kind === 'transitive')
                      .map((e) => e.to)
                      .join(', ') || '—'}
                  </li>
                  <li>
                    <b>Unknowns:</b> {depData.unknowns?.length ? depData.unknowns.join(', ') : '—'}
                  </li>
                  <li>
                    <b>Blast radius:</b>{' '}
                    {asset.blockers.length
                      ? asset.blockers.join('; ')
                      : 'no critical shared components found'}
                  </li>
                </ul>
              )}
            </section>
          )}

          {screen === 3 && (
            <section aria-label="Case Builder">
              <h2>Retirement Case Builder — {asset.name}</h2>
              <p className="ws-sub">
                Choose an option. A score never picks for you — the accountable owner does.{' '}
                <span>PRD Table 14</span>
              </p>
              <div className="ws-options">
                {[
                  ['Retain', 'Keep as-is; re-review next cycle'],
                  ['Remediate', 'Fix cost/risk drivers, then re-assess'],
                  ['Consolidate', 'Merge into replacement platform'],
                  ['Retire', 'Transition consumers, archive, staged shutdown'],
                ].map(([o, d]) => (
                  <button
                    key={o}
                    type="button"
                    aria-pressed={option === o}
                    className={`ws-opt ${option === o ? 'on' : ''}`}
                    onClick={() => setOption(o)}
                  >
                    <b>{o}</b>
                    <span>{d}</span>
                  </button>
                ))}
              </div>
              <article className="ws-card">
                <h3>Decision brief — {option}</h3>
                <p>
                  Baseline cost <b>{asset.cost}</b> · ROS <b>{asset.ros}</b> · RRS{' '}
                  <b>{asset.rrs}</b> · Target date: next change window (mock)
                </p>
                <p>
                  Assumptions &amp; uncertainty are listed with evidence refs in the real product;
                  unknowns stay visible.
                </p>
                {option === 'Retire' && asset.blockers.length > 0 && (
                  <p className="ws-blocked">
                    ⛔ Cannot propose Retire while blocked: {asset.blockers.join('; ')}. Pick
                    Remediate/Consolidate or resolve first.
                  </p>
                )}
                <button
                  type="button"
                  className="ws-btn primary"
                  disabled={option === 'Retire' && asset.blockers.length > 0}
                  onClick={submitCase}
                >
                  Submit for owner review
                </button>
                {caseSent && (
                  <p className="ws-ok">
                    ✅ Case “{option}” submitted (simulated) — next: Transition Cockpit for plan
                    &amp; readiness.{' '}
                    <button type="button" className="ws-btn" onClick={() => setScreen(4)}>
                      Open cockpit
                    </button>
                    {caseNote && (
                      <>
                        <br />
                        {caseNote}
                      </>
                    )}
                  </p>
                )}
                <div className="ws-actions">
                  <button type="button" className="ws-btn" onClick={assessCase}>
                    Assess (API)
                  </button>
                  <button type="button" className="ws-btn" onClick={createPlan}>
                    Create plan (API)
                  </button>
                  <button type="button" className="ws-btn" onClick={validatePlan}>
                    Challenge / validate (API)
                  </button>
                </div>
                <div className="ws-actions">
                  <label>
                    Approver (human role){' '}
                    <input
                      value={approver}
                      onChange={(e) => setApprover(e.target.value)}
                      aria-label="Approver human role"
                    />
                  </label>
                  <button type="button" className="ws-btn primary" onClick={approvePlan}>
                    Approve plan (API)
                  </button>
                </div>
                {liveMsg && (
                  <p className="ws-note" role="status">
                    {liveMsg}
                  </p>
                )}
              </article>
            </section>
          )}

          {screen === 4 && (
            <section aria-label="Transition Cockpit">
              <h2>Transition Cockpit &amp; Readiness</h2>
              <p className="ws-sub">
                Mandatory items block progression — tick them off (mock) to watch readiness move.
              </p>
              <div className="ws-progress">
                <span style={{ width: `${cockpitPct}%` }} />
              </div>
              <p>{cockpitPct}% ready</p>
              {COCKPIT_ITEMS.map((item, i) => (
                <label className="ws-check" key={item}>
                  <input
                    type="checkbox"
                    checked={cockpit[i]}
                    onChange={() => setCockpit((c) => c.map((v, j) => (j === i ? !v : v)))}
                  />{' '}
                  {item}
                </label>
              ))}
              <p className="ws-note">
                Rollback plan: staged disable → re-enable endpoint + restore config (tested in
                rehearsal). No cutover while mandatory items are open.
              </p>
              <button
                type="button"
                className="ws-btn primary"
                disabled={cockpitPct < 100}
                onClick={() => setScreen(5)}
              >
                Proceed to Execution Control Room{' '}
                {cockpitPct < 100 ? '(100% readiness required)' : ''}
              </button>
            </section>
          )}

          {screen === 5 && (
            <section aria-label="Execution Control Room">
              <h2>Execution Control Room</h2>
              <p className="ws-sub">
                Simulation only — dry-run and staged actions here touch no real systems. Production
                execution stays disabled until tenant policy + approvals (Eng. §14).
              </p>
              <article className="ws-card">
                <p>
                  <b>State:</b> {execState}
                </p>
                <label className="ws-check">
                  <input
                    type="checkbox"
                    checked={approvalsOk}
                    onChange={(e) => setApprovalsOk(e.target.checked)}
                  />{' '}
                  Approvals confirmed (business owner + security + change manager, dual control —
                  mock)
                </label>
                <div className="ws-actions">
                  <button type="button" className="ws-btn" onClick={runDryRun}>
                    Run dry-run{liveCaseId ? ' (API rehearsal)' : ''}
                  </button>
                  <button
                    type="button"
                    className="ws-btn primary"
                    disabled={!dryRun || !approvalsOk}
                    onClick={() => {
                      setExecState('Staged disablement running (simulated)');
                      log('Stage 1 (simulated): traffic shifted 10% → monitored');
                    }}
                  >
                    Execute approved stage
                  </button>
                  <button
                    type="button"
                    className="ws-btn danger"
                    onClick={() => {
                      setExecState('PAUSED — kill switch (simulated)');
                      log('Kill switch pressed (simulated): credentials revoked, workflow paused');
                    }}
                  >
                    ⏸ Pause / kill switch
                  </button>
                </div>
                {(!dryRun || !approvalsOk) && (
                  <p className="ws-note">
                    Execute is gated: needs dry-run ✓ {!dryRun ? '✗' : '✓'} and approvals ✓{' '}
                    {approvalsOk ? '✓' : '✗'}.
                  </p>
                )}
                <h4>Action receipts (simulated)</h4>
                {execLog.length ? (
                  <ul className="ws-log">
                    {execLog.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-note">No actions yet.</p>
                )}
              </article>
            </section>
          )}

          {screen === 6 && (
            <section aria-label="Data Archive and Records">
              <h2>Data Archive &amp; Records</h2>
              <p className="ws-sub">
                Policy-led disposition. Legal hold blocks destruction — archive first, disposition
                later, retrieval always tested. <span>FR-06</span>
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Dataset</th>
                      <th>Classification</th>
                      <th>Retention</th>
                      <th>Legal hold</th>
                      <th>Archive</th>
                      <th>Retrieval test</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ARCHIVE.map((r) => (
                      <tr key={r[0]}>
                        {r.map((c) => (
                          <td key={c}>{c}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="ws-note">
                If a retrieval/integrity test fails, source destruction is blocked until remediation
                passes (PRD Table 15).
              </p>
            </section>
          )}

          {screen === 7 && (
            <section aria-label="Closure and Audit Center">
              <h2>Closure &amp; Audit Center</h2>
              <p className="ws-sub">
                The Final Gate. Tick every mandatory check (independent verification, mock) to
                enable certificate issuance.
              </p>
              {CLOSURE_CHECKS.map((c, i) => (
                <label className="ws-check" key={c}>
                  <input
                    type="checkbox"
                    checked={checks[i]}
                    onChange={() => setChecks((v) => v.map((x, j) => (j === i ? !x : x)))}
                  />{' '}
                  {c}
                </label>
              ))}
              <div className="ws-actions">
                <button type="button" className="ws-btn" onClick={loadEvidence}>
                  Load evidence manifest (API)
                </button>
                <button type="button" className="ws-btn" onClick={loadAudit}>
                  Load audit trail (API)
                </button>
                <button
                  type="button"
                  className="ws-btn primary"
                  disabled={!allChecks}
                  onClick={requestGate}
                >
                  Request Final Gate{' '}
                  {allChecks ? '' : `(${checks.filter(Boolean).length}/${CLOSURE_CHECKS.length})`}
                </button>
              </div>
              {evidenceMsg && (
                <p className="ws-note" role="status">
                  {evidenceMsg}
                </p>
              )}
              {auditData !== null &&
                (auditData.events.length ? (
                  <>
                    <p className="ws-note" role="status">
                      Audit chain: {auditData.chain?.valid ? 'valid' : 'BROKEN'} ·{' '}
                      {auditData.chain?.checked} events verified (per-tenant SHA-256 chain)
                    </p>
                    <ul className="ws-list">
                      {auditData.events.map((e) => (
                        <li key={e.event_id}>
                          <b>{e.action}</b> · {e.object} · {e.actor} ·{' '}
                          {new Date(e.timestamp).toLocaleString()}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="ws-note" role="status">
                    No audit events for this tenant yet — submit a case with the API running, then
                    load again.
                  </p>
                ))}
              {gateSent && (
                <article className="certificate ws-cert">
                  <p className="cert-id">Closure certificate issued (mock) · RETC-2026-00421</p>
                  <h3>{asset.name} — retired</h3>
                  <p>
                    Evidence bundle sealed · savings pending finance reconciliation (forecast ≠
                    realised) · CMDB updated.
                  </p>
                  {apiCert ? (
                    <p className="ws-ok">
                      API certificate: <b>{apiCert}</b> (verify via GET /api/v1/certificates/
                      {apiCert})
                    </p>
                  ) : (
                    <p className="ws-note">
                      No API certificate — local mock only (submit an API case, approve + rehearse,
                      then close).
                    </p>
                  )}
                </article>
              )}
              {!allChecks && (
                <p className="ws-note">
                  Certificate stays locked until all checks pass — fail closed.
                </p>
              )}
            </section>
          )}

          {screen === 8 && (
            <section aria-label="Connectors">
              <h2>Connectors</h2>
              <p className="ws-sub">
                Read-only source adapters (mock). <b>Sync</b> merges normalized records into this
                tenant's catalog; <b>Preview</b> shows them without writing. Source systems are
                never written to. <span>FR-01 · FR-02</span>
              </p>
              {!apiOk && (
                <p className="ws-blocked">
                  API offline — showing the bundled connector list; start the API (`npm run server`)
                  to sync. Everything below is inert until then.
                </p>
              )}
              {apiOk && alerts.length > 0 && (
                <div role="status">
                  {alerts.map((a) => (
                    <p
                      key={a.connector + a.type}
                      className={a.severity === 'error' ? 'ws-blocked' : 'ws-note'}
                    >
                      ⚠ <b>{a.severity}</b> · {a.message}
                    </p>
                  ))}
                </div>
              )}
              <div className="ws-actions">
                <button
                  type="button"
                  className="ws-btn primary"
                  disabled={!apiOk || !!syncingId}
                  onClick={syncAll}
                >
                  Sync all connectors
                </button>
                <button
                  type="button"
                  className="ws-btn"
                  disabled={!apiOk}
                  onClick={loadAlertHistory}
                >
                  Load alert history
                </button>
              </div>
              {alertHistory !== null &&
                (alertHistory.length ? (
                  <ul className="ws-list" role="status">
                    {alertHistory.map((e) => (
                      <li key={e.id}>
                        <b>{e.severity}</b> · {e.connector} · {e.type} — detected{' '}
                        {new Date(e.detected_at).toLocaleString()}
                        {e.resolved_at
                          ? ` · resolved ${new Date(e.resolved_at).toLocaleString()}`
                          : ' · open'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-note" role="status">
                    No alert history recorded for this tenant yet (alerts are recorded when they
                    first appear, and resolved when a sync clears them).
                  </p>
                ))}
              <p className="ws-note">
                Server-side scheduling: set <code>NEXUS_SYNC_INTERVAL_MS</code> (+ optional{' '}
                <code>NEXUS_SYNC_ON_START=true</code>) when starting the API.
              </p>
              <div className="ws-conn-grid">
                {connectors.map((c) => (
                  <article className="ws-card" key={c.id}>
                    <h3>
                      {c.name} <span className="chip">{c.type}</span>
                    </h3>
                    <p className="ws-note">
                      {c.mode} · readonly: {String(c.readonly)} · health: <b>{c.health}</b>
                      {c.enabled ? '' : ' · disabled on server'} · freshness:{' '}
                      <b>{c.freshness || 'unknown'}</b>
                      {c.last_sync_at ? ` · last sync ${fmtAge(c.age_seconds)}` : ''}
                    </p>
                    <div className="ws-actions">
                      <button
                        type="button"
                        className="ws-btn primary"
                        disabled={!apiOk || !c.enabled || syncingId === c.id}
                        onClick={() => syncConnector(c, true)}
                      >
                        {syncingId === c.id ? 'Syncing…' : 'Sync & merge'}
                      </button>
                      <button
                        type="button"
                        className="ws-btn"
                        disabled={!apiOk || !c.enabled || syncingId === c.id}
                        onClick={() => syncConnector(c, false)}
                      >
                        Preview only
                      </button>
                    </div>
                    {syncResults[c.id] && (
                      <p className="ws-ok" role="status">
                        {syncResults[c.id]}
                      </p>
                    )}
                  </article>
                ))}
              </div>
              <p className="ws-note">
                After a merge sync, open the Portfolio Dashboard or an Asset Dossier — new assets
                appear (try Cloud, then look for “Legacy Reporting Batch host”), and synced assets
                show their provenance line. Re-syncing is idempotent.
              </p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
