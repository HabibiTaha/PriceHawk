import { Edit3, ExternalLink, Pause, Play, RefreshCw, Send, Trash2 } from 'lucide-react';
import { PriceChart } from './PriceChart';

function buildRuleSentence(rule, keywords) {
  const parts = [];
  if (rule.targetPrice != null) {
    parts.push(`price reaches $${Number(rule.targetPrice).toFixed(2)} or less`);
  }
  if (rule.minDropPercent != null) {
    parts.push(`discount is at least ${rule.minDropPercent}%`);
  }
  if (rule.requireInStock) {
    parts.push('item is in stock');
  }

  let sentence = parts.length > 0
    ? `Notify via Discord when ${parts.join(', ')}.`
    : 'No alert triggers configured.';

  if (keywords.length > 0) {
    sentence += ` Ignores listings containing ${keywords.map((k) => `"${k}"`).join(', ')}.`;
  }
  return sentence;
}

export function WatchInspector({
  watch,
  busyWatchId,
  busy,
  onCheckNow,
  onEdit,
  onToggleStatus,
  onDelete,
  onTestWebhook
}) {
  if (!watch) {
    return (
      <div className="card" style={{ padding: '48px 24px', color: 'var(--ink-muted)' }}>
        Select a tracked product on the left, or click <strong>Track Product</strong> to add one.
      </div>
    );
  }

  const rule = watch.rule || {};
  const keywords = rule.negativeKeywordsList || [];
  const isChecking = busyWatchId === watch.id;
  const current = watch.currentPrice ?? watch.baselinePrice;

  return (
    <div className="card">
      <div className="inspector-head">
        <div>
          <h2 className="inspector-title">{watch.productName}</h2>
          <a href={watch.url} target="_blank" rel="noreferrer" className="inspector-sublink">
            {watch.seller || watch.domain} · View product page
            <ExternalLink size={12} />
          </a>
        </div>

        <div className="inspector-actions">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={isChecking || busy}
            onClick={() => onCheckNow(watch.id)}
          >
            <RefreshCw size={13} />
            {isChecking ? 'Checking...' : 'Check Price'}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => onEdit(watch)}>
            <Edit3 size={13} />
            Edit Rule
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
          <button
            type="button"
            className="btn btn-sm btn-ghost-danger"
            title="Remove watch"
            onClick={() => onDelete(watch.id)}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="price-strip">
        <div className="price-cell">
          <div className="price-label">Current Price</div>
          <div className="price-val">${Number(current).toFixed(2)}</div>
        </div>
        <div className="price-cell">
          <div className="price-label">Starting Price</div>
          <div className="price-val">${Number(watch.baselinePrice).toFixed(2)}</div>
        </div>
        <div className="price-cell">
          <div className="price-label">Target Price</div>
          <div className="price-val">
            {rule.targetPrice != null ? `$${Number(rule.targetPrice).toFixed(2)}` : '—'}
          </div>
        </div>
        <div className="price-cell">
          <div className="price-label">Availability</div>
          <div
            className="price-val"
            style={{
              fontSize: '1rem',
              marginTop: '7px',
              color:
                watch.status === 'PAUSED'
                  ? 'var(--ink-muted)'
                  : watch.inStock
                    ? 'var(--green)'
                    : 'var(--amber)'
            }}
          >
            {watch.status === 'PAUSED'
              ? 'Paused'
              : watch.inStock
                ? 'In Stock'
                : 'Out of Stock'}
          </div>
        </div>
      </div>

      <div className="chart-block">
        <div className="block-head">
          <h3 className="block-title">Price History</h3>
          {watch.lastCheckedAt && (
            <span className="block-note">
              Last checked {new Date(watch.lastCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
        <PriceChart watch={watch} />
      </div>

      <div className="inspector-footer">
        <div className="rule-summary-text" style={{ flex: 1 }}>
          <strong>Alert Rule:</strong> {buildRuleSentence(rule, keywords)}{' '}
          <span style={{ color: 'var(--ink-muted)' }}>
            ({rule.cooldownMinutes ?? 30} min cooldown)
          </span>
          {watch.lastError && (
            <div style={{ color: 'var(--red)', marginTop: '4px' }}>
              Last check error: {watch.lastError}
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-discord"
          disabled={busy}
          onClick={() => onTestWebhook(watch)}
        >
          <Send size={13} />
          Test Discord Alert
        </button>
      </div>
    </div>
  );
}
