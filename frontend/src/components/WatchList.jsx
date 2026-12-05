import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

function getDelta(baseline, current) {
  if (!baseline || current == null || baseline <= 0) return null;
  const pct = ((current - baseline) / baseline) * 100;
  return Number(pct.toFixed(1));
}

export function WatchList({ watches, selectedId, onSelect }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(() => {
    return watches.filter((w) => {
      if (statusFilter !== 'ALL' && w.status !== statusFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        w.productName.toLowerCase().includes(q) ||
        w.domain.toLowerCase().includes(q) ||
        w.url.toLowerCase().includes(q)
      );
    });
  }, [watches, statusFilter, query]);

  return (
    <div className="card watch-pane">
      <div className="watch-toolbar">
        <div className="search-input-wrap">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Filter watches by product or domain..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Watch status filter">
          {['ALL', 'ACTIVE', 'PAUSED'].map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              className={`filter-tab ${statusFilter === tab ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab)}
            >
              {tab === 'ALL' ? `All (${watches.length})` : tab}
            </button>
          ))}
        </div>
      </div>

      <div className="watch-rows">
        {filtered.length === 0 ? (
          <div style={{ padding: '24px 16px', color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
            No matching watches found.
          </div>
        ) : (
          filtered.map((watch) => {
            const current = watch.currentPrice ?? watch.baselinePrice;
            const delta = getDelta(watch.baselinePrice, current);
            const isSelected = watch.id === selectedId;

            return (
              <div
                key={watch.id}
                className={`watch-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(watch.id)}
              >
                <div className="watch-row-top">
                  <span className="watch-row-title">{watch.productName}</span>
                  <span className="watch-row-price">${Number(current).toFixed(2)}</span>
                </div>

                <div className="watch-row-sub">
                  <span className="mono">{watch.domain}</span>
                  <span>
                    {delta !== null && delta < 0 ? (
                      <span style={{ color: 'var(--green)', fontWeight: 600 }} className="mono">
                        {delta}%
                      </span>
                    ) : (
                      <span className="mono">Base ${Number(watch.baselinePrice).toFixed(2)}</span>
                    )}
                  </span>
                </div>

                <div className="watch-row-tags">
                  <span
                    className={`pill ${
                      watch.status === 'ACTIVE'
                        ? 'pill-green'
                        : watch.status === 'PAUSED'
                          ? 'pill-neutral'
                          : 'pill-red'
                    }`}
                  >
                    {watch.status}
                  </span>
                  <span className={`pill ${watch.inStock ? 'pill-neutral' : 'pill-amber'}`}>
                    {watch.inStock ? 'In Stock' : 'Out of Stock'}
                  </span>
                  {watch.rule?.targetPrice != null && (
                    <span className="pill pill-neutral mono">
                      ≤ ${Number(watch.rule.targetPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
