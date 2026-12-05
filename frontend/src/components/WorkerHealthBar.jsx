import { Activity, Plus, RefreshCw } from 'lucide-react';

export function WorkerHealthBar({ worker, watches, alerts, busy, onRunCycle, onAddWatch }) {
  const activeCount = watches.filter((w) => w.status === 'ACTIVE').length;
  const sentCount = alerts.filter((a) => a.status === 'SENT' || a.status === 'DRY_RUN').length;
  const cooldownCount = alerts.filter((a) => a.status === 'SKIPPED_COOLDOWN').length;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Activity size={20} />
          </div>
          <div>
            <h1>PriceHawk</h1>
            <p>Automated Multi-Source Price &amp; Inventory Monitoring System</p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="status-pill">
            <span className="status-dot" />
            Worker: {worker?.status || 'IDLE'} ({worker?.cronSchedule || '*/1 * * * *'})
          </span>
          <button type="button" className="btn" onClick={onRunCycle} disabled={busy}>
            <RefreshCw size={15} />
            Check All Now
          </button>
          <button type="button" className="btn btn-primary" onClick={onAddWatch}>
            <Plus size={15} />
            Add Watch
          </button>
        </div>
      </header>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Active Watches</div>
          <div className="kpi-value">
            {activeCount} / {watches.length}
          </div>
          <div className="kpi-sub">Total polled: {worker?.totalPolled ?? 0}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Discord Alerts</div>
          <div className="kpi-value" style={{ color: '#38bdf8' }}>
            {sentCount}
          </div>
          <div className="kpi-sub">Sent &amp; dry-run embeds</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Cooldown Suppressed</div>
          <div className="kpi-value" style={{ color: '#fbbf24' }}>
            {cooldownCount}
          </div>
          <div className="kpi-sub">Duplicate alerts prevented</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Resilience &amp; Retries</div>
          <div className="kpi-value" style={{ color: '#34d399' }}>
            {worker?.totalRetries ?? 0} retries
          </div>
          <div className="kpi-sub">
            429 hits: {worker?.totalRateLimited ?? 0} • Errors: {worker?.totalErrors ?? 0}
          </div>
        </div>
      </section>
    </>
  );
}
