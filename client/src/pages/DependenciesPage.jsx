import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { dependenciesApi, servicesApi } from '../services/opsService';

export function DependenciesPage() {
  const [dependencies, setDependencies] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  const [sourceId, setSourceId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [relType, setRelType] = useState('runtime');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [depRes, svcRes] = await Promise.all([
        dependenciesApi.listAll(),
        servicesApi.list({ status: 'active' })
      ]);
      setDependencies(depRes.dependencies);
      setServices(svcRes.services);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dependencies'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!sourceId || !targetId) return;
    setSaving(true);
    setError('');
    setWarning('');
    try {
      const res = await servicesApi.addDependency(sourceId, {
        targetServiceId: targetId,
        relationshipType: relType,
        description: description.trim()
      });
      if (res.warning) setWarning(res.warning);
      setSourceId('');
      setTargetId('');
      setDescription('');
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create dependency'));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await dependenciesApi.remove(id);
      loadAll();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to remove dependency'));
    }
  }

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Service Dependencies</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Directed edge semantics: <strong>Source Service depends on Target Service</strong>. Changes to Target propagate to Source.
          </p>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {warning && <div className="alert alert-warning">{warning}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 className="card-title" style={{ marginBottom: 12 }}>Create Dependency Link</h2>
        <form onSubmit={handleCreate} className="flex-row">
          <select
            className="select"
            style={{ flex: 1, minWidth: 170 }}
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            required
          >
            <option value="">Source (Consumer)...</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.environment})
              </option>
            ))}
          </select>

          <span className="muted" style={{ fontWeight: 600 }}>depends on</span>

          <select
            className="select"
            style={{ flex: 1, minWidth: 170 }}
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            required
          >
            <option value="">Target (Provider)...</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.environment})
              </option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 140 }}
            value={relType}
            onChange={(e) => setRelType(e.target.value)}
          >
            <option value="runtime">runtime</option>
            <option value="data">data</option>
            <option value="auth">auth</option>
            <option value="async">async</option>
            <option value="infrastructure">infrastructure</option>
          </select>

          <input
            className="input"
            style={{ flex: 1, minWidth: 180 }}
            placeholder="Notes (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={15} /> {saving ? 'Linking...' : 'Add Link'}
          </button>
        </form>
      </div>

      {loading ? (
        <LoadingState message="Loading dependency graph..." />
      ) : dependencies.length === 0 ? (
        <EmptyState
          title="No dependencies documented yet"
          description="Use the form above to connect services and enable downstream impact analysis."
        />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Consumer (Source)</th>
                <th></th>
                <th>Provider (Target)</th>
                <th>Type</th>
                <th>Description</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {dependencies.map((dep) => (
                <tr key={dep.id}>
                  <td>
                    <Link to={`/services/${dep.sourceServiceId?._id}`} style={{ fontWeight: 600 }}>
                      {dep.sourceServiceId?.name || 'Unknown'}
                    </Link>
                  </td>
                  <td>
                    <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      depends on <ArrowRight size={14} />
                    </span>
                  </td>
                  <td>
                    <Link to={`/services/${dep.targetServiceId?._id}`} style={{ fontWeight: 600 }}>
                      {dep.targetServiceId?.name || 'Unknown'}
                    </Link>
                  </td>
                  <td><StatusBadge value={dep.relationshipType} /></td>
                  <td className="muted">{dep.description || '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleDelete(dep.id)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
