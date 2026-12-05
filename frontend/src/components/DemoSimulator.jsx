import { FlaskConical, RotateCcw } from 'lucide-react';

export function DemoSimulator({ busy, onRunScenario, onReset }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">
          <FlaskConical size={18} />
          Live Demo Simulator (Mock Store)
        </h2>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={onReset}>
          <RotateCcw size={13} />
          Reset Prices
        </button>
      </div>

      <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        Mutates the local Mock Storefront HTML/JSON-LD page and immediately polls active watches so you can verify rule filtering, Discord embeds, cooldowns, and HTTP 429 recovery live.
      </p>

      <div className="sim-grid">
        <button
          type="button"
          className="btn btn-warning"
          disabled={busy}
          onClick={() =>
            onRunScenario('gpu-rtx-4070', {
              title: 'NVIDIA GeForce RTX 4070 Super 12GB (Refurbished)',
              price: 489.99,
              inStock: true
            })
          }
        >
          1. &quot;Refurbished&quot; Trap ($489.99)
        </button>

        <button
          type="button"
          className="btn btn-success"
          disabled={busy}
          onClick={() =>
            onRunScenario('gpu-rtx-4070', {
              title: 'NVIDIA GeForce RTX 4070 Super 12GB',
              price: 519.99,
              inStock: true
            })
          }
        >
          2. Genuine Drop ($519.99)
        </button>

        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() =>
            onRunScenario('keychron-q1-pro', {
              title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
              price: 169.0,
              inStock: true
            })
          }
        >
          3. Restock + Drop ($169.00)
        </button>

        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() =>
            onRunScenario('gpu-rtx-4070', {
              title: 'NVIDIA GeForce RTX 4070 Super 12GB',
              price: 515.0,
              inStock: true,
              simulate429Count: 1
            })
          }
        >
          4. HTTP 429 + Backoff Recovery
        </button>
      </div>
    </section>
  );
}
