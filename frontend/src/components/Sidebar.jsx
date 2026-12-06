import { Bell, Eye, Sliders } from 'lucide-react';

export function Sidebar({
  activeTab,
  onTabChange,
  watchCount,
  alertCount,
  lastUpdatedText
}) {
  const navItems = [
    { id: 'monitors', label: 'Tracked Products', icon: Eye, count: watchCount },
    { id: 'alerts', label: 'Alert History', icon: Bell, count: alertCount },
    { id: 'simulator', label: 'Test Storefront', icon: Sliders }
  ];

  return (
    <aside className="sidebar">
      <div>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M3 17l6-6 4 4 8-8" />
              <path d="M17 7h4v4" />
            </svg>
          </div>
          <div className="brand-title">PriceHawk</div>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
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
        <strong>Automatic Checks</strong>
        <span>Every minute · {lastUpdatedText}</span>
      </div>
    </aside>
  );
}
