import { Send } from 'lucide-react';

function formatStatus(status) {
  if (status === 'SENT') return { label: 'Sent', cls: 'badge badge-sent' };
  if (status === 'DRY_RUN') return { label: 'Preview', cls: 'badge badge-preview' };
  if (status === 'SKIPPED_COOLDOWN') return { label: 'Cooldown', cls: 'badge badge-cooldown' };
  return { label: 'Failed', cls: 'badge badge-failed' };
}

export function AlertLogsPanel({ alerts, watches, busy, onTestWebhook }) {
  const defaultWatch = watches[0];

  return (
    <div className="card">
      <div className="inspector-head">
        <div>
          <h2 className="inspector-title">Discord Alert History</h2>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
            Every dispatched notification and suppressed duplicate alert.
          </div>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-discord"
          disabled={busy || !defaultWatch}
          onClick={() => onTestWebhook(defaultWatch)}
        >
          <Send size={13} />
          Send Test Alert
        </button>
      </div>

      <div className="table-wrap">
        {alerts.length === 0 ? (
          <div style={{ padding: '32px 20px', color: 'var(--ink-muted)' }}>
            No alerts have been triggered yet.
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Product</th>
                <th>Status</th>
                <th>Price</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((alert) => {
                const badge = formatStatus(alert.status);
                return (
                  <tr key={alert.id}>
                    <td className="nums" style={{ whiteSpace: 'nowrap', color: 'var(--ink-muted)' }}>
                      {new Date(alert.sentAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {alert.watch?.productName || `Watch #${alert.watchId}`}
                    </td>
                    <td>
                      <span className={badge.cls}>{badge.label}</span>
                    </td>
                    <td className="nums">
                      {alert.triggeredPrice != null ? `$${Number(alert.triggeredPrice).toFixed(2)}` : '—'}
                    </td>
                    <td style={{ color: 'var(--ink-secondary)' }}>
                      {alert.message}
                      {alert.errorDetail && (
                        <div style={{ color: 'var(--red)', fontSize: '0.78rem', marginTop: '2px' }}>
                          {alert.errorDetail}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
