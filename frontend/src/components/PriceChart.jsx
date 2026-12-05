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

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler);

export function PriceChart({ watch }) {
  const snapshots = [...(watch?.snapshots || [])].sort(
    (a, b) => new Date(a.capturedAt) - new Date(b.capturedAt)
  );

  if (snapshots.length === 0) {
    return (
      <div
        className="chart-container"
        style={{ display: 'grid', placeItems: 'center', color: 'var(--ink-muted)' }}
      >
        No price snapshots recorded yet. Click Check Now to capture the first reading.
      </div>
    );
  }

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
      label: 'Observed Price',
      data: snapshots.map((s) => s.price),
      borderColor: '#111827',
      backgroundColor: 'rgba(17, 24, 39, 0.06)',
      fill: true,
      tension: 0.22,
      borderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointBackgroundColor: snapshots.map((s) => (s.inStock ? '#059669' : '#dc2626'))
    }
  ];

  if (targetPrice != null) {
    datasets.push({
      label: `Target Ceiling ($${Number(targetPrice).toFixed(2)})`,
      data: snapshots.map(() => targetPrice),
      borderColor: '#dc2626',
      borderDash: [5, 5],
      pointRadius: 0,
      borderWidth: 1.5
    });
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        align: 'end',
        labels: {
          color: '#4b5563',
          boxWidth: 12,
          usePointStyle: true,
          font: { family: 'Inter, sans-serif', size: 11 }
        }
      },
      tooltip: {
        backgroundColor: '#111827',
        titleFont: { family: 'Inter, sans-serif', size: 12 },
        bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
        padding: 10,
        callbacks: {
          afterBody: (items) => {
            const idx = items[0]?.dataIndex;
            const snap = snapshots[idx];
            if (!snap) return '';
            return [
              `Stock: ${snap.inStock ? 'In Stock' : 'Out of Stock'}`,
              `Title: ${snap.title}`
            ];
          }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: '#71717a', maxRotation: 0, autoSkipPadding: 18, font: { size: 11 } },
        grid: { display: false }
      },
      y: {
        ticks: {
          color: '#71717a',
          font: { family: 'JetBrains Mono, monospace', size: 11 },
          callback: (val) => `$${val}`
        },
        grid: { color: '#f1f5f9' }
      }
    }
  };

  return (
    <div className="chart-container">
      <Line data={{ labels, datasets }} options={options} />
    </div>
  );
}
