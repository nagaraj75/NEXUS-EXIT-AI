// NEXUS EXIT API scaffolding — dependency-free (node:http + node:sqlite).
// Implements Eng. Pack Table 4 REST surface. NOT production auth:
// DEV-ONLY API keys per tenant (override via NEXUS_API_KEYS JSON env). Replace with OIDC/JWT before any real deployment.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { CONNECTORS, connectorView, getConnector, isEnabled } from './connectors.mjs';
import { initPipelineTables, AgentPipeline, STAGE_DEFINITIONS, AGENT_DEFINITIONS } from './agents/agent-runtime.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = process.env.PORT || 8787;
const EXECUTION_ENABLED = process.env.NEXUS_ENABLE_EXECUTION === 'true';
const DATA_FILE =
  process.env.NEXUS_DATA_FILE || join(dirname(fileURLToPath(import.meta.url)), 'data.json');
const hash = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
const hashText = (s) => createHash('sha256').update(s).digest('hex'); // == hash(parsed body) when body was stored via JSON.stringify

// tenant_id -> API key (DEV ONLY defaults; override: NEXUS_API_KEYS='{"demo":"..."}')
const KEYS = (() => {
  try {
    return JSON.parse(process.env.NEXUS_API_KEYS || 'null') || null;
  } catch {
    return null;
  }
})() || { demo: 'demo-dev-key', acme: 'acme-dev-key' };
const tenantForKey = (key) => Object.entries(KEYS).find(([, k]) => k === key)?.[0];

