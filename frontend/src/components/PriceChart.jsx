import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { TrendingDown } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

export function PriceChart({ watch }) {
  if (!watch) {
    return (
      <section className="panel">
        <h2 className="panel-title">
          <TrendingDown size={18} />
          Price History Analytics
        </h2>
        <p style={{ color: 'var(--text-muted)' }}>Select a watch to view price snapshots.</p>
      </section>
    );
  }

  const snapshots = [...(watch.snapshots || [])].sort(
    (a, b) => new Date(a.capturedAt) - new Date(b.capturedAt)
  );

  const labels = snapshots.map((s) =>
    new Date(s.capturedAt).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  );

  const targetPrice = watch.rule?.targetPrice;
  const datasets = [
    {
      label: 'Tracked Price ($)',
      data: snapshots.map((s) => s.price),
      borderColor: '#38bdf8',
      backgroundColor: 'rgba(56, 189, 248, 0.14)',
      fill: true,
      tension: 0.25,
      pointRadius: 4,
      pointBackgroundColor: snapshots.map((s) => (s.inStock ? '#10b981' : '#ef4444'))
    }
  ];

  if (targetPrice != null) {
    datasets.push({
      label: `Target Ceiling ($${Number(targetPrice).toFixed(2)})`,
      data: snapshots.map(() => targetPrice),
      borderColor: '#ef4444',
      borderDash: [6, 6],
      pointRadius: 0,
      borderWidth: 2
    });
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#cbd5e1' } }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', maxRotation: 25 },
        grid: { color: 'rgba(148, 163, 184, 0.1)' }
      },
      y: {
        ticks: {
          color: '#94a3b8',
          callback: (val) => `$${val}`
        },
        grid: { color: 'rgba(148, 163, 184, 0.1)' }
      }
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">
            <TrendingDown size={18} />
            Price History — {watch.productName}
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Green points = In Stock • Red points = Out of Stock • {snapshots.length} snapshots
          </p>
        </div>
      </div>

      <div className="chart-box">
        {snapshots.length > 0 ? (
          <Line data={{ labels, datasets }} options={options} />
        ) : (
          <p style={{ color: 'var(--text-muted)' }}>
            No snapshots yet. Click <strong>Check Now</strong> to record the first data point.
          </p>
        )}
      </div>
    </section>
  );
}
