import { useEffect, useState } from 'react';
import { ExternalLink, Play, RotateCcw } from 'lucide-react';
import { api } from '../api/client';

export function DemoSimulator({ busy, onRunScenario, onReset }) {
  const [mockProducts, setMockProducts] = useState([]);

  async function refreshCatalog() {
    try {
      const res = await api.getMockProducts();
      setMockProducts(res.products || []);
    } catch {
      // Ignore transient errors
    }
  }

  useEffect(() => {
    refreshCatalog();
  }, []);

  async function runAndRefresh(slug, payload) {
    await onRunScenario(slug, payload);
    await refreshCatalog();
  }

  async function resetAndRefresh() {
    await onReset();
    await refreshCatalog();
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div className="inspector-header">
          <div>
            <h2 className="inspector-title">Mock Storefront Live State</h2>
            <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Local HTML + Schema.org JSON-LD endpoints served by Express for deterministic testing and live presentation demos.
            </div>
          </div>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={resetAndRefresh}>
            <RotateCcw size={13} />
            Reset Catalog
          </button>
        </div>

        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product Title</th>
                <th>Live Price</th>
                <th>Availability</th>
                <th>Page</th>
              </tr>
            </thead>
            <tbody>
              {mockProducts.map((p) => (
                <tr key={p.slug}>
                  <td style={{ fontWeight: 500 }}>{p.title}</td>
                  <td className="mono">${Number(p.price).toFixed(2)}</td>
                  <td>
                    <span className={`pill ${p.inStock ? 'pill-green' : 'pill-amber'}`}>
                      {p.inStock ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </td>
                  <td>
                    <a
                      href={`http://localhost:4000/mock-store/products/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inspector-url mono"
                    >
                      /mock-store/products/{p.slug}
                      <ExternalLink size={12} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="demo-grid">
        <div className="scenario-card">
          <div>
            <div className="scenario-step">Scenario 01 • Negative Keyword Filter</div>
            <h3>Inject &quot;Refurbished&quot; Low-Price Trap</h3>
            <p>
              Drops RTX 4070 Super to <strong>$489.99</strong> (below target) but renames the listing to include <code>Refurbished</code>. RuleEngine blocks the Discord alert.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() =>
                runAndRefresh('gpu-rtx-4070', {
                  title: 'NVIDIA GeForce RTX 4070 Super 12GB (Refurbished)',
                  price: 489.99,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Run Scenario 01
            </button>
          </div>
        </div>

        <div className="scenario-card">
          <div>
            <div className="scenario-step">Scenario 02 • Compound Rule Match</div>
            <h3>Trigger Genuine Price Drop ($519.99)</h3>
            <p>
              Restores the clean retail title and drops price to <strong>$519.99</strong> (-13.3%). Matches all predicates and dispatches a Discord webhook embed.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={busy}
              onClick={() =>
                runAndRefresh('gpu-rtx-4070', {
                  title: 'NVIDIA GeForce RTX 4070 Super 12GB',
                  price: 519.99,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Run Scenario 02
            </button>
          </div>
        </div>

        <div className="scenario-card">
          <div>
            <div className="scenario-step">Scenario 03 • Restock Detection</div>
            <h3>Restock Keychron Q1 Pro ($169.00)</h3>
            <p>
              Flips the keyboard from Out of Stock to <strong>In Stock</strong> at <strong>$169.00</strong> (-15.1%), triggering a restock + discount alert.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={busy}
              onClick={() =>
                runAndRefresh('keychron-q1-pro', {
                  title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
                  price: 169.0,
                  inStock: true
                })
              }
            >
              <Play size={13} />
              Run Scenario 03
            </button>
          </div>
        </div>

        <div className="scenario-card">
          <div>
            <div className="scenario-step">Scenario 04 • Fault Tolerance (Sommerville Ch. 14)</div>
            <h3>Simulate HTTP 429 &amp; Exponential Backoff</h3>
            <p>
              Forces the Mock Storefront to return <code>HTTP 429</code> on the first attempt, verifying <code>RateLimiter</code> retry recovery and worker metrics.
            </p>
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() =>
                runAndRefresh('gpu-rtx-4070', {
                  title: 'NVIDIA GeForce RTX 4070 Super 12GB',
                  price: 515.0,
                  inStock: true,
                  simulate429Count: 1
                })
              }
            >
              <Play size={13} />
              Run Scenario 04
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