// JWT (HS256) auth — enabled only when NEXUS_JWT_SECRET is set. A real IdP would
// use RS256 + JWKS/OIDC discovery; HS256 keeps this scaffolding testable offline.
const JWT_SECRET = process.env.NEXUS_JWT_SECRET || '';
function verifyJwt(token) {
  const parts = token.split('.');
  if (parts.length !== 3 || !JWT_SECRET) return null;
  try {
    const [h, p, sig] = parts;
    const header = JSON.parse(Buffer.from(h, 'base64url').toString());
    if (header.alg !== 'HS256') return null;
    const expected = createHmac('sha256', JWT_SECRET).update(`${h}.${p}`).digest();
    const actual = Buffer.from(sig, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
    if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (process.env.NEXUS_JWT_ISSUER && payload.iss !== process.env.NEXUS_JWT_ISSUER) return null;
    if (process.env.NEXUS_JWT_AUDIENCE && payload.aud !== process.env.NEXUS_JWT_AUDIENCE)
      return null;
    return payload;
  } catch {
    return null;
  }
}

// --- persistence: SQLite only (node:sqlite, zero deps); one-time legacy JSON import below ---
// Direct SQL writers — no in-memory cache. Each mutation does its own upsert(s).
// transaction (scaffolding scale — see DESIGN_DECISIONS D40–D42). One-time auto-import
// of a legacy DATA_FILE happens when the SQLite store is empty.
// SQLite is the only store now; DATA_FILE is read solely for the one-time legacy import below.
const DB_FILE =
  process.env.NEXUS_DB_FILE || join(dirname(fileURLToPath(import.meta.url)), 'data.db');
export let sqldb = null;

// Direct SQL writers — no in-memory cache. Each mutation does its own upsert(s).
function upsertCase(c) {
  sqldb
    .prepare(
      'INSERT INTO cases(id,tenant,state,asset_id,option,body) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant, state=excluded.state, asset_id=excluded.asset_id, option=excluded.option, body=excluded.body'
    )
    .run(c.case_id, c.tenant, c.state || '', c.asset_id || '', c.option || '', JSON.stringify(c));
}
function upsertPlan(p) {
  sqldb
    .prepare(
      'INSERT INTO plans(id,tenant,case_id,body) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant, case_id=excluded.case_id, body=excluded.body'
    )
    .run(p.plan_id, p.tenant, p.case_id || '', JSON.stringify(p));
}
function upsertRehearsal(r) {
  sqldb
    .prepare(
      'INSERT INTO rehearsals(id,tenant,case_id,body) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant, case_id=excluded.case_id, body=excluded.body'
    )
    .run(r.run_id, r.tenant, r.case_id || '', JSON.stringify(r));
}
function upsertCertificate(cert) {
  sqldb
    .prepare(
      'INSERT INTO certificates(id,tenant,body) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET tenant=excluded.tenant, body=excluded.body'
    )
    .run(cert.certificate_id, cert.tenant, JSON.stringify(cert));
}
function upsertCatalog(tenant, id, body) {
  sqldb
    .prepare(
      'INSERT INTO catalog(tenant,id,body) VALUES (?,?,?) ON CONFLICT(tenant,id) DO UPDATE SET body=excluded.body'
    )
    .run(tenant, id, JSON.stringify(body));
}
function upsertSyncState(key, info) {
  sqldb
    .prepare(
      'INSERT INTO sync_state(key,body) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body'
    )
    .run(key, JSON.stringify(info));
}
function upsertAlertHistory(e) {
  sqldb
    .prepare(
      'INSERT INTO alert_history(id,body) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body'
    )
    .run(e.id, JSON.stringify(e));
}
function upsertAudit(ev) {
  sqldb
    .prepare(
      'INSERT INTO audit(event_id,tenant_id,action,body) VALUES (?,?,?,?) ON CONFLICT(event_id) DO NOTHING'
    )
    .run(ev.event_id, ev.tenant_id, ev.action, JSON.stringify(ev));
}
function deleteAlertHistory(id) {
  sqldb.prepare('DELETE FROM alert_history WHERE id=?').run(id);
}
function deleteAudit(id) {
  sqldb.prepare('DELETE FROM audit WHERE event_id=?').run(id);
}
function upsertAssetRow(tenant, a) {
  sqldb
    .prepare(
      `INSERT INTO assets(tenant,id,name,type,env,owner,lifecycle,criticality,ros,rrs,cost,body) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(tenant,id) DO UPDATE SET name=excluded.name, type=excluded.type, env=excluded.env, owner=excluded.owner, lifecycle=excluded.lifecycle, criticality=excluded.criticality, ros=excluded.ros, rrs=excluded.rrs, cost=excluded.cost, body=excluded.body`
    )
    .run(
      tenant,
      a.id,
      a.name || '',
      a.type || '',
      a.env || '',
      a.owner || '',
      a.lifecycle || '',
      a.criticality || 'Medium',
      a.ros || 0,
      a.rrs || 0,
      a.cost || 0,
      JSON.stringify({ ...a, tenant })
    );
}
function seedAssetsTables() {
  const ins = sqldb.prepare(
    'INSERT OR IGNORE INTO assets(tenant,id,name,type,env,owner,lifecycle,criticality,ros,rrs,cost,body) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  );
  for (const tenant of Object.keys(KEYS))
    for (const a of ASSET_SEED)
      ins.run(
        tenant,
        a.id,
        a.name,
        a.type,
        a.env,
        a.owner,
        a.lifecycle,
        a.criticality,
        a.ros,
        a.rrs,
        a.cost,
        JSON.stringify({ ...a, tenant })
      );
  // catalog table is now the source of truth for overlays; no db.catalog mirror needed
}
function ensureTenantAssets(tenant) {
  if (sqldb.prepare('SELECT COUNT(*) n FROM assets WHERE tenant=?').get(tenant).n > 0) return;
  const ins = sqldb.prepare(
    'INSERT OR IGNORE INTO assets(tenant,id,name,type,env,owner,lifecycle,criticality,ros,rrs,cost,body) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
  );
  for (const a of ASSET_SEED)
    ins.run(
      tenant,
      a.id,
      a.name,
      a.type,
      a.env,
      a.owner,
      a.lifecycle,
      a.criticality,
      a.ros,
      a.rrs,
      a.cost,
      JSON.stringify({ ...a, tenant })
    );
  // any pre-existing catalog overlays are in the catalog table already
}
{
  sqldb = new DatabaseSync(DB_FILE);
  sqldb.exec(`CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, tenant TEXT, state TEXT, asset_id TEXT, option TEXT, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS plans(id TEXT PRIMARY KEY, tenant TEXT, case_id TEXT, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rehearsals(id TEXT PRIMARY KEY, tenant TEXT, case_id TEXT, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS dependencies(tenant TEXT, from_asset TEXT, to_asset TEXT, relation TEXT, confidence REAL, last_seen TEXT, PRIMARY KEY(tenant, from_asset, to_asset, relation));
    CREATE TABLE IF NOT EXISTS certificates(id TEXT PRIMARY KEY, tenant TEXT, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS catalog(tenant TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(tenant, id));
    CREATE TABLE IF NOT EXISTS sync_state(key TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS alert_history(id TEXT PRIMARY KEY, body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit(event_id TEXT PRIMARY KEY, tenant_id TEXT, action TEXT, body TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_cases_tenant ON cases(tenant);
    CREATE INDEX IF NOT EXISTS idx_plans_tenant ON plans(tenant);
    CREATE INDEX IF NOT EXISTS idx_rehearsals_tenant ON rehearsals(tenant);
    CREATE INDEX IF NOT EXISTS idx_certificates_tenant ON certificates(tenant);
    CREATE INDEX IF NOT EXISTS idx_audit_tenant_action ON audit(tenant_id, action);
    CREATE TABLE IF NOT EXISTS assets(tenant TEXT, id TEXT, name TEXT, type TEXT, env TEXT, owner TEXT, lifecycle TEXT, criticality TEXT, ros INTEGER, rrs INTEGER, cost INTEGER, body TEXT NOT NULL, PRIMARY KEY(tenant, id));
    CREATE INDEX IF NOT EXISTS idx_assets_tenant_owner ON assets(tenant, owner);
    CREATE INDEX IF NOT EXISTS idx_assets_tenant_lifecycle ON assets(tenant, lifecycle);`);
  // Promote hot case fields to columns on pre-existing DBs (state filtering uses the index).
  const caseCols = sqldb
    .prepare('PRAGMA table_info(cases)')
    .all()
    .map((r) => r.name);
  for (const col of ['state', 'asset_id', 'option'])
    if (!caseCols.includes(col)) sqldb.exec(`ALTER TABLE cases ADD COLUMN ${col} TEXT`);
  sqldb.exec(
    "UPDATE cases SET state=json_extract(body,'$.state'), asset_id=json_extract(body,'$.asset_id'), option=json_extract(body,'$.option') WHERE state IS NULL"
  );
  sqldb.exec('CREATE INDEX IF NOT EXISTS idx_cases_tenant_state ON cases(tenant, state)');
  for (const [tbl, col] of [
    ['plans', 'case_id'],
    ['rehearsals', 'case_id'],
  ]) {
    const cols = sqldb
      .prepare(`PRAGMA table_info(${tbl})`)
      .all()
      .map((r) => r.name);
    if (!cols.includes(col)) sqldb.exec(`ALTER TABLE ${tbl} ADD COLUMN ${col} TEXT`);
    sqldb.exec(`UPDATE ${tbl} SET ${col}=json_extract(body,'$.case_id') WHERE ${col} IS NULL`);
  }
  sqldb.exec('CREATE INDEX IF NOT EXISTS idx_plans_case ON plans(case_id)');
  sqldb.exec('CREATE INDEX IF NOT EXISTS idx_rehearsals_case ON rehearsals(case_id)');
  sqldb.exec('CREATE INDEX IF NOT EXISTS idx_deps_tenant_from ON dependencies(tenant, from_asset)');
  sqldb.exec('CREATE INDEX IF NOT EXISTS idx_deps_tenant_to ON dependencies(tenant, to_asset)');
  
  // Initialize pipeline tables
  initPipelineTables();
  
  const rows = (sql) => sqldb.prepare(sql).all();
  const total =
    sqldb.prepare('SELECT COUNT(*) n FROM cases').get().n +
    sqldb.prepare('SELECT COUNT(*) n FROM audit').get().n +
    sqldb.prepare('SELECT COUNT(*) n FROM alert_history').get().n;
  if (total === 0 && existsSync(DATA_FILE)) {
    try {
      const legacy = JSON.parse(readFileSync(DATA_FILE, 'utf8'));
      for (const c of Object.values(legacy.cases || {})) upsertCase(c);
      for (const p of Object.values(legacy.plans || {})) upsertPlan(p);
      for (const r of Object.values(legacy.rehearsals || {})) upsertRehearsal(r);
      for (const c of Object.values(legacy.certificates || {})) upsertCertificate(c);
      for (const [tenant, assets] of Object.entries(legacy.catalog || {}))
        for (const [id, body] of Object.entries(assets)) upsertCatalog(tenant, id, body);
      for (const [k, v] of Object.entries(legacy.syncState || {})) upsertSyncState(k, v);
      for (const e of legacy.alertHistory || []) upsertAlertHistory(e);
      for (const e of legacy.audit || []) upsertAudit(e);
      console.log(`migrated legacy JSON store ${DATA_FILE} -> sqlite ${DB_FILE}`);
    } catch (e) {
      console.error(`WARNING: corrupt legacy JSON ignored (${e.message})`);
    }
  } else if (total > 0)
    console.log(
      `loaded sqlite store ${DB_FILE} (cases=${sqldb.prepare('SELECT COUNT(*) n FROM cases').get().n}, audit=${sqldb.prepare('SELECT COUNT(*) n FROM audit').get().n})`
    );
}

// Seed = same illustrative assets as the workspace UI (per-tenant copies).
const ASSET_SEED = [
  {
    id: 'legacy-api',
    name: 'Legacy Order Status API',
    type: 'Application',
    env: 'Production',
    owner: 'Order Platform',
    lifecycle: 'Candidate',
    criticality: 'Medium',
    ros: 78,
    rrs: 42,
    cost: 182000,
    blockers: [],
  },
  {
    id: 'reporting-batch',
    name: 'Legacy Reporting Batch',
    type: 'Batch job',
    env: 'Production',
    owner: 'Finance Systems',
    lifecycle: 'Candidate',
    criticality: 'Low',
    ros: 85,
    rrs: 18,
    cost: 96000,
    blockers: [],
  },
  {
    id: 'portal-v1',
    name: 'Customer Portal v1',
    type: 'Application',
    env: 'Production',
    owner: 'Digital Experience',
    lifecycle: 'Assessed',
    criticality: 'High',
    ros: 64,
    rrs: 55,
    cost: 310000,
    blockers: [],
  },
  {
    id: 'notify-lib',
    name: 'Shared Notification Library',
    type: 'Shared library',
    env: 'Production',
    owner: 'Platform',
    lifecycle: 'Assessed',
    criticality: 'High',
    ros: 52,
    rrs: 71,
    cost: 48000,
    blockers: ['Shared component — 14 consumers'],
  },
  {
    id: 'analytics-pipe',
    name: 'Old Analytics Pipeline',
    type: 'Data pipeline',
    env: 'Production',
    owner: 'Data Platform',
    lifecycle: 'Candidate',
    criticality: 'High',
    ros: 71,
    rrs: 63,
    cost: 240000,
    blockers: ['Legal hold on 1 dataset'],
  },
  {
    id: 'crm-sync',
    name: 'Duplicate CRM Sync',
    type: 'Integration',
    env: 'Non-prod',
    owner: 'CRM Team',
    lifecycle: 'Deferred',
    criticality: 'Low',
    ros: 44,
    rrs: 24,
    cost: 22000,
    blockers: [],
  },
];
seedAssetsTables(); // after ASSET_SEED/KEYS exist
const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// --- connector sync engine (shared by manual sync route + scheduler) ---
const FRESHNESS_SLA_MS = +(process.env.NEXUS_FRESHNESS_SLA_MS || 24 * 3600 * 1000);
function mergeRecords(tenant, c, records, merge) {
  let upserts = 0;
  const out = records.map((r) => {
    const canonical = r.asset.canonical_name;
    const seedHit = ASSET_SEED.find((s) => s.name === canonical);
    const targetId = seedHit ? seedHit.id : slugify(canonical);
    if (merge) {
      const prevRow = sqldb
        .prepare('SELECT body FROM catalog WHERE tenant=? AND id=?')
        .get(tenant, targetId);
      const prev = prevRow
        ? JSON.parse(prevRow.body)
        : seedHit
          ? { ...seedHit }
          : {
              id: targetId,
              name: canonical,
              criticality: 'Medium',
              ros: 0,
              rrs: 0,
              cost: 0,
              blockers: [],
            };
      const body = {
        ...prev,
        id: targetId,
        name: canonical,
        type: r.asset.type,
        owner: r.asset.owner,
        env: r.asset.environment,
        lifecycle: r.asset.lifecycle,
        provenance: { connector: c.id, source_id: r.source_id, observed_at: r.observed_at },
      };
      upsertCatalog(tenant, targetId, body);
      upsertAssetRow(tenant, body);
      upserts += 1;
    }
    return { ...r, asset_id: merge ? targetId : null };
  });
  return { upserts, out };
}
// --- audit log: per-tenant SHA-256 hash chain (Eng. audit_event) ---
const auditHash = (e) =>
  hash({
    event_id: e.event_id,
    tenant_id: e.tenant_id,
    actor: e.actor,
    action: e.action,
    object: e.object,
    timestamp: e.timestamp,
    correlation_id: e.correlation_id,
    meta: e.meta,
    prev_hash: e.prev_hash,
  });
function audit(tenant, actor, action, object, correlation_id, meta = {}) {
  const prev = sqldb
    .prepare('SELECT body FROM audit WHERE tenant_id=? ORDER BY rowid DESC LIMIT 1')
    .get(tenant);
  const prevHash = prev ? JSON.parse(prev.body).hash : null;
  const core = {
    event_id: randomUUID(),
    tenant_id: tenant,
    actor,
    action,
    object,
    timestamp: new Date().toISOString(),
    correlation_id: correlation_id || null,
    meta,
    prev_hash: prevHash,
  };
  const ev = { ...core, hash: auditHash(core) };
  sqldb
    .prepare('INSERT INTO audit(event_id,tenant_id,action,body) VALUES (?,?,?,?)')
    .run(ev.event_id, ev.tenant_id, ev.action, JSON.stringify(ev));
  upsertAudit(ev);
  // Trim cap
  const count = sqldb.prepare('SELECT COUNT(*) n FROM audit').get().n;
  if (count > 5000) {
    const excess = sqldb
      .prepare('SELECT event_id FROM audit ORDER BY rowid ASC LIMIT ?')
      .all(count - 5000);
    for (const row of excess) {
      deleteAudit(row.event_id);
    }
  }
  return ev;
}
function verifyChain(tenant) {
  // Query-backed read: in SQLite mode the chain is verified from the audit table
  // (tenant-leading index), not the in-memory copy.
  const events = sqldb
    .prepare('SELECT body FROM audit WHERE tenant_id=? ORDER BY rowid ASC')
    .all(tenant)
    .map((r) => JSON.parse(r.body));
  let valid = true;
  events.forEach((e, i) => {
    if (i > 0 && e.prev_hash !== events[i - 1].hash) valid = false;
    if (auditHash(e) !== e.hash) valid = false;
  });
  return { valid, checked: events.length, anchor_event_id: events[0]?.event_id || null };
}
function recordSync(tenant, c, info, ctx = {}) {
  const at = new Date().toISOString();
  sqldb
    .prepare(
      'INSERT INTO sync_state(key,body) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET body=excluded.body'
    )
    .run(`${tenant}:${c.id}`, JSON.stringify({ last_sync_at: at, ...info }));
  upsertSyncState(`${tenant}:${c.id}`, { last_sync_at: at, ...info });
  audit(tenant, ctx.actor || 'scheduler', 'connector.sync', c.id, ctx.correlation_id, {
    upserts: info.upserts,
    count: info.count,
    merged: info.merged,
  });
  reconcileAlerts(tenant, ctx); // a fresh sync resolves never-synced/stale transitions immediately
  return at;
}
function viewFor(c, tenant) {
  const st = sqldb.prepare('SELECT body FROM sync_state WHERE key=?').get(`${tenant}:${c.id}`);
  const syncInfo = st ? JSON.parse(st.body) : null;
  const age = syncInfo ? Math.floor((Date.now() - new Date(syncInfo.last_sync_at)) / 1000) : null;
  return {
    ...connectorView(c),
    last_sync_at: syncInfo?.last_sync_at || null,
    age_seconds: age,
    freshness: age === null ? 'never-synced' : age * 1000 > FRESHNESS_SLA_MS ? 'stale' : 'fresh',
    last_upserts: syncInfo?.upserts ?? null,
  };
}
function currentAlerts(tenant) {
  const alerts = [];
  for (const c of CONNECTORS) {
    const v = viewFor(c, tenant);
    if (!isEnabled(c))
      alerts.push({
        connector: c.id,
        severity: 'info',
        type: 'disabled',
        message: `${c.id} is disabled (NEXUS_DISABLE_CONNECTORS)`,
      });
    else if (v.freshness === 'never-synced')
      alerts.push({
        connector: c.id,
        severity: 'warning',
        type: 'never-synced',
        message: `${c.id} has never been synced for tenant ${tenant}`,
      });
    else if (v.freshness === 'stale')
      alerts.push({
        connector: c.id,
        severity: 'error',
        type: 'stale',
        age_seconds: v.age_seconds,
        last_sync_at: v.last_sync_at,
        message: `${c.id} last synced ${v.age_seconds}s ago — exceeds freshness SLA (${Math.round(FRESHNESS_SLA_MS / 1000)}s)`,
      });
  }
  return alerts;
}
const alertsFor = (tenant) => ({
  tenant,
  sla_ms: FRESHNESS_SLA_MS,
  checked_at: new Date().toISOString(),
  alerts: currentAlerts(tenant),
});
// Persisted alert history: entries are created when an alert first appears and
// resolved when it disappears (transition-based, not per-evaluation logging).
function reconcileAlerts(tenant, ctx = {}) {
  const actor = ctx.actor || 'system';
  const cur = currentAlerts(tenant);
  const key = (a) => `${a.connector}:${a.type}`;
  const curKeys = new Set(cur.map(key));
  const now = new Date().toISOString();
  let changed = false;

  // Open new alerts
  for (const a of cur) {
    const exists = sqldb
      .prepare(
        "SELECT 1 FROM alert_history WHERE json_extract(body,'$.tenant')=? AND json_extract(body,'$.status')='open' AND json_extract(body,'$.connector')=? AND json_extract(body,'$.type')=? LIMIT 1"
      )
      .get(tenant, a.connector, a.type);
    if (!exists) {
      const entry = {
        id: randomUUID(),
        tenant,
        connector: a.connector,
        type: a.type,
        severity: a.severity,
        message: a.message,
        age_seconds: a.age_seconds ?? null,
        detected_at: now,
        resolved_at: null,
        status: 'open',
      };
      upsertAlertHistory(entry);
      audit(tenant, actor, 'alert.opened', key(a), ctx.correlation_id, {
        severity: a.severity,
        message: a.message,
      });
      changed = true;
    }
  }

  // Resolve cleared alerts
  const openAlerts = sqldb
    .prepare(
      "SELECT id, body FROM alert_history WHERE json_extract(body,'$.tenant')=? AND json_extract(body,'$.status')='open'"
    )
    .all(tenant);
  for (const row of openAlerts) {
    const e = JSON.parse(row.body);
    if (!curKeys.has(key(e))) {
      e.status = 'resolved';
      e.resolved_at = now;
      upsertAlertHistory(e);
      audit(tenant, actor, 'alert.resolved', key(e), ctx.correlation_id, {
        detected_at: e.detected_at,
      });
      changed = true;
    }
  }

  // Trim cap
  const count = sqldb.prepare('SELECT COUNT(*) n FROM alert_history').get().n;
  if (count > 1000) {
    const excess = sqldb
      .prepare('SELECT id FROM alert_history ORDER BY rowid ASC LIMIT ?')
      .all(count - 1000);
    for (const row of excess) {
      deleteAlertHistory(row.id);
    }
    changed = true;
  }

  return cur;
}
const edges = [
  { from: 'legacy-api', to: 'portal-v1', relation: 'consumer', confidence: 0.92 },
  { from: 'legacy-api', to: 'analytics-pipe', relation: 'data-flow', confidence: 0.81 },
  { from: 'notify-lib', to: 'legacy-api', relation: 'shared-library', confidence: 0.97 },
];
function seedTenantDependencies(tenant) {
  if (!sqldb) return;
  const ins = sqldb.prepare('INSERT OR IGNORE INTO dependencies VALUES (?,?,?,?,?,?)');
  const now = new Date().toISOString();
  for (const e of edges) ins.run(tenant, e.from, e.to, e.relation, e.confidence, now);
}
function ensureTenantDependencies(tenant) {
  if (!sqldb) return;
  if (sqldb.prepare('SELECT COUNT(*) n FROM dependencies WHERE tenant=?').get(tenant).n === 0)
    seedTenantDependencies(tenant);
}
for (const t of Object.keys(KEYS)) seedTenantDependencies(t);

function problem(res, status, title, detail, reqId) {
  res.writeHead(status, { 'Content-Type': 'application/problem+json' });
  res.end(JSON.stringify({ type: 'about:blank', title, status, detail, request_id: reqId }));
}
function json(res, status, body, reqId) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'X-Request-Id': reqId });
  res.end(JSON.stringify(body));
}
const readBody = (req) =>
  new Promise((resolve) => {
    let d = '';
    req.on('data', (c) => (d += c));
    req.on('end', () => {
      try {
        resolve(d ? JSON.parse(d) : {});
      } catch {
        resolve(null);
      }
    });
  });
