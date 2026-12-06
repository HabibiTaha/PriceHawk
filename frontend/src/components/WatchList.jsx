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
        (w.seller || '').toLowerCase().includes(q) ||
        w.domain.toLowerCase().includes(q)
      );
    });
  }, [watches, statusFilter, query]);

  return (
    <div className="card watch-pane">
      <div className="watch-toolbar">
        <div className="search-wrap">
          <Search size={14} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search products..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="filter-tabs" role="tablist" aria-label="Filter watches">
          {[
            { id: 'ALL', label: `All (${watches.length})` },
            { id: 'ACTIVE', label: 'Active' },
            { id: 'PAUSED', label: 'Paused' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              className={`filter-tab ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="watch-rows">
        {filtered.length === 0 ? (
          <div style={{ padding: '24px 16px', color: 'var(--ink-muted)', fontSize: '0.84rem' }}>
            No matching products.
          </div>
        ) : (
          filtered.map((watch) => {
            const current = watch.currentPrice ?? watch.baselinePrice;
            const delta = getDelta(watch.baselinePrice, current);
            const isSelected = watch.id === selectedId;

            const dotClass =
              watch.status === 'PAUSED'
                ? 'dot-gray'
                : watch.status === 'ERROR'
                  ? 'dot-red'
                  : watch.inStock
                    ? 'dot-green'
                    : 'dot-amber';

            const statusLabel =
              watch.status === 'PAUSED'
                ? 'Paused'
                : watch.inStock
                  ? 'In stock'
                  : 'Out of stock';

            return (
              <div
                key={watch.id}
                className={`watch-row ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(watch.id)}
              >
                <div className="watch-row-main">
                  <span className="watch-row-title">{watch.productName}</span>
                  <span className="watch-row-price">${Number(current).toFixed(2)}</span>
                </div>

                <div className="watch-row-meta">
                  <span className="status-inline">
                    <span className={`dot ${dotClass}`} />
                    {watch.seller || watch.domain} · {statusLabel}
                  </span>

                  {delta !== null && delta < 0 ? (
                    <span className="delta-drop">{delta}%</span>
                  ) : watch.rule?.targetPrice != null ? (
                    <span className="nums">Goal ${Number(watch.rule.targetPrice).toFixed(2)}</span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
