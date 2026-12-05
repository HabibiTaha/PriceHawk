import { useState } from 'react';

export function WatchFormModal({ initialWatch, onClose, onSave }) {
  const initialRule = initialWatch?.rule || {};
  const [url, setUrl] = useState(
    initialWatch?.url || 'http://localhost:4000/mock-store/products/gpu-rtx-4070'
  );
  const [productName, setProductName] = useState(initialWatch?.productName || '');
  const [baselinePrice, setBaselinePrice] = useState(initialWatch?.baselinePrice ?? '');
  const [targetPrice, setTargetPrice] = useState(initialRule.targetPrice ?? '');
  const [minDropPercent, setMinDropPercent] = useState(initialRule.minDropPercent ?? '');
  const [negativeKeywords, setNegativeKeywords] = useState(
    (initialRule.negativeKeywordsList || ['Refurbished', 'Open Box']).join(', ')
  );
  const [requireInStock, setRequireInStock] = useState(
    initialRule.requireInStock !== undefined ? initialRule.requireInStock : true
  );
  const [cooldownMinutes, setCooldownMinutes] = useState(initialRule.cooldownMinutes ?? 30);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState(initialRule.discordWebhookUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave({
        url,
        productName,
        baselinePrice: Number(baselinePrice),
        rule: {
          targetPrice: targetPrice === '' ? null : Number(targetPrice),
          minDropPercent: minDropPercent === '' ? null : Number(minDropPercent),
          negativeKeywords,
          requireInStock,
          cooldownMinutes: Number(cooldownMinutes || 0),
          discordWebhookUrl: discordWebhookUrl.trim() || null
        }
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ marginTop: 0 }}>
          {initialWatch ? 'Edit Watch & Compound Rule' : 'Add Product Watch'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '-6px' }}>
          All enabled rule conditions are evaluated together (AND logic) before sending a Discord embed.
        </p>

        {error && <div className="banner banner-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid" style={{ marginTop: '12px' }}>
          <div className="field full">
            <label htmlFor="watch-url">Product URL</label>
            <input
              id="watch-url"
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/product/..."
            />
          </div>

          <div className="field">
            <label htmlFor="watch-name">Product Label</label>
            <input
              id="watch-name"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="NVIDIA RTX 4070 Super"
            />
          </div>

          <div className="field">
            <label htmlFor="watch-baseline">Baseline Price ($)</label>
            <input
              id="watch-baseline"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={baselinePrice}
              onChange={(e) => setBaselinePrice(e.target.value)}
              placeholder="599.99"
            />
          </div>

          <div className="field">
            <label htmlFor="rule-target">Target Price Ceiling (≤ $)</label>
            <input
              id="rule-target"
              type="number"
              step="0.01"
              min="0"
              value={targetPrice}
              onChange={(e) => setTargetPrice(e.target.value)}
              placeholder="549.99"
            />
          </div>

          <div className="field">
            <label htmlFor="rule-drop">Minimum Drop (%)</label>
            <input
              id="rule-drop"
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={minDropPercent}
              onChange={(e) => setMinDropPercent(e.target.value)}
              placeholder="10"
            />
          </div>

          <div className="field">
            <label htmlFor="rule-cooldown">Cooldown (Minutes)</label>
            <input
              id="rule-cooldown"
              type="number"
              min="0"
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="rule-keywords">Excluded Keywords (comma-separated)</label>
            <input
              id="rule-keywords"
              value={negativeKeywords}
              onChange={(e) => setNegativeKeywords(e.target.value)}
              placeholder="Refurbished, Open Box, Used"
            />
          </div>

          <div className="field full">
            <label htmlFor="rule-webhook">Discord Webhook URL (optional — leaves blank for Dry-Run)</label>
            <input
              id="rule-webhook"
              type="url"
              value={discordWebhookUrl}
              onChange={(e) => setDiscordWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
            />
          </div>

          <div className="field full">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={requireInStock}
                onChange={(e) => setRequireInStock(e.target.checked)}
              />
              Require In-Stock status (restock trigger)
            </label>
          </div>

          <div className="modal-footer full" style={{ gridColumn: '1 / -1' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Watch & Rule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
