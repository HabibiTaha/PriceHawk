import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { computeDiscountPercent } from '../utils/pricing';

const SAVED_WEBHOOK_KEY = 'pricehawk_default_webhook';

const SAMPLE_PRODUCTS = [
  {
    label: 'RTX 4070 Super',
    url: 'http://localhost:4000/mock-store/products/gpu-rtx-4070',
    name: 'NVIDIA GeForce RTX 4070 Super 12GB',
    price: 599.99
  },
  {
    label: 'Keychron Q1 Pro',
    url: 'http://localhost:4000/mock-store/products/keychron-q1-pro',
    name: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
    price: 199.00
  },
  {
    label: 'Samsung 990 PRO',
    url: 'http://localhost:4000/mock-store/products/samsung-990-pro',
    name: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD',
    price: 179.99
  }
];

export function WatchFormModal({ initialWatch, hasDefaultWebhook = false, onClose, onSave }) {
  const isEditing = Boolean(initialWatch?.id);
  const initialRule = initialWatch?.rule || {};
  const [url, setUrl] = useState(initialWatch?.url || '');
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
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState(() => {
    if (initialRule.discordWebhookUrl) return initialRule.discordWebhookUrl;
    if (!isEditing) {
      return localStorage.getItem(SAVED_WEBHOOK_KEY) || '';
    }
    return '';
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleBaselinePriceChange(rawValue) {
    setBaselinePrice(rawValue);
    if (targetPrice !== '') {
      setMinDropPercent(computeDiscountPercent(rawValue, targetPrice));
    }
  }

  function handleTargetPriceChange(rawValue) {
    setTargetPrice(rawValue);
    setMinDropPercent(computeDiscountPercent(baselinePrice, rawValue));
  }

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

    const trimmedWebhook = discordWebhookUrl.trim();
    if (trimmedWebhook) {
      localStorage.setItem(SAVED_WEBHOOK_KEY, trimmedWebhook);
    }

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
          discordWebhookUrl: trimmedWebhook || null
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
        <div className="modal-header">
          <div>
            <h2>{isEditing ? 'Edit Alert Rule' : 'Track New Product'}</h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Set target price thresholds, excluded terms, and your Discord webhook.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>

        {error && (
          <div
            style={{
              background: 'var(--red-soft)',
              color: 'var(--red)',
              padding: '9px 12px',
              borderRadius: '8px',
              fontSize: '0.82rem',
              marginBottom: '14px'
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
              placeholder="https://example.com/product/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            {!isEditing && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Quick-fill test item:</span>
                {SAMPLE_PRODUCTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="btn btn-sm"
                    style={{ height: '24px', fontSize: '0.73rem', padding: '0 8px' }}
                    onClick={() => {
                      const wasSample = SAMPLE_PRODUCTS.some((s) => s.name === productName);
                      setUrl(item.url);
                      if (!productName || wasSample) setProductName(item.name);
                      if (baselinePrice === '' || wasSample) {
                        handleBaselinePriceChange(String(item.price));
                      }
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="watch-name">Product Name</label>
            <input
              id="watch-name"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="NVIDIA RTX 4070 Super 12GB"
            />
          </div>

          <div className="field">
            <label htmlFor="watch-baseline">Starting Price ($)</label>
            <input
              id="watch-baseline"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={baselinePrice}
              onChange={(e) => handleBaselinePriceChange(e.target.value)}
              placeholder="599.99"
            />
          </div>

          <div className="field">
            <label htmlFor="rule-target">Target Price ($ or below)</label>
            <input
              id="rule-target"
              type="number"
              step="0.01"
              min="0"
              value={targetPrice}
              onChange={(e) => handleTargetPriceChange(e.target.value)}
              placeholder="549.99"
            />
          </div>

          <div className="field">
            <label htmlFor="rule-drop">Minimum Discount (%)</label>
            <input
              id="rule-drop"
              type="number"
              step="0.01"
              min="0"
              max="100"
              value={minDropPercent}
              onChange={(e) => setMinDropPercent(e.target.value)}
              placeholder="10"
            />
          </div>

          <div className="field full">
            <label htmlFor="rule-keywords">Excluded Keywords (press Enter to add)</label>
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
                placeholder="Refurbished, Open Box..."
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="rule-cooldown">Alert Cooldown (minutes)</label>
            <input
              id="rule-cooldown"
              type="number"
              min="0"
              value={cooldownMinutes}
              onChange={(e) => setCooldownMinutes(e.target.value)}
            />
          </div>

          <div className="field" style={{ justifyContent: 'flex-end' }}>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                height: '37px'
              }}
            >
              <input
                type="checkbox"
                checked={requireInStock}
                onChange={(e) => setRequireInStock(e.target.checked)}
                style={{ width: '16px', height: '16px' }}
              />
              Only alert when in stock
            </label>
          </div>

          <div className="field full">
            <label htmlFor="rule-webhook">
              Discord Webhook URL{hasDefaultWebhook ? ' (optional — default webhook active)' : ''}
            </label>
            <input
              id="rule-webhook"
              type="url"
              value={discordWebhookUrl}
              onChange={(e) => setDiscordWebhookUrl(e.target.value)}
              placeholder={
                hasDefaultWebhook
                  ? 'Using default server webhook automatically (or paste a custom URL)'
                  : 'https://discord.com/api/webhooks/...'
              }
            />
          </div>

          <div className="modal-footer full" style={{ gridColumn: '1 / -1' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
