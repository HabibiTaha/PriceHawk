import { RefreshCw } from 'lucide-react';

export function WorkerHealthView({ worker, busy, onRunCycle }) {
  const results = worker?.lastResults || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div className="inspector-header">
          <div>
            <h2 className="inspector-title">Background Scraper Worker Telemetry</h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Cron scheduler, per-domain rate-limiter counters, and latest evaluation trace.
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={onRunCycle}>
            <RefreshCw size={13} />
            {busy ? 'Running...' : 'Trigger Poll Cycle'}
          </button>
        </div>

        <div className="stat-strip">
          <div className="stat-cell">
            <div className="stat-label">Worker Status</div>
            <div className="stat-val" style={{ fontSize: '0.98rem', color: 'var(--green)' }}>
              {worker?.status || 'IDLE'}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Total Polled</div>
            <div className="stat-val">{worker?.totalPolled ?? 0}</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Retries / 429 Hits</div>
            <div className="stat-val">
              {worker?.totalRetries ?? 0} / {worker?.totalRateLimited ?? 0}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Last Cycle Duration</div>
            <div className="stat-val">{worker?.lastDurationMs ?? 0}ms</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="inspector-header" style={{ padding: '14px 18px' }}>
          <h3 className="section-title">Last Poll Cycle Trace</h3>
          <span className="section-sub mono">
            {worker?.lastRunAt ? new Date(worker.lastRunAt).toLocaleString() : 'Not run yet'}
          </span>
        </div>

        <div className="data-table-wrap">
          {results.length === 0 ? (
            <div style={{ padding: '24px 18px', color: 'var(--ink-muted)' }}>
              Trigger a poll cycle to inspect per-watch adapter and rule evaluation output.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Adapter</th>
                  <th>Price</th>
                  <th>Rule Evaluation</th>
                  <th>Alert</th>
                </tr>
              </thead>
              <tbody>
                {results.map((item) => (
                  <tr key={item.watchId}>
                    <td style={{ fontWeight: 500 }}>{item.productName}</td>
                    <td className="mono">{item.adapter || '—'}</td>
                    <td className="mono">
                      {item.snapshot ? `$${Number(item.snapshot.price).toFixed(2)}` : '—'}
                    </td>
                    <td style={{ color: item.error ? 'var(--red)' : 'var(--ink-secondary)' }}>
                      {item.error || item.evaluation?.summary || '—'}
                    </td>
                    <td>
                      {item.alertLog ? (
                        <span className="pill pill-neutral">{item.alertLog.status}</span>
                      ) : (
                        <span style={{ color: 'var(--ink-muted)' }}>None</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
