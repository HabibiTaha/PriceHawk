import {
  Edit3,
  ExternalLink,
  Pause,
  Play,
  RefreshCw,
  Send,
  Trash2
} from 'lucide-react';
import { PriceChart } from './PriceChart';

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
      <div className="card" style={{ padding: '40px 24px', color: 'var(--ink-muted)' }}>
        Select a tracked product on the left, or click <strong>Add Watch</strong> to start monitoring.
      </div>
    );
  }

  const rule = watch.rule || {};
  const keywords = rule.negativeKeywordsList || [];
  const isChecking = busyWatchId === watch.id;
  const current = watch.currentPrice ?? watch.baselinePrice;

  return (
    <div className="inspector">
      <div className="card">
        <div className="inspector-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 className="inspector-title">{watch.productName}</h2>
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
            </div>
            <a href={watch.url} target="_blank" rel="noreferrer" className="inspector-url mono">
              {watch.url}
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
              {isChecking ? 'Checking...' : 'Check Now'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-discord"
              disabled={busy}
              onClick={() => onTestWebhook(watch)}
            >
              <Send size={13} />
              Test Discord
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
              className="btn btn-sm btn-danger-ghost"
              title="Delete watch"
              onClick={() => onDelete(watch.id)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        <div className="stat-strip">
          <div className="stat-cell">
            <div className="stat-label">Current Price</div>
            <div className="stat-val">${Number(current).toFixed(2)}</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Baseline</div>
            <div className="stat-val">${Number(watch.baselinePrice).toFixed(2)}</div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Target Ceiling</div>
            <div className="stat-val">
              {rule.targetPrice != null ? `$${Number(rule.targetPrice).toFixed(2)}` : 'Any'}
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-label">Availability</div>
            <div
              className="stat-val"
              style={{
                fontSize: '0.96rem',
                color: watch.inStock ? 'var(--green)' : 'var(--amber)'
              }}
            >
              {watch.inStock ? 'In Stock' : 'Out of Stock'}
            </div>
          </div>
        </div>

        <div className="chart-section">
          <div className="section-head">
            <div>
              <h3 className="section-title">Price History</h3>
              <span className="section-sub">
                Green points indicate in-stock checks; red points indicate out-of-stock
              </span>
            </div>
            <span className="section-sub mono">
              {watch.snapshots?.length || 0} snapshots
            </span>
          </div>
          <PriceChart watch={watch} />
        </div>

        <div className="rule-strip">
          <div className="section-head" style={{ marginBottom: 0 }}>
            <span className="section-title" style={{ fontSize: '0.8rem' }}>
              Active Compound Rule (AND Logic)
            </span>
            <span className="section-sub mono">
              Cooldown: {rule.cooldownMinutes ?? 30}m •{' '}
              {rule.discordWebhookUrl ? 'Custom Discord Webhook' : 'Dry-Run / Env Fallback'}
            </span>
          </div>

          <div className="rule-clauses">
            {rule.requireInStock && (
              <span className="rule-chip">
                Stock: <strong>In Stock</strong>
              </span>
            )}
            {rule.targetPrice != null && (
              <span className="rule-chip">
                Price: <strong>≤ ${Number(rule.targetPrice).toFixed(2)}</strong>
              </span>
            )}
            {rule.minDropPercent != null && (
              <span className="rule-chip">
                Drop: <strong>≥ {rule.minDropPercent}%</strong>
              </span>
            )}
            {keywords.length > 0 && (
              <span className="rule-chip">
                Exclude: <strong>{keywords.join(', ')}</strong>
              </span>
            )}
          </div>

          {watch.lastError && (
            <div style={{ fontSize: '0.78rem', color: 'var(--red)' }}>
              Last scraper error: {watch.lastError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
