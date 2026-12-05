import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export function WatchFormModal({ initialWatch, onClose, onSave }) {
  const initialRule = initialWatch?.rule || {};
  const [url, setUrl] = useState(
    initialWatch?.url || 'http://localhost:4000/mock-store/products/gpu-rtx-4070'
  );
  const [productName, setProductName] = useState(initialWatch?.productName || '');
  const [baselinePrice, setBaselinePrice] = useState(initialWatch?.baselinePrice ?? '');
  const [targetPrice, setTargetPrice] = useState(initialRule.targetPrice ?? '');
  const [minDropPercent, setMinDropPercent] = useState(initialRule.minDropPercent ?? '');
  const [keywords, setKeywords] = useState(
    initialRule.negativeKeywordsList || ['Refurbished', 'Open Box', 'Used']
  );
  const [keywordDraft, setKeywordDraft] = useState('');
  const [requireInStock, setRequireInStock] = useState(
    initialRule.requireInStock !== undefined ? initialRule.requireInStock : true
  );
  const [cooldownMinutes, setCooldownMinutes] = useState(initialRule.cooldownMinutes ?? 30);
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState(initialRule.discordWebhookUrl || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function addKeyword(raw) {
    const clean = raw.replace(/,/g, '').trim();
    if (!clean) return;
    if (!keywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      setKeywords([...keywords, clean]);
    }
    setKeywordDraft('');
  }

  function handleKeywordKeyDown(e) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addKeyword(keywordDraft);
    } else if (e.key === 'Backspace' && !keywordDraft && keywords.length > 0) {
      setKeywords(keywords.slice(0, -1));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    const finalKeywords = keywordDraft.trim()
      ? [...keywords, keywordDraft.trim()]
      : keywords;

    try {
      await onSave({
        url,
        productName,
        baselinePrice: Number(baselinePrice),
        rule: {
          targetPrice: targetPrice === '' ? null : Number(targetPrice),
          minDropPercent: minDropPercent === '' ? null : Number(minDropPercent),
          negativeKeywords: finalKeywords,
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

  const ruleSummaryParts = [];
  if (requireInStock) ruleSummaryParts.push('In Stock = true');
  if (targetPrice !== '') ruleSummaryParts.push(`Price ≤ $${Number(targetPrice).toFixed(2)}`);
  if (minDropPercent !== '') ruleSummaryParts.push(`Drop ≥ ${minDropPercent}%`);
  if (keywords.length > 0) ruleSummaryParts.push(`Excludes [${keywords.join(', ')}]`);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{initialWatch ? 'Edit Watch & Alert Rule' : 'New Product Watch'}</h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Configure extraction target and compound Discord notification predicates.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        {error && (
          <div
            style={{
              background: 'var(--red-bg)',
              color: 'var(--red)',
              border: '1px solid var(--red-border)',
              padding: '8px 12px',
              borderRadius: '7px',
              fontSize: '0.82rem',
              marginBottom: '12px'
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field full">
            <label htmlFor="watch-url">Product URL</label>
            <input
              id="watch-url"
              type="url"
              required
              className="mono"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="watch-name">Product Label</label>
            <input
              id="watch-name"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="NVIDIA RTX 4070 Super 12GB"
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
              className="mono"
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
              className="mono"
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
              className="mono"
              value={minDropPercent}
              onChange={(e) => setMinDropPercent(e.target.value)}
              placeholder="10"
            />
          </div>

          <div className="field full">
            <label htmlFor="rule-keywords">Excluded Keywords (press Enter or comma to add)</label>
            <div className="chip-input-box">
              {keywords.map((kw) => (
                <span key={kw} className="kw-chip">
                  {kw}
                  <button
                    type="button"
                    aria-label={`Remove ${kw}`}
                    onClick={() => setKeywords(keywords.filter((k) => k !== kw))}
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                id="rule-keywords"
                value={keywordDraft}
                onChange={(e) => setKeywordDraft(e.target.value)}
                onKeyDown={handleKeywordKeyDown}
                onBlur={() => addKeyword(keywordDraft)}
                placeholder="Add keyword..."
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="rule-cooldown">Alert Cooldown (minutes)</label>
            <input
              id="rule-cooldown"
              type="number"
              min="0"
              className="mono"
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(e.target.value)}
            />
          </div>

          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', height: '36px' }}>
              <input
                type="checkbox"
                checked={requireInStock}
                onChange={(e) => setRequireInStock(e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              Require In-Stock Status
            </label>
          </div>

          <div className="field full">
            <label htmlFor="rule-webhook">Discord Webhook URL (optional — blank uses Dry-Run log)</label>
            <input
              id="rule-webhook"
              type="url"
              className="mono"
              value={discordWebhookUrl}
              onChange={(e) => setDiscordWebhookUrl(e.target.value)}
              placeholder="https://discord.com/api/webhooks/..."
            />
          </div>

          <div className="field full">
            <div className="rule-preview-box mono">
              Rule Preview: {ruleSummaryParts.length > 0 ? ruleSummaryParts.join(' AND ') : 'No conditions'}
            </div>
          </div>

          <div className="modal-footer full" style={{ gridColumn: '1 / -1' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Watch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