// SQL-backed reads for handler decisions: fresh row from SQLite.
const getCase = (id, tenant) => {
  const r = sqldb.prepare('SELECT body FROM cases WHERE id=? AND tenant=?').get(id, tenant);
  if (!r) return undefined;
  return JSON.parse(r.body);
};
const getPlan = (id) => {
  const r = sqldb.prepare('SELECT body FROM plans WHERE id=?').get(id);
  if (!r) return undefined;
  return JSON.parse(r.body);
};
const getAssetRow = (tenant, id) => {
  ensureTenantAssets(tenant);
  const r = sqldb.prepare('SELECT body FROM assets WHERE tenant=? AND id=?').get(tenant, id);
  return r ? { ...JSON.parse(r.body), tenant } : undefined;
};

const server = createServer(async (req, res) => {
  const reqId = randomUUID();
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, X-Tenant-Id, Authorization, Idempotency-Key'
  );
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname.replace(/\/$/, '') || '/';
  const body = req.method === 'POST' ? await readBody(req) : {};
  if (req.method === 'POST' && body === null)
    return problem(res, 400, 'Bad request', 'Body must be valid JSON', reqId);

  if (p === '/api/v1/health')
    return json(
      res,
      200,
      {
        status: 'ok',
        execution_enabled: EXECUTION_ENABLED,
        auth: 'Bearer API key required for data routes',
        store: 'sqlite',
        data_file: DB_FILE,
        request_id: reqId,
      },
      reqId
    );
  if (!p.startsWith('/api/v1/'))
    return json(
      res,
      200,
      {
        service: 'nexus-exit-api (scaffolding)',
        auth: 'Authorization: Bearer <tenant-api-key>',
        routes:
          'GET /api/v1/assets | /api/v1/assets/:id(/dependencies) | POST /api/v1/retirement-cases | /cases/:id/(assess|plans|rehearsals|execute|pause|rollback|evidence|close) | /plans/:id/(validate|approvals) | GET /api/v1/certificates/:id',
      },
      reqId
    );

  // --- auth + tenant isolation (everything under /api/v1/ beyond health) ---
  // Bearer credential may be a tenant API key (full dev access, roles=null) or an
  // HS256 JWT with tenant_id/tid claim + roles (when NEXUS_JWT_SECRET is set).
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const jwt = token.includes('.') ? verifyJwt(token) : null;
  let tenant = jwt ? jwt.tenant_id || jwt.tid : tenantForKey(token);
  let roles = jwt ? (Array.isArray(jwt.roles) ? jwt.roles : []) : null;
  const actor = jwt ? `jwt:${jwt.sub || tenant}` : `apikey:${tenant}`;
  const actx = { actor, correlation_id: reqId };
  if (jwt && !tenant)
    return problem(res, 401, 'Unauthenticated', 'JWT is missing a tenant_id/tid claim', reqId);
  if (!tenant)
    return problem(
      res,
      401,
      'Unauthenticated',
      'Missing or invalid Bearer credential (API key or JWT)',
      reqId
    );
  if (req.headers['x-tenant-id'] && req.headers['x-tenant-id'] !== tenant)
    return problem(
      res,
      403,
      'Forbidden',
      `X-Tenant-Id does not match the tenant for this API key (${tenant})`,
      reqId
    );
  if (p === '/api/v1/assets' && req.method === 'GET') {
    const f = (k) => url.searchParams.get(k);
    const page = Math.max(1, +f('page') || 1),
      limit = Math.min(100, Math.max(1, +f('limit') || 20));
    ensureTenantAssets(tenant);
    const where = ['tenant=?'],
      args = [tenant];
    for (const col of ['type', 'owner', 'lifecycle', 'criticality'])
      if (f(col)) {
        where.push(`${col}=?`);
        args.push(f(col));
      }
    if (f('q')) {
      where.push('(name LIKE ? OR owner LIKE ?)');
      args.push(`%${f('q')}%`, `%${f('q')}%`);
    }
    const w = where.join(' AND ');
    const total = sqldb.prepare(`SELECT COUNT(*) n FROM assets WHERE ${w}`).get(...args).n;
    const data = sqldb
      .prepare(`SELECT body FROM assets WHERE ${w} ORDER BY id LIMIT ? OFFSET ?`)
      .all(...args, limit, (page - 1) * limit)
      .map((r) => ({ ...JSON.parse(r.body), tenant }));
    return json(res, 200, { tenant, source: 'sqlite', data, page, limit, total }, reqId);
  }

  if (p === '/api/v1/cases' && req.method === 'GET') {
    const f = (k) => url.searchParams.get(k);
    const page = Math.max(1, +f('page') || 1),
      limit = Math.min(100, Math.max(1, +f('limit') || 20));
    const where = ['tenant=?'],
      args = [tenant];
    if (f('state')) {
      where.push('state=?');
      args.push(f('state'));
    }
    if (f('asset_id')) {
      where.push('asset_id=?');
      args.push(f('asset_id'));
    }
    const w = where.join(' AND ');
    const total = sqldb.prepare(`SELECT COUNT(*) n FROM cases WHERE ${w}`).get(...args).n;
    const data = sqldb
      .prepare(`SELECT body FROM cases WHERE ${w} ORDER BY rowid DESC LIMIT ? OFFSET ?`)
      .all(...args, limit, (page - 1) * limit)
      .map((r) => JSON.parse(r.body));
    return json(res, 200, { tenant, source: 'sqlite', data, page, limit, total }, reqId);
  }

  // Connector framework: list + read-only sync of normalized mock records (zero writes).
  const connMatch = p.match(/^\/api\/v1\/connectors(?:\/([^/]+)(?:\/([^/]+))?)?$/);
  if (connMatch) {
    if (connMatch[1] === 'alerts' && connMatch[2] !== 'history' && req.method === 'GET') {
      reconcileAlerts(tenant, actx);
      return json(res, 200, alertsFor(tenant), reqId);
    }
    if (connMatch[1] === 'alerts' && connMatch[2] === 'history' && req.method === 'GET') {
      reconcileAlerts(tenant, actx);
      const status = url.searchParams.get('status') || 'all';
      const limit = Math.min(200, Math.max(1, +url.searchParams.get('limit') || 50));
      const where = status === 'all' ? '' : "AND json_extract(body,'$.status')=?";
      const args = status === 'all' ? [tenant, limit] : [tenant, status, limit];
      const rows = sqldb
        .prepare(
          `SELECT body FROM alert_history WHERE json_extract(body,'$.tenant')=? ${where} ORDER BY rowid DESC LIMIT ?`
        )
        .all(...args);
      const history = rows.map((r) => JSON.parse(r.body));
      return json(res, 200, { tenant, status, count: history.length, history }, reqId);
    }
    if (!connMatch[1] && req.method === 'GET')
      return json(
        res,
        200,
        { tenant, sla_ms: FRESHNESS_SLA_MS, connectors: CONNECTORS.map((c) => viewFor(c, tenant)) },
        reqId
      );
    const c = getConnector(connMatch[1]);
    if (!c) return problem(res, 404, 'Connector not found', connMatch[1], reqId);
    if (connMatch[2] === 'sync' && req.method === 'POST') {
      if (!isEnabled(c))
        return problem(
          res,
          409,
          'Connector disabled',
          `${c.id} is disabled (NEXUS_DISABLE_CONNECTORS)`,
          reqId
        );
      const records = c.records();
      const merge = body.merge !== false; // default: upsert into catalog; {merge:false} = preview only
      const { upserts, out } = mergeRecords(tenant, c, records, merge);
      const syncedAt = recordSync(
        tenant,
        c,
        { upserts, count: records.length, merged: merge },
        actx
      );
      return json(
        res,
        200,
        {
          tenant,
          connector: c.id,
          mode: c.mode,
          writes: 0,
          merged: merge,
          catalog_upserts: upserts,
          catalog_size: sqldb.prepare('SELECT COUNT(*) n FROM catalog WHERE tenant=?').get(tenant)
            .n,
          synced_at: syncedAt,
          count: records.length,
          records: out,
        },
        reqId
      );
    }
    return json(res, 200, { tenant, connector: viewFor(c, tenant) }, reqId);
  }

  const assetMatch = p.match(/^\/api\/v1\/assets\/([^/]+)(\/dependencies)?$/);
  if (assetMatch && req.method === 'GET') {
    const a = getAssetRow(tenant, assetMatch[1]);
    if (!a) return problem(res, 404, 'Asset not found', assetMatch[1], reqId);
    if (assetMatch[2]) {
      const depth = +url.searchParams.get('depth') || 1;
      ensureTenantDependencies(tenant);
      const rows =
        depth > 1
          ? sqldb
              .prepare(
                'SELECT from_asset,to_asset,relation,confidence FROM dependencies WHERE tenant=? AND (from_asset=? OR to_asset=?)'
              )
              .all(tenant, a.id, a.id)
          : sqldb
              .prepare(
                'SELECT from_asset,to_asset,relation,confidence FROM dependencies WHERE tenant=? AND from_asset=?'
              )
              .all(tenant, a.id);
      const es = rows.map((r) => ({
        from: r.from_asset,
        to: r.to_asset,
        relation: r.relation,
        confidence: r.confidence,
      }));
      const source = 'sqlite';
      return json(
        res,
        200,
        {
          tenant,
          source,
          asset_id: a.id,
          depth,
          edges: es,
          unknowns: [
            { detail: 'Possible undocumented consumer', confidence: 0.3, blocksTier3Plus: true },
          ],
        },
        reqId
      );
    }
    return json(res, 200, a, reqId);
  }

  if (p === '/api/v1/retirement-cases' && req.method === 'POST') {
    const a = getAssetRow(tenant, body.asset_id);
    if (!body.asset_id)
      return problem(res, 400, 'Validation failed', 'asset_id is required', reqId);
    if (!a) return problem(res, 404, 'Asset not found', body.asset_id, reqId);
    const option = body.option || 'Retire';
    if (!['Retain', 'Remediate', 'Consolidate', 'Retire'].includes(option))
      return problem(
        res,
        400,
        'Validation failed',
        'option must be Retain|Remediate|Consolidate|Retire',
        reqId
      );
    const c = {
      case_id: `RETC-${randomUUID().slice(0, 8)}`,
      tenant,
      asset_id: a.id,
      option,
      rationale: body.rationale || '',
      state: 'CASE_PROPOSED',
      ros: a.ros,
      rrs: a.rrs,
      blockers: a.blockers,
      created_at: new Date().toISOString(),
    };
    upsertCase(c);
    audit(tenant, actor, 'case.created', c.case_id, reqId, { asset_id: a.id, option });
    return json(res, 201, c, reqId);
  }

  const caseMatch = p.match(
    /^\/api\/v1\/cases\/([^/]+)\/(assess|plans|rehearsals|execute|pause|rollback|evidence|close)$/
  );
  const planMatch = p.match(/^\/api\/v1\/plans\/([^/]+)\/(validate|approvals)$/);
  const certMatch = p.match(/^\/api\/v1\/certificates\/([^/]+)$/);

  if (certMatch && req.method === 'GET') {
    const certRow = sqldb
      .prepare('SELECT body FROM certificates WHERE id=? AND tenant=?')
      .get(certMatch[1], tenant);
    const cert = certRow ? JSON.parse(certRow.body) : null;
    return cert
      ? json(res, 200, cert, reqId)
      : problem(res, 404, 'Certificate not found', certMatch[1], reqId);
  }

  if (p === '/api/v1/portfolio/summary' && req.method === 'GET') {
    try {
      const count = (sql, ...args) => sqldb.prepare(sql).get(...args)?.n ?? 0;
      const byState = {};
      for (const r of sqldb
        .prepare('SELECT state, COUNT(*) n FROM cases WHERE tenant=? GROUP BY state')
        .all(tenant))
        byState[r.state] = r.n;
      return json(
        res,
        200,
        {
          tenant,
          source: 'sqlite',
          cases_total: count('SELECT COUNT(*) n FROM cases WHERE tenant=?', tenant),
          cases_by_state: byState,
          plans: count('SELECT COUNT(*) n FROM plans WHERE tenant=?', tenant),
          certificates: count('SELECT COUNT(*) n FROM certificates WHERE tenant=?', tenant),
          audit_events: count('SELECT COUNT(*) n FROM audit WHERE tenant_id=?', tenant),
          open_alerts: count(
            "SELECT COUNT(*) n FROM alert_history WHERE json_extract(body,'$.tenant')=? AND json_extract(body,'$.status')='open'",
            tenant
          ),
          catalog_entries: count('SELECT COUNT(*) n FROM catalog WHERE tenant=?', tenant),
        },
        reqId
      );
    } catch (err) {
      return problem(res, 500, 'Summary failed', err.message, reqId);
    }
  }

  if (p === '/api/v1/audit' && req.method === 'GET') {
    const actionF = url.searchParams.get('action') || '';
    const limit = Math.min(200, Math.max(1, +url.searchParams.get('limit') || 50));
    const rows = actionF
      ? sqldb
          .prepare(
            'SELECT body FROM audit WHERE tenant_id=? AND action LIKE ? ORDER BY rowid DESC LIMIT ?'
          )
          .all(tenant, `${actionF}%`, limit)
      : sqldb
          .prepare('SELECT body FROM audit WHERE tenant_id=? ORDER BY rowid DESC LIMIT ?')
          .all(tenant, limit);
    const events = rows.map((r) => JSON.parse(r.body));
    return json(
      res,
      200,
      { tenant, count: events.length, source: 'sqlite', chain: verifyChain(tenant), events },
      reqId
    );
  }

  if (planMatch && req.method === 'POST') {
    const plan = getPlan(planMatch[1]);
    const c = plan && getCase(plan.case_id, tenant);
    if (!plan || !c) return problem(res, 404, 'Plan not found', planMatch[1], reqId);
    if (planMatch[2] === 'validate') {
      const findings = [];
      if (c.blockers.length && c.option === 'Retire')
        findings.push({
          severity: 'high',
          detail: `Hard blockers unresolved: ${c.blockers.join('; ')}`,
        });
      if (c.rrs >= 70)
        findings.push({
          severity: 'high',
          detail: 'RRS ≥70 — enhanced review and restricted execution required',
        });
      findings.push({
        severity: 'low',
        detail: 'Graph contains unknowns — confidence caveat applies',
      });
      const blocked = findings.some((f) => f.severity === 'high');
      c.state = blocked ? 'PLAN_REWORK' : 'PLAN_READY';
      upsertCase(c);
      audit(tenant, actor, 'plan.validated', plan.plan_id, reqId, { state: c.state, blocked });
      return json(
        res,
        200,
        { plan_id: plan.plan_id, case_id: c.case_id, state: c.state, blocked, findings },
        reqId
      );
    }
    if (roles && !roles.some((r) => ['approver', 'owner', 'admin'].includes(r)))
      return problem(
        res,
        403,
        'Forbidden',
        `JWT roles [${roles.join(', ')}] cannot approve — requires approver|owner|admin`,
        reqId
      );
    if (!body.approver || /agent/i.test(body.approver)) {
      audit(tenant, actor, 'plan.approval_rejected', plan.plan_id, reqId, {
        approver: body.approver || null,
        reason: 'agent-or-missing-approver',
      });
      return problem(
        res,
        403,
        'Forbidden',
        'Approver must be an accountable human role, not an agent',
        reqId
      );
    }
    if (!['approve', 'reject', 'request_changes'].includes(body.decision))
      return problem(
        res,
        400,
        'Validation failed',
        'decision must be approve|reject|request_changes',
        reqId
      );
    const approval = {
      approval_id: randomUUID(),
      plan_id: plan.plan_id,
      gate: body.gate || 'owner',
      approver: body.approver,
      decision: body.decision,
      rationale: body.rationale || '',
      at: new Date().toISOString(),
      hash: '',
    };
    approval.hash = hash(approval);
    plan.approvals.push(approval);
    upsertPlan(plan);
    upsertCase(c);
    audit(tenant, actor, 'plan.approval', plan.plan_id, reqId, {
      decision: body.decision,
      approver: body.approver,
      gate: approval.gate,
    });
    if (body.decision === 'approve') c.state = 'PLAN_READY';
    return json(res, 201, approval, reqId);
  }

  if (caseMatch && (req.method === 'POST' || req.method === 'GET')) {
    const c = getCase(caseMatch[1], tenant);
    if (!c) return problem(res, 404, 'Case not found', caseMatch[1], reqId);
    const action = caseMatch[2];

    if (action === 'assess' && req.method === 'POST') {
      c.state = 'ASSESSED';
      upsertCase(c);
      audit(tenant, actor, 'case.assessed', c.case_id, reqId, { ros: c.ros, rrs: c.rrs });
      return json(
        res,
        200,
        {
          case_id: c.case_id,
          ros: c.ros,
          rrs: c.rrs,
          option: c.option,
          blockers: c.blockers,
          note: 'Scores are advisory and separate — never authorise shutdown',
          hash: hash({ c: c.case_id, ros: c.ros, rrs: c.rrs }),
        },
        reqId
      );
    }
    if (action === 'plans' && req.method === 'POST') {
      const plan = {
        plan_id: `PLAN-${randomUUID().slice(0, 8)}`,
        case_id: c.case_id,
        version: sqldb.prepare('SELECT COUNT(*) n FROM plans WHERE case_id=?').get(c.case_id).n + 1,
        option: c.option,
        target_state: body.target_state || 'TBD by Retirement Architect',
        tasks: [
          { step: 'Rehearse migration', owner: 'asset owner' },
          { step: 'Archive + retrieval test', owner: 'Data Steward' },
          { step: 'Staged shutdown + rollback ready', owner: 'SRE' },
        ],
        rollback_plan: 'Re-enable endpoint, restore config (tested in rehearsal)',
        approvals: [],
      };
      upsertPlan(plan);
      audit(tenant, actor, 'plan.created', plan.plan_id, reqId, {
        case_id: c.case_id,
        version: plan.version,
      });
      return json(res, 201, plan, reqId);
    }
    if (action === 'rehearsals' && req.method === 'POST') {
      const key = req.headers['idempotency-key'];
      if (key) {
        const dupRow = sqldb
          .prepare(
            "SELECT body FROM rehearsals WHERE case_id=? AND json_extract(body,'$.idempotency_key')=?"
          )
          .get(c.case_id, key);
        const dup = dupRow ? JSON.parse(dupRow.body) : undefined;
        if (dup) {
          audit(tenant, actor, 'rehearsal.deduped', dup.run_id, reqId, { idempotency_key: key });
          return json(res, 200, dup, reqId);
        }
      }
      if (sqldb.prepare('SELECT COUNT(*) n FROM plans WHERE case_id=?').get(c.case_id).n === 0)
        return problem(res, 409, 'No plan', 'Create a plan before rehearsal', reqId);
      const r = {
        run_id: `REH-${randomUUID().slice(0, 8)}`,
        case_id: c.case_id,
        tenant,
        result: 'PASS (simulated)',
        production_writes: 0,
        idempotency_key: key || null,
        at: new Date().toISOString(),
      };
      upsertRehearsal(r);
      audit(tenant, actor, 'rehearsal.created', r.run_id, reqId, {
        case_id: c.case_id,
        production_writes: 0,
      });
      return json(res, 201, r, reqId);
    }
    if (action === 'execute' && req.method === 'POST') {
      if (!EXECUTION_ENABLED) {
        audit(tenant, actor, 'execution.attempt_denied', c.case_id, reqId, {
          reason: 'execution_disabled',
        });
        return problem(
          res,
          403,
          'Execution disabled',
          'Production execution is disabled in this scaffolding. Set NEXUS_ENABLE_EXECUTION=true only in a controlled pilot with signed approvals.',
          reqId
        );
      }
      return problem(
        res,
        501,
        'Not implemented',
        'Execution broker is intentionally not implemented in scaffolding',
        reqId
      );
    }
    if (action === 'pause' && req.method === 'POST') {
      c.state = 'PAUSED';
      upsertCase(c);
      audit(tenant, actor, 'case.paused', c.case_id, reqId, { reason: body.reason || '' });
      return json(
        res,
        200,
        { case_id: c.case_id, state: c.state, reason: body.reason || '' },
        reqId
      );
    }
    if (action === 'rollback' && req.method === 'POST') {
      c.state = 'ROLLBACK';
      upsertCase(c);
      audit(tenant, actor, 'case.rollback', c.case_id, reqId, {});
      return json(
        res,
        200,
        {
          case_id: c.case_id,
          state: c.state,
          note: 'Simulated scaffolding — no real systems touched',
        },
        reqId
      );
    }
    if (action === 'evidence' && req.method === 'GET') {
      // Hashes are over the stored body text — identical to hash(parsed) since saves store JSON.stringify(entity).
      const items = [];
      const caseRow = sqldb
        .prepare('SELECT body FROM cases WHERE id=? AND tenant=?')
        .get(c.case_id, tenant);
      if (caseRow) items.push({ kind: 'case', ref: c.case_id, hash: hashText(caseRow.body) });
      for (const r of sqldb
        .prepare('SELECT body FROM plans WHERE case_id=? ORDER BY rowid')
        .all(c.case_id)) {
        items.push({ kind: 'plan', ref: JSON.parse(r.body).plan_id, hash: hashText(r.body) });
        JSON.parse(r.body).approvals.forEach((a) =>
          items.push({ kind: 'approval', ref: a.approval_id, hash: a.hash })
        );
      }
      for (const r of sqldb
        .prepare('SELECT body FROM rehearsals WHERE case_id=? ORDER BY rowid')
        .all(c.case_id))
        items.push({ kind: 'rehearsal', ref: JSON.parse(r.body).run_id, hash: hashText(r.body) });
      return json(
        res,
        200,
        { case_id: c.case_id, tenant, source: 'sqlite', evidence: items },
        reqId
      );
    }
    if (action === 'close' && req.method === 'POST') {
      const casePlans = sqldb
        .prepare('SELECT body FROM plans WHERE case_id=?')
        .all(c.case_id)
        .map((r) => JSON.parse(r.body));
      const approved = casePlans.some((pl) => pl.approvals.some((a) => a.decision === 'approve'));
      const rehearsed =
        sqldb.prepare('SELECT COUNT(*) n FROM rehearsals WHERE case_id=?').get(c.case_id).n > 0;
      if (c.blockers.length) {
        audit(tenant, actor, 'case.close_refused', c.case_id, reqId, {
          reason: 'blockers',
          blockers: c.blockers,
        });
        return problem(
          res,
          409,
          'Blocked',
          `Hard blockers unresolved: ${c.blockers.join('; ')}`,
          reqId
        );
      }
      if (!approved || !rehearsed) {
        audit(tenant, actor, 'case.close_refused', c.case_id, reqId, {
          reason: 'gate_not_met',
          approved,
          rehearsed,
        });
        return problem(
          res,
          409,
          'Final Gate not met',
          `Requires human approval (${approved ? '✓' : '✗'}) and rehearsal (${rehearsed ? '✓' : '✗'})`,
          reqId
        );
      }
      c.state = 'CLOSED';
      const cert = {
        certificate_id: `CERT-${randomUUID().slice(0, 8)}`,
        case_id: c.case_id,
        asset_id: c.asset_id,
        tenant,
        outcome: 'Retired (mock)',
        issued_at: new Date().toISOString(),
        evidence_manifest: casePlans.map((x) => hash(x)),
      };
      cert.hash = hash(cert);
      upsertCertificate(cert);
      upsertCase(c);
      audit(tenant, actor, 'case.closed', c.case_id, reqId, {
        certificate_id: cert.certificate_id,
      });
      return json(res, 201, cert, reqId);
    }
    return problem(res, 405, 'Method not allowed', `${req.method} ${p}`, reqId);
  }

  // ============================================================
  // AGENT PIPELINE ENDPOINTS
  // ============================================================

  // POST /api/v1/cases/:id/pipeline/run - Run next stage
  const pipelineRunMatch = p.match(/^\/api\/v1\/cases\/([^/]+)\/pipeline\/run$/);
  if (pipelineRunMatch && req.method === 'POST') {
    const c = getCase(pipelineRunMatch[1], tenant);
    if (!c) return problem(res, 404, 'Case not found', pipelineRunMatch[1], reqId);

    const pipeline = new AgentPipeline(tenant, c.case_id);
    await pipeline.initialize();

    const result = await pipeline.runStage(pipeline.getCurrentStage().id, { case: c });
    return json(res, 200, { ...result, pipelineStatus: pipeline.getPipelineStatus() }, reqId);
  }

  // POST /api/v1/cases/:id/pipeline/gate - Pass/fail human gate
  const pipelineGateMatch = p.match(/^\/api\/v1\/cases\/([^/]+)\/pipeline\/gate$/);
  if (pipelineGateMatch && req.method === 'POST') {
    const c = getCase(pipelineGateMatch[1], tenant);
    if (!c) return problem(res, 404, 'Case not found', pipelineGateMatch[1], reqId);

    if (!body.approved && body.approved !== false) {
      return problem(res, 400, 'Validation failed', 'approved (boolean) is required', reqId);
    }

    const pipeline = new AgentPipeline(tenant, c.case_id);
    await pipeline.initialize();

    const currentStage = pipeline.getCurrentStage();
    if (!currentStage) {
      return problem(res, 400, 'Bad request', 'Pipeline already complete', reqId);
    }

    const stageState = pipeline.stageStates.get(currentStage.id);
    if (stageState.state !== 'AWAITING_GATE') {
      return problem(res, 409, 'Conflict', `Stage not awaiting gate: ${stageState.state}`, reqId);
    }

    const result = await pipeline.passHumanGate(currentStage.id, body.approved, body.notes || '');
    return json(res, 200, { ...result, pipelineStatus: pipeline.getPipelineStatus() }, reqId);
  }

  // GET /api/v1/cases/:id/pipeline/status - Get pipeline status
  const pipelineStatusMatch = p.match(/^\/api\/v1\/cases\/([^/]+)\/pipeline\/status$/);
  if (pipelineStatusMatch && req.method === 'GET') {
    const c = getCase(pipelineStatusMatch[1], tenant);
    if (!c) return problem(res, 404, 'Case not found', pipelineStatusMatch[1], reqId);

    const pipeline = new AgentPipeline(tenant, c.case_id);
    await pipeline.initialize();

    return json(res, 200, pipeline.getPipelineStatus(), reqId);
  }

  // GET /api/v1/pipeline/stages - List all stages
  if (p === '/api/v1/pipeline/stages' && req.method === 'GET') {
    return json(res, 200, { stages: STAGE_DEFINITIONS }, reqId);
  }

  // GET /api/v1/pipeline/agents - List all agents
  if (p === '/api/v1/pipeline/agents' && req.method === 'GET') {
    return json(res, 200, { agents: AGENT_DEFINITIONS }, reqId);
  }

  if (p.startsWith('/api/v1/')) return problem(res, 404, 'Not found', p, reqId);
  return json(res, 200, { service: 'nexus-exit-api (scaffolding)' }, reqId);
});

