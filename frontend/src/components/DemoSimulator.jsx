import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  X
} from 'lucide-react';
import { api } from '../api/client';

function findLinkedWatch(watches, slug) {
  return (watches || []).find((w) => {
    try {
      return new URL(w.url).pathname.replace(/\/+$/, '') === `/mock-store/products/${slug}`;
    } catch {
      return false;
    }
  });
}

function computeScenarioPrice(watch, preferredPrice, extraMargin = 15) {
  if (!watch?.rule) return preferredPrice;

  const ceilings = [];
  if (typeof watch.rule.targetPrice === 'number' && Number.isFinite(watch.rule.targetPrice)) {
    ceilings.push(watch.rule.targetPrice);
  }
  if (
    typeof watch.rule.minDropPercent === 'number' &&
    Number.isFinite(watch.rule.minDropPercent) &&
    watch.baselinePrice > 0
  ) {
    ceilings.push(watch.baselinePrice * (1 - watch.rule.minDropPercent / 100));
  }

  if (ceilings.length === 0) return preferredPrice;

  const maxAllowed = Math.min(...ceilings);
  if (preferredPrice <= maxAllowed - 0.05) {
    return preferredPrice;
  }

  const discounted = Math.max(1, maxAllowed - extraMargin);
  return Math.max(
    0.01,
    Math.min(Number((maxAllowed - 0.01).toFixed(2)), Number((Math.floor(discounted) + 0.99).toFixed(2)))
  );
}

const EMPTY_CREATE_FORM = {
  title: '',
  price: '129.99',
  seller: 'PriceHawk Mock Store',
  inStock: true
};

