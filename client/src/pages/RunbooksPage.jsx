import { CheckCircle, Edit, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { runbooksApi, servicesApi } from '../services/opsService';

export function RunbooksPage() {
  const [runbooks, setRunbooks] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    title: '',
    summary: '',
    content: '',
    status: 'draft',
    serviceIds: []
  });
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (q.trim()) params.q = q.trim();
      const [rbRes, svcRes] = await Promise.all([
        runbooksApi.list(params),
        servicesApi.list({ status: 'active' })
      ]);
      setRunbooks(rbRes.runbooks);
      setServices(svcRes.services);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load runbooks'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  function openCreate() {
    setEditingId(null);
    setForm({ title: '', summary: '', content: '', status: 'draft', serviceIds: [] });
    setShowModal(true);
  }

  function openEdit(rb) {
    setEditingId(rb.id);
    setForm({
      title: rb.title,
      summary: rb.summary,
      content: rb.content,
      status: rb.status,
      serviceIds: (rb.serviceIds || []).map((s) => s._id || s)
    });
    setShowModal(true);
  }

  function toggleService(svcId) {
    setForm((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(svcId)
        ? prev.serviceIds.filter((id) => id !== svcId)
        : [...prev.serviceIds, svcId]
    }));
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        content: form.content.trim(),
        status: form.status,
        serviceIds: form.serviceIds
      };
      if (editingId) {
        await runbooksApi.update(editingId, payload);
      } else {
        await runbooksApi.create(payload);
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save runbook'));
    } finally {
      setSaving(false);
    }
  }

  async function handleMarkVerified(id) {
    setError('');
    try {
      await runbooksApi.update(id, { status: 'verified' });
      loadData();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark runbook verified'));
    }
  }

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Operational Runbooks</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Create, link to services, and verify operational procedures after service changes.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} /> New Runbook
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="flex-row">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadData();
            }}
            className="flex-row"
            style={{ flex: 1 }}
          >
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="Search runbooks by title or summary..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit" className="btn btn-secondary">Search</button>
          </form>

          <select
            className="select"
            style={{ width: 170 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="needs-review">Needs Review</option>
            <option value="verified">Verified</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading runbooks..." />
      ) : runbooks.length === 0 ? (
        <EmptyState
          title="No runbooks found"
          description="Create your first runbook and link it to one or more services."
          action={
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              New Runbook
            </button>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {runbooks.map((rb) => (
            <div key={rb.id} className="card">
              <div className="card-header" style={{ marginBottom: 8 }}>
                <div>
                  <div className="flex-row">
                    <h3 style={{ margin: 0, fontSize: '1.08rem' }}>{rb.title}</h3>
                    <StatusBadge value={rb.status} />
                  </div>
                  <p className="muted" style={{ margin: '4px 0 0' }}>{rb.summary}</p>
                </div>
                <div className="flex-row">
                  {rb.status !== 'verified' && rb.status !== 'archived' && (
                    <button
                      type="button"
                      className="btn btn-sm btn-success"
                      onClick={() => handleMarkVerified(rb.id)}
                    >
                      <CheckCircle size={14} /> Mark Reviewed
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => openEdit(rb)}>
                    <Edit size={14} /> Edit
                  </button>
                </div>
              </div>

              {rb.status === 'needs-review' && rb.reviewReason && (
                <div className="alert alert-warning" style={{ marginBottom: 10 }}>
                  <strong>Review required:</strong> {rb.reviewReason}
                </div>
              )}

              <pre
                style={{
                  background: '#f8fafc',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                  padding: 12,
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'inherit',
                  fontSize: '0.86rem',
                  margin: '8px 0 12px'
                }}
              >
                {rb.content}
              </pre>

              <div className="flex-row" style={{ justifyContent: 'space-between' }}>
                <div className="flex-row">
                  <span className="muted">Linked Services:</span>
                  {(rb.serviceIds || []).length === 0 ? (
                    <span className="muted">None</span>
                  ) : (
                    rb.serviceIds.map((s) => (
                      <span key={s._id || s} className="badge badge-blue">
                        {s.name || s}
                      </span>
                    ))
                  )}
                </div>
                <span className="muted">
                  Last reviewed:{' '}
                  {rb.lastReviewedAt ? new Date(rb.lastReviewedAt).toLocaleDateString() : 'Never'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="card-header">
              <h2 className="card-title">{editingId ? 'Edit Runbook' : 'Create Runbook'}</h2>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowModal(false)}>
                Close
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Title *</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Summary *</label>
                <input
                  className="input"
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Steps / Operational Instructions *</label>
                <textarea
                  className="textarea"
                  rows={5}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select
                  className="select"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="draft">Draft</option>
                  <option value="verified">Verified</option>
                  <option value="needs-review">Needs Review</option>
                </select>
              </div>
              <div className="form-group">
                <label>Linked Services</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxHeight: 140, overflowY: 'auto' }}>
                  {services.map((s) => (
                    <label
                      key={s.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 10px',
                        border: '1px solid var(--border)',
                        borderRadius: 6,
                        fontSize: '0.82rem',
                        cursor: 'pointer'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={form.serviceIds.includes(s.id)}
                        onChange={() => toggleService(s.id)}
                      />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Runbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
