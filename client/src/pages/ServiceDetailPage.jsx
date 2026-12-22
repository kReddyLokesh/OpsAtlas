import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { changesApi, dependenciesApi, servicesApi } from '../services/opsService';

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [allServices, setAllServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  // Add dependency state
  const [targetId, setTargetId] = useState('');
  const [relType, setRelType] = useState('runtime');
  const [depDesc, setDepDesc] = useState('');
  const [addingDep, setAddingDep] = useState(false);

  // Record change modal
  const [showChange, setShowChange] = useState(false);
  const [changeForm, setChangeForm] = useState({ title: '', description: '', changeType: 'deployment' });
  const [savingChange, setSavingChange] = useState(false);

  async function loadDetail() {
    setLoading(true);
    setError('');
    try {
      const [detailRes, listRes] = await Promise.all([
        servicesApi.get(id),
        servicesApi.list({ status: 'active' })
      ]);
      setDetail(detailRes);
      setAllServices(listRes.services.filter((s) => s.id !== id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load service details'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
  }, [id]);

  async function handleAddDependency(e) {
    e.preventDefault();
    if (!targetId) return;
    setAddingDep(true);
    setError('');
    setWarning('');
    try {
      const res = await servicesApi.addDependency(id, {
        targetServiceId: targetId,
        relationshipType: relType,
        description: depDesc.trim()
      });
      if (res.warning) setWarning(res.warning);
      setTargetId('');
      setDepDesc('');
      loadDetail();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add dependency'));
    } finally {
      setAddingDep(false);
    }
  }

  async function handleRemoveDep(depId) {
    setError('');
    try {
      await dependenciesApi.remove(depId);
      loadDetail();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to remove dependency'));
    }
  }

  async function handleArchive() {
    if (!window.confirm(`Archive service "${detail.service.name}"?`)) return;
    try {
      await servicesApi.archive(id);
      navigate('/services');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to archive service'));
    }
  }

  async function handleRecordChange(e) {
    e.preventDefault();
    setSavingChange(true);
    setError('');
    try {
      const res = await changesApi.create({
        serviceId: id,
        title: changeForm.title.trim(),
        description: changeForm.description.trim(),
        changeType: changeForm.changeType
      });
      setShowChange(false);
      navigate(`/changes/${res.change.id}/impact`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record change'));
    } finally {
      setSavingChange(false);
    }
  }

  if (loading) return <LoadingState message="Loading service details..." />;
  if (!detail) return <ErrorAlert message={error || 'Service not found'} />;

  const { service, dependencies, runbooks, changes } = detail;

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link to="/services" className="btn btn-sm btn-secondary">
          <ArrowLeft size={14} /> Back to Services
        </Link>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {warning && <div className="alert alert-warning">{warning}</div>}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h1 style={{ margin: '0 0 6px', fontSize: '1.5rem' }}>{service.name}</h1>
            <div className="flex-row">
              <StatusBadge value={service.environment} />
              <StatusBadge value={service.criticality} />
              <StatusBadge value={service.status} />
              <span className="muted">Owner: {service.ownerId?.name || 'Unassigned'}</span>
            </div>
          </div>
          <div className="flex-row">
            <button type="button" className="btn btn-primary" onClick={() => setShowChange(true)}>
              Record Change
            </button>
            {service.status !== 'archived' && (
              <button type="button" className="btn btn-danger" onClick={handleArchive}>
                Archive
              </button>
            )}
          </div>
        </div>
        <p style={{ margin: 0 }}>{service.description || 'No description provided.'}</p>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Upstream Dependencies (This service depends on)</h2>
          </div>
          {dependencies.upstream.length === 0 ? (
            <p className="muted">No upstream dependencies documented.</p>
          ) : (
            <ul style={{ margin: '0 0 16px', paddingLeft: 18 }}>
              {dependencies.upstream.map((dep) => (
                <li key={dep.id} style={{ marginBottom: 8 }}>
                  <div className="flex-row" style={{ justifyContent: 'space-between' }}>
                    <span>
                      <Link to={`/services/${dep.targetServiceId?._id}`}>
                        <strong>{dep.targetServiceId?.name}</strong>
                      </Link>{' '}
                      <StatusBadge value={dep.relationshipType} />
                      {dep.description && <span className="muted"> &mdash; {dep.description}</span>}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleRemoveDep(dep.id)}
                      title="Remove dependency"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddDependency} style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <strong style={{ fontSize: '0.85rem', display: 'block', marginBottom: 8 }}>
              Add Upstream Dependency ({service.name} depends on...)
            </strong>
            <div className="flex-row">
              <select
                className="select"
                style={{ flex: 1, minWidth: 160 }}
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                required
              >
                <option value="">Select target service...</option>
                {allServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.environment})
                  </option>
                ))}
              </select>
              <select
                className="select"
                style={{ width: 135 }}
                value={relType}
                onChange={(e) => setRelType(e.target.value)}
              >
                <option value="runtime">runtime</option>
                <option value="data">data</option>
                <option value="auth">auth</option>
                <option value="async">async</option>
                <option value="infrastructure">infrastructure</option>
              </select>
            </div>
            <div className="flex-row" style={{ marginTop: 8 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Reason / protocol (optional)"
                value={depDesc}
                onChange={(e) => setDepDesc(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={addingDep}>
                <Plus size={14} /> Add
              </button>
            </div>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Downstream Dependents (Affected if this changes)</h2>
          </div>
          {dependencies.downstream.length === 0 ? (
            <p className="muted">No other services directly depend on {service.name}.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {dependencies.downstream.map((dep) => (
                <li key={dep.id} style={{ marginBottom: 8 }}>
                  <Link to={`/services/${dep.sourceServiceId?._id}`}>
                    <strong>{dep.sourceServiceId?.name}</strong>
                  </Link>{' '}
                  <StatusBadge value={dep.relationshipType} />
                  {dep.description && <span className="muted"> &mdash; {dep.description}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Linked Runbooks</h2>
            <Link to="/runbooks" className="btn btn-sm btn-secondary">
              Manage Runbooks
            </Link>
          </div>
          {runbooks.length === 0 ? (
            <p className="muted">No runbooks linked to this service yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {runbooks.map((rb) => (
                <div key={rb.id} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 8 }}>
                  <div className="flex-row" style={{ justifyContent: 'space-between' }}>
                    <strong>{rb.title}</strong>
                    <StatusBadge value={rb.status} />
                  </div>
                  <div className="muted" style={{ marginTop: 4 }}>{rb.summary}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Change History</h2>
          </div>
          {changes.length === 0 ? (
            <p className="muted">No changes recorded for this service yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Impact</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((ch) => (
                    <tr key={ch.id}>
                      <td>{ch.title}</td>
                      <td><StatusBadge value={ch.changeType} /></td>
                      <td>
                        <Link to={`/changes/${ch.id}/impact`} className="btn btn-sm btn-secondary">
                          View Impact
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showChange && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="card-header">
              <h2 className="card-title">Record Change for {service.name}</h2>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowChange(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleRecordChange}>
              <div className="form-group">
                <label>Change Title *</label>
                <input
                  className="input"
                  value={changeForm.title}
                  onChange={(e) => setChangeForm({ ...changeForm, title: e.target.value })}
                  placeholder="e.g. Upgrade JWT signing algorithm to RS256"
                  required
                />
              </div>
              <div className="form-group">
                <label>Change Type</label>
                <select
                  className="select"
                  value={changeForm.changeType}
                  onChange={(e) => setChangeForm({ ...changeForm, changeType: e.target.value })}
                >
                  <option value="deployment">Deployment</option>
                  <option value="config">Configuration</option>
                  <option value="schema">Schema</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="rollback">Rollback</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={changeForm.description}
                  onChange={(e) => setChangeForm({ ...changeForm, description: e.target.value })}
                  placeholder="Details, rollout window, or breaking changes..."
                />
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowChange(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingChange}>
                  {savingChange ? 'Analyzing Impact...' : 'Record & Analyze Impact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
