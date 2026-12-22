import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorAlert, LoadingState } from '../components/StateBlocks';
import { StatusBadge } from '../components/StatusBadge';
import { extractErrorMessage } from '../services/api';
import { dashboardApi } from '../services/opsService';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.getSummary();
      setData(res);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load dashboard summary'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState message="Loading operational overview..." />;

  return (
    <div>
      <div className="card-header" style={{ marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem' }}>Operations Overview</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Service inventory, readiness score, flagged runbooks, and recent change events.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadDashboard}>
          Refresh
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {data && (
        <>
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="card">
              <div className="kpi-label">Active Services</div>
              <div className="kpi-value">{data.counts.activeServices}</div>
              <div className="muted">{data.counts.criticalServices} critical</div>
            </div>
            <div className="card">
              <div className="kpi-label">Dependency Links</div>
              <div className="kpi-value">{data.counts.totalDependencies}</div>
              <div className="muted">Directed edges</div>
            </div>
            <div className="card">
              <div className="kpi-label">Runbooks Needing Review</div>
              <div className="kpi-value" style={{ color: data.counts.needsReviewCount > 0 ? '#d97706' : '#059669' }}>
                {data.counts.needsReviewCount}
              </div>
              <div className="muted">of {data.counts.totalRunbooks} active runbooks</div>
            </div>
            <div className="card">
              <div className="kpi-label">Operational Readiness</div>
              <div className="kpi-value">{data.readiness.overallScore}%</div>
              <StatusBadge
                value={
                  data.readiness.grade === 'Healthy'
                    ? 'verified'
                    : data.readiness.grade === 'Needs Attention'
                    ? 'needs-review'
                    : 'critical'
                }
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 20 }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Readiness Score Breakdown</h2>
                <span className="muted">Rule-based (100 pts)</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {data.readiness.components.map((comp) => (
                  <div key={comp.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', marginBottom: 4 }}>
                      <strong>{comp.label}</strong>
                      <span>
                        {comp.score} / {comp.maxScore}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.round((comp.score / comp.maxScore) * 100)}%` }}
                      />
                    </div>
                    <div className="muted" style={{ marginTop: 3 }}>{comp.detail}</div>
                  </div>
                ))}
              </div>

              {data.readiness.missingItems.length > 0 && (
                <div style={{ marginTop: 18 }}>
                  <strong style={{ fontSize: '0.85rem' }}>Actionable Gaps</strong>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: '0.84rem', color: '#475569' }}>
                    {data.readiness.missingItems.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: 4 }}>{item.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Runbooks Needing Review</h2>
                <Link to="/runbooks" className="btn btn-sm btn-secondary">
                  View all
                </Link>
              </div>
              {data.needsReviewRunbooks.length === 0 ? (
                <p className="muted">All active runbooks are up to date.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {data.needsReviewRunbooks.map((rb) => (
                    <div
                      key={rb.id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        background: '#fffbeb',
                        border: '1px solid #fde68a'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>{rb.title}</strong>
                        <StatusBadge value={rb.status} />
                      </div>
                      {rb.reviewReason && (
                        <div style={{ fontSize: '0.82rem', color: '#92400e', marginTop: 4 }}>
                          {rb.reviewReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Change Events</h2>
                <Link to="/changes" className="btn btn-sm btn-secondary">
                  Record change
                </Link>
              </div>
              {data.recentChanges.length === 0 ? (
                <p className="muted">No change events recorded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Change</th>
                        <th>Service</th>
                        <th>Type</th>
                        <th>Impact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentChanges.map((ch) => (
                        <tr key={ch.id}>
                          <td>{ch.title}</td>
                          <td>{ch.serviceId?.name || 'Unknown'}</td>
                          <td><StatusBadge value={ch.changeType} /></td>
                          <td>
                            <Link to={`/changes/${ch.id}/impact`} className="btn btn-sm btn-secondary">
                              Report
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Activity Log</h2>
              </div>
              {data.recentActivity.length === 0 ? (
                <p className="muted">No activity recorded yet.</p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.85rem' }}>
                  {data.recentActivity.map((act) => (
                    <li key={act.id} style={{ marginBottom: 8 }}>
                      <strong>{act.actorId?.name || 'System'}</strong> &mdash;{' '}
                      <code>{act.action}</code>{' '}
                      {act.metadata?.name || act.metadata?.title || act.metadata?.serviceName || ''}{' '}
                      <span className="muted">
                        ({new Date(act.createdAt).toLocaleString()})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
