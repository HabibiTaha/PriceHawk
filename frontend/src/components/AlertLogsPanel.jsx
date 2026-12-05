import { Bell, Send } from 'lucide-react';

function getAlertBadge(status) {
  if (status === 'SENT') return 'badge badge-sent';
  if (status === 'DRY_RUN') return 'badge badge-dry';
  if (status === 'SKIPPED_COOLDOWN') return 'badge badge-cooldown';
  return 'badge badge-failed';
}

export function AlertLogsPanel({ alerts, selectedWatch, busy, onTestWebhook }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <Bell size={18} />
          Discord Alert Logs
        </h2>
        <button
          type="button"
          className="btn btn-sm btn-discord"
          disabled={busy || !selectedWatch}
          onClick={() => onTestWebhook(selectedWatch)}
        >
          <Send size={13} />
          Test Discord Webhook
        </button>
      </div>

      <div className="alert-list">
        {alerts.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            No alert activity yet. Trigger a test webhook or simulate a price drop!
          </p>
        ) : (
          alerts.map((alert) => (
            <div key={alert.id} className="alert-item">
              <div className="alert-item-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className={getAlertBadge(alert.status)}>{alert.status}</span>
                  <strong>{alert.watch?.productName || `Watch #${alert.watchId}`}</strong>
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                  {new Date(alert.sentAt).toLocaleTimeString()}
                </span>
              </div>
              <div style={{ color: '#cbd5e1' }}>{alert.message}</div>
              {alert.errorDetail && (
                <div style={{ color: '#fca5a5', fontSize: '0.76rem' }}>
                  Error: {alert.errorDetail}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
