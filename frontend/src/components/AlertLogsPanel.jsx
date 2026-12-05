import { Send } from 'lucide-react';

function getStatusPill(status) {
  if (status === 'SENT') return 'pill pill-green';
  if (status === 'DRY_RUN') return 'pill pill-discord';
  if (status === 'SKIPPED_COOLDOWN') return 'pill pill-amber';
  return 'pill pill-red';
}

export function AlertLogsPanel({ alerts, watches, busy, onTestWebhook }) {
  const defaultWatch = watches[0];

  return (
    <div className="card">
      <div className="inspector-header">
        <div>
          <h2 className="inspector-title">Discord Alert Audit Log</h2>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
            Records every webhook dispatch, cooldown suppression, and dry-run evaluation.
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-discord"
          disabled={busy || !defaultWatch}
          onClick={() => onTestWebhook(defaultWatch)}
        >
          <Send size={13} />
          Send Test Embed
        </button>
      </div>

      <div className="data-table-wrap">
        {alerts.length === 0 ? (
          <div style={{ padding: '28px 20px', color: 'var(--ink-muted)' }}>
            No alerts logged yet. Run a test webhook or trigger a price drop in Demo Lab.
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Product Watch</th>
                <th>Status</th>
                <th>Price</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((alert) => (
                <tr key={alert.id}>
                  <td className="mono" style={{ whiteSpace: 'nowrap', color: 'var(--ink-muted)' }}>
                    {new Date(alert.sentAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit'
                    })}
                  </td>
                  <td style={{ fontWeight: 500 }}>
                    {alert.watch?.productName || `Watch #${alert.watchId}`}
                  </td>
                  <td>
                    <span className={getStatusPill(alert.status)}>{alert.status}</span>
                  </td>
                  <td className="mono">
                    {alert.triggeredPrice != null ? `$${Number(alert.triggeredPrice).toFixed(2)}` : '—'}
                  </td>
                  <td style={{ color: 'var(--ink-secondary)' }}>
                    {alert.message}
                    {alert.errorDetail && (
                      <div style={{ color: 'var(--red)', fontSize: '0.75rem', marginTop: '2px' }}>
                        {alert.errorDetail}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