export function DemoSimulator({
  busy,
  watches = [],
  onRunScenario,
  onReset,
  onCheckWatch,
  onQuickTrack,
  onTestWebhook,
  onResetCooldowns
}) {
  const [mockProducts, setMockProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [scenarioOutcome, setScenarioOutcome] = useState(null);
  const [editingSlug, setEditingSlug] = useState(null);
  const [editDraft, setEditDraft] = useState({});
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createDraft, setCreateDraft] = useState(EMPTY_CREATE_FORM);
  const [localBusy, setLocalBusy] = useState(false);

  const refreshCatalog = useCallback(async () => {
    setCatalogError('');
    try {
      const res = await api.getMockProducts();
      setMockProducts(res.products || []);
    } catch (err) {
      setCatalogError(err.message || 'Unable to load mock storefront catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  async function runAndRefresh(slug, payload, options = {}) {
    setCatalogError('');
    const outcome = await onRunScenario(slug, payload, options);
    if (outcome?.text) {
      setScenarioOutcome(outcome);
    }
    await refreshCatalog();
  }

  async function resetAndRefresh() {
    setCatalogError('');
    setScenarioOutcome(null);
    setEditingSlug(null);
    await onReset();
    await refreshCatalog();
  }

  async function handleClearCooldowns(watchIds = []) {
    setCatalogError('');
    await onResetCooldowns?.(watchIds);
    setScenarioOutcome({
      kind: 'info',
      text: 'Alert cooldowns cleared — Discord alerts can fire again right away.'
    });
  }

  function startEditing(product) {
    setCatalogError('');
    setEditingSlug(product.slug);
    setEditDraft({
      title: product.title,
      price: String(product.price),
      seller: product.seller || '',
      inStock: Boolean(product.inStock),
      simulate429Count: String(product.simulate429Count || 0)
    });
  }

  async function submitEdit(slug, checkWatchAfter) {
    const parsedPrice = Number(editDraft.price);
    const parsed429 = Number(editDraft.simulate429Count);
    if (!editDraft.title?.trim()) {
      setCatalogError('Listing title cannot be empty.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setCatalogError('Price must be a valid non-negative number.');
      return;
    }
    if (!Number.isInteger(parsed429) || parsed429 < 0 || parsed429 > 10) {
      setCatalogError('Queued 429 count must be a whole number from 0 to 10.');
      return;
    }

    setLocalBusy(true);
    try {
      await runAndRefresh(
        slug,
        {
          title: editDraft.title.trim(),
          price: Number(parsedPrice.toFixed(2)),
          seller: editDraft.seller?.trim() || 'PriceHawk Mock Store',
          inStock: Boolean(editDraft.inStock),
          simulate429Count: parsed429
        },
        { checkWatch: checkWatchAfter }
      );
      setEditingSlug(null);
    } catch (err) {
      setCatalogError(err.message);
    } finally {
      setLocalBusy(false);
    }
  }

  async function handleCreateProduct(e) {
    e.preventDefault();
    setCatalogError('');
    const parsedPrice = Number(createDraft.price);
    if (!createDraft.title.trim()) {
      setCatalogError('Listing title is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setCatalogError('Price must be a valid non-negative number.');
      return;
    }

    setLocalBusy(true);
    try {
      await api.createMockProduct({
        title: createDraft.title.trim(),
        price: Number(parsedPrice.toFixed(2)),
        seller: createDraft.seller.trim() || 'PriceHawk Mock Store',
        inStock: Boolean(createDraft.inStock)
      });
      setCreateDraft(EMPTY_CREATE_FORM);
      setShowCreateForm(false);
      await refreshCatalog();
    } catch (err) {
      setCatalogError(err.message);
    } finally {
      setLocalBusy(false);
    }
  }

  async function handleDeleteProduct(slug) {
    setCatalogError('');
    setLocalBusy(true);
    try {
      await api.deleteMockProduct(slug);
      if (editingSlug === slug) setEditingSlug(null);
      await refreshCatalog();
    } catch (err) {
      setCatalogError(err.message);
    } finally {
      setLocalBusy(false);
    }
  }

  const isDisabled = busy || localBusy;
  const gpuWatch = findLinkedWatch(watches, 'gpu-rtx-4070');
  const keychronWatch = findLinkedWatch(watches, 'keychron-q1-pro');
  const gpuFlashDropPrice = computeScenarioPrice(gpuWatch, 519.99, 15);
  const gpuRefurbPrice = computeScenarioPrice(gpuWatch, 489.99, 35);
  const keychronRestockPrice = computeScenarioPrice(keychronWatch, 169.0, 10);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div className="inspector-head">
          <div>
            <h2 className="inspector-title">Test Storefront Catalog</h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Edit any storefront listing inline, add custom fixtures, or run demo scenarios below.
            </div>
          </div>

          <div className="sim-toolbar">
            <a
              href="/mock-store"
              target="_blank"
              rel="noreferrer"
              className="btn btn-sm"
            >
              Storefront Index
              <ExternalLink size={12} />
            </a>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDisabled}
              onClick={() => setShowCreateForm((v) => !v)}
            >
              {showCreateForm ? <X size={13} /> : <Plus size={13} />}
              {showCreateForm ? 'Close' : 'Add Listing'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDisabled}
              onClick={() => handleClearCooldowns([])}
              title="Clear active cooldown timers without deleting alert history"
            >
              Clear Cooldowns
            </button>
            <button type="button" className="btn btn-sm" disabled={isDisabled} onClick={resetAndRefresh}>
              <RotateCcw size={13} />
              Reset Prices
            </button>
          </div>
        </div>

        {scenarioOutcome && (
          <div
            className="sim-alert"
            role="status"
            style={
              scenarioOutcome.kind === 'info'
                ? { background: 'var(--green-soft)', color: 'var(--green)' }
                : scenarioOutcome.kind === 'cooldown'
                ? { background: 'var(--amber-soft)', color: 'var(--amber)' }
                : undefined
            }
          >
            <span>{scenarioOutcome.text}</span>
            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
              {scenarioOutcome.kind === 'cooldown' && (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={isDisabled}
                  onClick={() =>
                    handleClearCooldowns(scenarioOutcome.watchId ? [scenarioOutcome.watchId] : [])
                  }
                >
                  Clear Cooldown
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setScenarioOutcome(null)}
                aria-label="Dismiss status"
              >
                <X size={12} />
              </button>
            </div>
          </div>
        )}

        {catalogError && (
          <div className="sim-alert" role="alert">
            <span>{catalogError}</span>
            <button type="button" className="btn btn-sm" onClick={refreshCatalog}>
              Retry
            </button>
          </div>
        )}

        {showCreateForm && (
          <form onSubmit={handleCreateProduct} className="sim-inline-form">
            <div className="field">
              <label htmlFor="mock-new-title">Listing Title</label>
              <input
                id="mock-new-title"
                required
                placeholder="LG UltraGear 27 OLED"
                value={createDraft.title}
                onChange={(e) => setCreateDraft({ ...createDraft, title: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="mock-new-price">Price ($)</label>
              <input
                id="mock-new-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={createDraft.price}
                onChange={(e) => setCreateDraft({ ...createDraft, price: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="mock-new-seller">Seller</label>
              <input
                id="mock-new-seller"
                placeholder="PriceHawk Mock Store"
                value={createDraft.seller}
                onChange={(e) => setCreateDraft({ ...createDraft, seller: e.target.value })}
              />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '37px' }}>
                <input
                  type="checkbox"
                  checked={createDraft.inStock}
                  onChange={(e) => setCreateDraft({ ...createDraft, inStock: e.target.checked })}
                  style={{ width: '16px', height: '16px' }}
                />
                In Stock
              </label>
            </div>
            <div className="sim-inline-actions">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-sm btn-primary" disabled={isDisabled}>
                <Plus size={13} />
                Create Listing
              </button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Listing Title</th>
                <th>Store Price</th>
                <th>Availability</th>
                <th>PriceHawk Sync</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={5} style={{ color: 'var(--ink-muted)', textAlign: 'center' }}>
                    Loading storefront catalog...
                  </td>
                </tr>
              )}
              {!loading && mockProducts.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ color: 'var(--ink-muted)', textAlign: 'center' }}>
                    No mock storefront products found. Click Reset Prices to restore defaults.
                  </td>
                </tr>
              )}
              {mockProducts.map((p) => {
                const linkedWatch = findLinkedWatch(watches, p.slug);
                const isEditing = editingSlug === p.slug;

                return (
                  <tr key={p.slug}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{p.title}</div>
                      <div className="sim-sub">
                        Seller: {p.seller}
                        {p.simulate429Count > 0 && (
                          <span className="badge badge-cooldown" style={{ marginLeft: '8px' }}>
                            {p.simulate429Count}× 429 queued
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="nums" style={{ fontWeight: 600 }}>
                      ${Number(p.price).toFixed(2)}
                    </td>
                    <td>
                      <span
                        style={{
                          color: p.inStock ? 'var(--green)' : 'var(--amber)',
                          fontWeight: 600,
                          fontSize: '0.8rem'
                        }}
                      >
                        {p.inStock ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </td>
                    <td>
                      {linkedWatch ? (
                        <div>
                          <span
                            className={`badge ${
                              linkedWatch.status === 'ACTIVE'
                                ? 'badge-sent'
                                : linkedWatch.status === 'ERROR'
                                ? 'badge-failed'
                                : 'badge-cooldown'
                            }`}
                          >
                            {linkedWatch.status === 'ACTIVE'
                              ? `Tracked · $${Number(linkedWatch.currentPrice ?? linkedWatch.baselinePrice).toFixed(2)}`
                              : linkedWatch.status}
                          </span>
                          {linkedWatch.rule?.targetPrice != null && (
                            <div className="sim-sub">
                              Goal &le; ${Number(linkedWatch.rule.targetPrice).toFixed(2)}
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={isDisabled}
                          onClick={() => onQuickTrack?.(p)}
                        >
                          <Plus size={12} />
                          Track
                        </button>
                      )}
                    </td>
                    <td>
                      <div className="sim-row-actions">
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={isDisabled}
                          onClick={() => (isEditing ? setEditingSlug(null) : startEditing(p))}
                          title="Edit storefront listing"
                        >
                          {isEditing ? <X size={12} /> : <Edit3 size={12} />}
                          {isEditing ? 'Cancel' : 'Edit'}
                        </button>
                        {linkedWatch && onCheckWatch && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={isDisabled}
                            onClick={() => onCheckWatch(linkedWatch.id)}
                            title="Check linked PriceHawk watch now"
                          >
                            <RefreshCw size={12} />
                            Check
                          </button>
                        )}
                        {linkedWatch && onTestWebhook && (
                          <button
                            type="button"
                            className="btn btn-sm btn-discord"
                            disabled={isDisabled}
                            onClick={() => onTestWebhook(linkedWatch)}
                            title="Send test Discord alert for this watch"
                          >
                            <Send size={12} />
                            Test Alert
                          </button>
                        )}
                        <a
                          href={`/mock-store/products/${p.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm"
                          title="Open HTML store page"
                        >
                          Page
                          <ExternalLink size={12} />
                        </a>
                        {!p.isBuiltIn && (
                          <button
                            type="button"
                            className="btn btn-sm btn-ghost-danger"
                            disabled={isDisabled}
                            onClick={() => handleDeleteProduct(p.slug)}
                            title="Remove custom mock product"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {editingSlug && (
          <div className="sim-inline-form">
            <div className="field">
              <label htmlFor="mock-edit-title">Listing Title ({editingSlug})</label>
              <input
                id="mock-edit-title"
                value={editDraft.title || ''}
                onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="mock-edit-price">Price ($)</label>
              <input
                id="mock-edit-price"
                type="number"
                step="0.01"
                min="0"
                value={editDraft.price || ''}
                onChange={(e) => setEditDraft({ ...editDraft, price: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="mock-edit-seller">Seller</label>
              <input
                id="mock-edit-seller"
                value={editDraft.seller || ''}
                onChange={(e) => setEditDraft({ ...editDraft, seller: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="mock-edit-429">Queue HTTP 429s (0–10)</label>
              <input
                id="mock-edit-429"
                type="number"
                min="0"
                max="10"
                value={editDraft.simulate429Count ?? '0'}
                onChange={(e) => setEditDraft({ ...editDraft, simulate429Count: e.target.value })}
              />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '37px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(editDraft.inStock)}
                  onChange={(e) => setEditDraft({ ...editDraft, inStock: e.target.checked })}
                  style={{ width: '16px', height: '16px' }}
                />
                In Stock
              </label>
            </div>
            <div className="sim-inline-actions">
              <button type="button" className="btn btn-sm" onClick={() => setEditingSlug(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={isDisabled}
                onClick={() => submitEdit(editingSlug, false)}
              >
                <Check size={13} />
                Save Listing Only
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={isDisabled}
                onClick={() => submitEdit(editingSlug, true)}
              >
                <Play size={13} />
                Save & Check Watch
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="sim-cards">
        <div className="card sim-card">
          <div>
            <h3>Refurbished Listing Filter</h3>
            <p>
              Drops the RTX 4070 Super to <strong>${gpuRefurbPrice.toFixed(2)}</strong> while adding{' '}
              <em>Refurbished</em> to the title so the exclusion rule blocks the alert.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDisabled}
              onClick={() =>
                runAndRefresh('gpu-rtx-4070', {
                  title: 'NVIDIA GeForce RTX 4070 Super 12GB (Refurbished)',
                  price: gpuRefurbPrice,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Simulate Refurbished Listing
            </button>
          </div>
        </div>

        <div className="card sim-card">
          <div>
            <h3>Flash Price Drop</h3>
            <p>
              Sets the RTX 4070 Super back to a new retail listing at{' '}
              <strong>${gpuFlashDropPrice.toFixed(2)}</strong>, matching the target rule and sending a Discord embed.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={isDisabled}
              onClick={() =>
                runAndRefresh('gpu-rtx-4070', {
                  title: 'NVIDIA GeForce RTX 4070 Super 12GB',
                  price: gpuFlashDropPrice,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Simulate Price Drop
            </button>
          </div>
        </div>

        <div className="card sim-card">
          <div>
            <h3>Inventory Restock</h3>
            <p>
              Marks the Keychron Q1 Pro keyboard as <strong>In Stock</strong> at{' '}
              <strong>${keychronRestockPrice.toFixed(2)}</strong> to trigger a restock and discount alert.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={isDisabled}
              onClick={() =>
                runAndRefresh('keychron-q1-pro', {
                  title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
                  price: keychronRestockPrice,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Simulate Restock
            </button>
          </div>
        </div>

        <div className="card sim-card">
          <div>
            <h3>Rate-Limit Retry Test</h3>
            <p>
              Simulates a temporary <code>429</code> rate limit response on the store page to verify automatic retry backoff.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={isDisabled}
              onClick={() =>
                runAndRefresh(
                  'gpu-rtx-4070',
                  {
                    title: 'NVIDIA GeForce RTX 4070 Super 12GB',
                    price: 515.0,
                    inStock: true,
                    simulate429Count: 1
                  },
                  { isRateLimitTest: true }
                )
              }
            >
              <Play size={13} />
              Simulate Rate Limit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
