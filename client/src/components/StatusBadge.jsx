const COLOR_MAP = {
  // Criticality
  critical: 'badge-red',
  high: 'badge-amber',
  medium: 'badge-blue',
  low: 'badge-gray',
  // Environment
  production: 'badge-purple',
  staging: 'badge-blue',
  development: 'badge-gray',
  // Service & Runbook status
  active: 'badge-green',
  verified: 'badge-green',
  'needs-review': 'badge-amber',
  draft: 'badge-gray',
  deprecated: 'badge-amber',
  archived: 'badge-gray',
  // Change & Dependency types
  deployment: 'badge-blue',
  config: 'badge-purple',
  schema: 'badge-red',
  infrastructure: 'badge-amber',
  rollback: 'badge-red',
  runtime: 'badge-blue',
  data: 'badge-purple',
  auth: 'badge-red',
  async: 'badge-green'
};

export function StatusBadge({ value }) {
  if (!value) return null;
  const cls = COLOR_MAP[value] || 'badge-gray';
  return <span className={`badge ${cls}`}>{value}</span>;
}
