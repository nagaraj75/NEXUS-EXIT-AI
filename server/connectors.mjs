// Connector framework (scaffolding): read-only mock adapters demonstrating the
// normalized-record contract future CMDB/cloud/ITSM/APM connectors must emit.
// No real systems are contacted; sync performs zero writes outside this response.
const DISABLED = new Set(
  (process.env.NEXUS_DISABLE_CONNECTORS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const mock = (source, rows) =>
  rows.map(([sourceId, asset]) => ({
    source,
    source_id: sourceId,
    observed_at: new Date().toISOString(),
    freshness_seconds: 7200,
    asset: {
      canonical_name: asset[0],
      type: asset[1],
      owner: asset[2],
      environment: asset[3],
      lifecycle: asset[4],
    },
  }));

export const CONNECTORS = [
  {
    id: 'cmdb-mock',
    name: 'CMDB (mock)',
    type: 'CMDB',
    mode: 'mock-readonly',
    records: () =>
      mock('cmdb-mock', [
        [
          'EX001',
          ['Legacy Order Status API', 'Application', 'Order Platform', 'Production', 'Candidate'],
        ],
        [
          'EX002',
          ['Customer Portal v1', 'Application', 'Digital Experience', 'Production', 'Assessed'],
        ],
      ]),
  },
  {
    id: 'cloud-mock',
    name: 'Cloud inventory (mock)',
    type: 'Cloud',
    mode: 'mock-readonly',
    records: () =>
      mock('cloud-mock', [
        [
          'i-0abc123',
          [
            'Legacy Reporting Batch host',
            'Infrastructure',
            'Finance Systems',
            'Production',
            'Candidate',
          ],
        ],
      ]),
  },
  {
    id: 'itsm-mock',
    name: 'ITSM (mock)',
    type: 'ITSM',
    mode: 'mock-readonly',
    records: () =>
      mock('itsm-mock', [
        ['INC-8812', ['Duplicate CRM Sync', 'Integration', 'CRM Team', 'Non-prod', 'Deferred']],
      ]),
  },
  {
    id: 'apm-mock',
    name: 'APM telemetry (mock)',
    type: 'APM',
    mode: 'mock-readonly',
    records: () =>
      mock('apm-mock', [
        [
          'svc-order-status',
          ['Legacy Order Status API', 'Application', 'Order Platform', 'Production', 'Candidate'],
        ],
      ]),
  },
];

export const isEnabled = (c) => !DISABLED.has(c.id);
export const getConnector = (id) => CONNECTORS.find((c) => c.id === id);
export const connectorView = (c) => ({
  id: c.id,
  name: c.name,
  type: c.type,
  mode: c.mode,
  readonly: true,
  enabled: isEnabled(c),
  health: isEnabled(c) ? 'ok' : 'disabled',
});
