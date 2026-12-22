export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
      <p className="muted" style={{ margin: 0 }}>{message}</p>
    </div>
  );
}

export function ErrorAlert({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span>{message}</span>
      {onDismiss && (
        <button type="button" className="btn btn-sm btn-secondary" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '36px 20px' }}>
      <h3 style={{ margin: '0 0 6px', fontSize: '1rem' }}>{title}</h3>
      <p className="muted" style={{ margin: '0 0 16px' }}>{description}</p>
      {action}
    </div>
  );
}
