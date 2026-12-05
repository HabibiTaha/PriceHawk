import { Activity, Bell, FlaskConical, Radar, RefreshCw } from 'lucide-react';

export function Sidebar({
  activeTab,
  onTabChange,
  watchCount,
  alertCount,
  worker,
  busy,
  onRunCycle
}) {
  const navItems = [
    { id: 'monitors', label: 'Monitors', icon: Radar, count: watchCount },
    { id: 'alerts', label: 'Alert Activity', icon: Bell, count: alertCount },
    { id: 'simulator', label: 'Demo Lab', icon: FlaskConical },
    { id: 'worker', label: 'Worker Health', icon: Activity }
  ];

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M12 3v3m0 12v3M3 12h3m12 0h3" />
              <circle cx="12" cy="12" r="5" />
            </svg>
          </div>
          <div>
            <div className="brand-title">PriceHawk</div>
            <div className="brand-sub">Price &amp; Stock Monitor</div>
          </div>
        </div>

        <div className="nav-section-label">Workspace</div>
        <nav className="nav-list" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onTabChange(item.id)}
              >
                <span className="nav-item-left">
                  <Icon size={16} />
                  {item.label}
                </span>
                {item.count !== undefined && <span className="nav-count">{item.count}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="worker-mini">
          <span>
            <span className="dot-live" />
            {worker?.status || 'IDLE'}
          </span>
          <span className="mono">{worker?.cronSchedule || '*/1 * * * *'}</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={onRunCycle} disabled={busy}>
          <RefreshCw size={13} />
          {busy ? 'Polling...' : 'Run Poll Cycle'}
        </button>
      </div>
    </aside>
  );
}
