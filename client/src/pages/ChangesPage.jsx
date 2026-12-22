import { AlertTriangle, ArrowLeft, CheckCircle, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { changesApi, runbooksApi, servicesApi } from '../services/opsService';

export function ChangesPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [changes, setChanges] = useState([]);
  const [services, setServices] = useState([]);
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    serviceId: '',
    title: '',
    description: '',
    changeType: 'deployment'
  });
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      if (id) {
        const res = await changesApi.getImpact(id);
        setImpact(res.impact);
      } else {
        const [chRes, svcRes] = await Promise.all([
          changesApi.list(),
          servicesApi.list({ status: 'active' })
        ]);
        setChanges(chRes.changes);
        setServices(svcRes.services);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load change data'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [id]);

  async function handleCreateChange(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await changesApi.create({
        serviceId: form.serviceId,
        title: form.title.trim(),
        description: form.description.trim(),
        changeType: form.changeType
      });
      setShowCreate(false);
      setForm({ serviceId: '', title: '', description: '', changeType: 'deployment' });
      navigate(`/changes/${res.change.id}/impact`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to record change event'));
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkRunbookReviewed(runbookId) {
    setError('');
    try {
      await runbooksApi.update(runbookId, { status: 'verified' });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark runbook verified'));
    }
  }

  if (id) {
    if (loading) return <LoadingState message="Calculating dependency impact..." />;
    if (!impact) return <ErrorAlert message={error || 'Impact report not found'} />;

    return (
      <div>
        <div style={{ marginBottom: 14 }}>
          <Link to="/changes" className="btn btn-sm btn-secondary">
            <ArrowLeft size={14} /> All Changes
          </Link>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <div>
              <h1 style={{ margin: '0 0 6px', fontSize: '1.45rem' }}>
                Change Impact Report: {impact.change.title}
              </h1>
              <div className="flex-row">
                <span>Changed service:</span>
                <Link to={`/services/${impact.changedService.id}`} style={{ fontWeight: 700 }}>
                  {impact.changedService.name}
                </Link>
                <StatusBadge value={impact.change.changeType} />
                <StatusBadge value={impact.changedService.criticality} />
              </div>
            </div>
            <span className="muted">
              {new Date(impact.change.occurredAt).toLocaleString()}
            </span>
          </div>
          {impact.change.description && <p style={{ margin: '0 0 12px' }}>{impact.change.description}</p>}
          <div className="alert alert-warning" style={{ margin: 0 }}>
            <strong>Summary:</strong> {impact.explanation}
            {impact.cycleDetected && ' (Note: cyclic dependency edges were safely handled via visited-set BFS.)'}
          </div>
        </div>

        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                Affected Downstream Services ({impact.affectedServices.length})
              </h2>
            </div>
            {impact.affectedServices.length === 0 ? (
              <p className="muted">No downstream services depend on {impact.changedService.name}.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Hop Depth</th>
                      <th>Edge Type</th>
                      <th>Criticality</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.affectedServices.map((svc) => (
                      <tr key={svc.id}>
                        <td>
                          <Link to={`/services/${svc.id}`} style={{ fontWeight: 600 }}>
                            {svc.name}
                          </Link>
                        </td>
                        <td>{svc.depth} hop{svc.depth > 1 ? 's' : ''}</td>
                        <td><StatusBadge value={svc.relationshipType} /></td>
                        <td><StatusBadge value={svc.criticality} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                Impacted Runbooks ({impact.impactedRunbooks.length})
              </h2>
            </div>
            {impact.impactedRunbooks.length === 0 ? (
              <p className="muted">No runbooks are linked to the changed or affected services.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {impact.impactedRunbooks.map((rb) => (
                  <div
                    key={rb.id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      border: '1px solid var(--border)',
                      background: rb.status === 'needs-review' ? '#fffbeb' : '#f8fafc'
                    }}
                  >
                    <div className="flex-row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                      <strong>{rb.title}</strong>
                      <StatusBadge value={rb.status} />
                    </div>
                    <div className="muted" style={{ marginBottom: 8 }}>
                      <AlertTriangle size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {rb.reviewReason}
                    </div>
                    {rb.status !== 'verified' && (
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        onClick={() => handleMarkRunbookReviewed(rb.id)}
                      >
                        <CheckCircle size={14} /> Mark Review Complete
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Change Events &amp; Impact Analysis</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Record a service change to traverse downstream dependencies and flag affected runbooks.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Record Change
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingState message="Loading change events..." />
      ) : changes.length === 0 ? (
        <EmptyState
          title="No change events recorded yet"
          description="Record a deployment, config, or schema change to generate an impact report."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Record Change
            </button>
          }
        />
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Service</th>
                <th>Type</th>
                <th>Recorded By</th>
                <th>Occurred</th>
                <th>Impact</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((ch) => (
                <tr key={ch.id}>
                  <td><strong>{ch.title}</strong></td>
                  <td>{ch.serviceId?.name || 'Unknown'}</td>
                  <td><StatusBadge value={ch.changeType} /></td>
                  <td>{ch.createdBy?.name || 'Unknown'}</td>
                  <td className="muted">{new Date(ch.occurredAt).toLocaleString()}</td>
                  <td>
                    <Link to={`/changes/${ch.id}/impact`} className="btn btn-sm btn-primary">
                      View Impact Report
                    </Link>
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
              <h2 className="card-title">Record Service Change</h2>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowCreate(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleCreateChange}>
              <div className="form-group">
                <label>Service *</label>
                <select
                  className="select"
                  value={form.serviceId}
                  onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
                  required
                >
                  <option value="">Select service...</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.environment})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Change Title *</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Migrate session store to Redis cluster"
                  required
                />
              </div>
              <div className="form-group">
                <label>Change Type</label>
                <select
                  className="select"
                  value={form.changeType}
                  onChange={(e) => setForm({ ...form, changeType: e.target.value })}
                >
                  <option value="deployment">Deployment</option>
                  <option value="config">Config</option>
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
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Analyzing...' : 'Record & View Impact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
