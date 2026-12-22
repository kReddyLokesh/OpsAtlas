import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { authApi, servicesApi } from '../services/opsService';

export function ServicesPage() {
  const [services, setServices] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [q, setQ] = useState('');
  const [environment, setEnvironment] = useState('');
  const [criticality, setCriticality] = useState('');
  const [status, setStatus] = useState('active');
  const [runbookStatus, setRunbookStatus] = useState('');

  // Modal
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    description: '',
    ownerId: '',
    environment: 'production',
    criticality: 'medium',
    tags: ''
  });
  const [saving, setSaving] = useState(false);

  async function fetchServices() {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (q.trim()) params.q = q.trim();
      if (environment) params.environment = environment;
      if (criticality) params.criticality = criticality;
      if (status) params.status = status;
      if (runbookStatus) params.runbookStatus = runbookStatus;

      const res = await servicesApi.list(params);
      setServices(res.services);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load services'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    authApi
      .listUsers()
      .then((res) => setUsers(res.users))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchServices();
  }, [environment, criticality, status, runbookStatus]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        environment: form.environment,
        criticality: form.criticality,
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      };
      if (form.ownerId) payload.ownerId = form.ownerId;

      await servicesApi.create(payload);
      setShowCreate(false);
      setForm({
        name: '',
        description: '',
        ownerId: '',
        environment: 'production',
        criticality: 'medium',
        tags: ''
      });
      fetchServices();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create service'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Service Registry</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Register and filter services by environment, criticality, status, or runbook state.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Register Service
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="flex-row">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchServices();
            }}
            className="flex-row"
            style={{ flex: 1, minWidth: 220 }}
          >
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="Search services by name, description, or tag..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">
              <Search size={15} /> Search
            </button>
          </form>

          <select
            className="select"
            style={{ width: 150 }}
            value={environment}
            onChange={(e) => setEnvironment(e.target.value)}
          >
            <option value="">All Envs</option>
            <option value="production">Production</option>
            <option value="staging">Staging</option>
            <option value="development">Development</option>
          </select>

          <select
            className="select"
            style={{ width: 150 }}
            value={criticality}
            onChange={(e) => setCriticality(e.target.value)}
          >
            <option value="">All Criticality</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            className="select"
            style={{ width: 140 }}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="deprecated">Deprecated</option>
            <option value="archived">Archived</option>
          </select>

          <select
            className="select"
            style={{ width: 170 }}
            value={runbookStatus}
            onChange={(e) => setRunbookStatus(e.target.value)}
          >
            <option value="">Any Runbook Status</option>
            <option value="verified">Has Verified Runbook</option>
            <option value="needs-review">Has Needs-Review</option>
            <option value="draft">Has Draft Runbook</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading services..." />
      ) : services.length === 0 ? (
        <EmptyState
          title="No services match your filters"
          description="Try clearing filters or register a new service."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Register Service
            </button>
          }
        />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Service</th>
                <th>Environment</th>
                <th>Criticality</th>
                <th>Status</th>
                <th>Owner</th>
                <th>Tags</th>
              </tr>
            </thead>
            <tbody>
              {services.map((svc) => (
                <tr key={svc.id}>
                  <td>
                    <Link to={`/services/${svc.id}`} style={{ fontWeight: 600 }}>
                      {svc.name}
                    </Link>
                    {svc.description && (
                      <div className="muted" style={{ maxWidth: 320 }}>
                        {svc.description}
                      </div>
                    )}
                  </td>
                  <td><StatusBadge value={svc.environment} /></td>
                  <td><StatusBadge value={svc.criticality} /></td>
                  <td><StatusBadge value={svc.status} /></td>
                  <td>{svc.ownerId?.name || 'Unassigned'}</td>
                  <td>
                    <div className="flex-row" style={{ gap: 4 }}>
                      {(svc.tags || []).map((tag) => (
                        <span key={tag} className="badge badge-gray">{tag}</span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="card-header">
              <h2 className="card-title">Register New Service</h2>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowCreate(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>Service Name *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. payment-gateway"
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What does this service do?"
                />
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                <div className="form-group">
                  <label>Environment</label>
                  <select
                    className="select"
                    value={form.environment}
                    onChange={(e) => setForm({ ...form, environment: e.target.value })}
                  >
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                    <option value="development">Development</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Criticality</label>
                  <select
                    className="select"
                    value={form.criticality}
                    onChange={(e) => setForm({ ...form, criticality: e.target.value })}
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Owner</label>
                <select
                  className="select"
                  value={form.ownerId}
                  onChange={(e) => setForm({ ...form, ownerId: e.target.value })}
                >
                  <option value="">Current User (Default)</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Tags (comma-separated)</label>
                <input
                  className="input"
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="core, payments, standalone"
                />
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Create Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
