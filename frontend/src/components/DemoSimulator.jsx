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
        <div className="inspector-head">
          <div>
            <h2 className="inspector-title">Test Storefront Catalog</h2>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: '2px' }}>
              Adjust sample store listings below to test price drops, restocks, and keyword filtering end to end.
            </div>
          </div>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={resetAndRefresh}>
            <RotateCcw size={13} />
            Reset Prices
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Listing Title</th>
                <th>Current Price</th>
                <th>Availability</th>
                <th>Store Page</th>
              </tr>
            </thead>
            <tbody>
              {mockProducts.map((p) => (
                <tr key={p.slug}>
                  <td style={{ fontWeight: 500 }}>{p.title}</td>
                  <td className="nums">${Number(p.price).toFixed(2)}</td>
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
                    <a
                      href={`http://localhost:4000/mock-store/products/${p.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inspector-sublink"
                      style={{ marginTop: 0 }}
                    >
                      Open page
                      <ExternalLink size={12} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sim-cards">
        <div className="card sim-card">
          <div>
            <h3>Refurbished Listing Filter</h3>
            <p>
              Drops the RTX 4070 Super to <strong>$489.99</strong> while adding{' '}
              <em>Refurbished</em> to the title so the exclusion rule blocks the alert.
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
              Simulate Refurbished Listing
            </button>
          </div>
        </div>

        <div className="card sim-card">
          <div>
            <h3>Flash Price Drop</h3>
            <p>
              Sets the RTX 4070 Super back to a new retail listing at{' '}
              <strong>$519.99</strong>, matching the target rule and sending a Discord embed.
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
              Simulate Price Drop
            </button>
          </div>
        </div>

        <div className="card sim-card">
          <div>
            <h3>Inventory Restock</h3>
            <p>
              Marks the Keychron Q1 Pro keyboard as <strong>In Stock</strong> at{' '}
              <strong>$169.00</strong> to trigger a restock and discount alert.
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
              Simulate Rate Limit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
