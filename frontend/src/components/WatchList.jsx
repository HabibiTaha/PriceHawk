import { Edit3, Pause, Play, RefreshCw, Trash2 } from 'lucide-react';

function getStatusBadge(status) {
  if (status === 'ACTIVE') return 'badge badge-active';
  if (status === 'PAUSED') return 'badge badge-paused';
  return 'badge badge-error';
}

export function WatchList({
  watches,
  selectedId,
  busyWatchId,
  onSelect,
  onEdit,
  onToggleStatus,
  onCheckNow,
  onDelete
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Tracked Product Watches</h2>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Click a card to inspect price history
        </span>
      </div>

      {watches.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', margin: 0 }}>
          No watches yet. Click <strong>Add Watch</strong> to monitor a product URL.
        </p>
      ) : (
        <div className="watch-list">
          {watches.map((watch) => {
            const rule = watch.rule || {};
            const keywords = rule.negativeKeywordsList || [];
            const isSelected = watch.id === selectedId;
            const isBusy = busyWatchId === watch.id;

            return (
              <div
                key={watch.id}
                className={`watch-card ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(watch.id)}
              >
                <div className="watch-top">
                  <div>
                    <h3 className="watch-name">{watch.productName}</h3>
                    <a
                      href={watch.url}
                      target="_blank"
                      rel="noreferrer"
                      className="watch-url"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {watch.url}
                    </a>
                  </div>
                  <span className={getStatusBadge(watch.status)}>{watch.status}</span>
                </div>

                <div className="watch-meta">
                  <span className="price-highlight">
                    ${Number(watch.currentPrice ?? watch.baselinePrice).toFixed(2)}
                  </span>
                  <span>Baseline: ${Number(watch.baselinePrice).toFixed(2)}</span>
                  <span>• {watch.inStock ? 'In Stock' : 'Out of Stock'}</span>
                  {rule.targetPrice != null && (
                    <span>• Target ≤ ${Number(rule.targetPrice).toFixed(2)}</span>
                  )}
                  {rule.minDropPercent != null && <span>• Drop ≥ {rule.minDropPercent}%</span>}
                  {keywords.length > 0 && <span>• Exclude: {keywords.join(', ')}</span>}
                </div>

                {watch.lastError && (
                  <p style={{ color: '#fca5a5', fontSize: '0.76rem', margin: '6px 0 0' }}>
                    Last error: {watch.lastError}
                  </p>
                )}

                <div className="watch-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={isBusy}
                    onClick={() => onCheckNow(watch.id)}
                  >
                    <RefreshCw size={13} />
                    {isBusy ? 'Checking...' : 'Check Now'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      onToggleStatus(watch.id, watch.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE')
                    }
                  >
                    {watch.status === 'ACTIVE' ? <Pause size={13} /> : <Play size={13} />}
                    {watch.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => onEdit(watch)}>
                    <Edit3 size={13} />
                    Rule
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => onDelete(watch.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