// --- scheduler: env-gated background sync for API-key tenants (JWT-only tenants sync manually) ---
const SYNC_INTERVAL_MS = +(process.env.NEXUS_SYNC_INTERVAL_MS || 0);
function runScheduledSync(reason) {
  let total = 0;
  for (const t of Object.keys(KEYS))
    for (const c of CONNECTORS) {
      if (!isEnabled(c)) continue;
      const records = c.records();
      const { upserts } = mergeRecords(t, c, records, true);
      recordSync(
        t,
        c,
        { upserts, count: records.length, merged: true },
        { actor: 'scheduler', correlation_id: null }
      );
      total += upserts;
    }
  console.log(
    `[sync:${reason}] ${total} catalog upserts across ${Object.keys(KEYS).length} tenant(s)`
  );
}
if (SYNC_INTERVAL_MS > 0) {
  setInterval(() => runScheduledSync('interval'), SYNC_INTERVAL_MS).unref?.();
  if (process.env.NEXUS_SYNC_ON_START === 'true')
    setTimeout(() => runScheduledSync('startup'), 0).unref?.();
}

server.listen(PORT, () =>
  console.log(
    `nexus-exit-api on http://localhost:${PORT} (execution ${EXECUTION_ENABLED ? 'ENABLED' : 'disabled'}, jwt ${JWT_SECRET ? 'HS256 enabled' : 'disabled'}, connectors ${CONNECTORS.length}, sync ${SYNC_INTERVAL_MS ? `every ${SYNC_INTERVAL_MS}ms` : 'manual'}, freshness SLA ${FRESHNESS_SLA_MS}ms, store sqlite:${DB_FILE}, tenants: ${Object.keys(KEYS).join(', ')})`
  )
);
