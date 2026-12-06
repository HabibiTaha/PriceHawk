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
        className="chart-canvas-wrap"
        style={{ display: 'grid', placeItems: 'center', color: 'var(--ink-muted)' }}
      >
        No price history recorded yet. Click Check Price to capture the first reading.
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
      label: 'Price',
      data: snapshots.map((s) => s.price),
      borderColor: '#2563eb',
      backgroundColor: (context) => {
        const { ctx, chartArea } = context.chart;
        if (!chartArea) return 'rgba(37, 99, 235, 0.08)';
        const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        gradient.addColorStop(0, 'rgba(37, 99, 235, 0.14)');
        gradient.addColorStop(1, 'rgba(37, 99, 235, 0.0)');
        return gradient;
      },
      fill: true,
      tension: 0.28,
      borderWidth: 2,
      pointRadius: 0,
      pointHoverRadius: 5,
      pointHoverBackgroundColor: '#2563eb',
      pointHoverBorderColor: '#ffffff',
      pointHoverBorderWidth: 2
    }
  ];

  if (targetPrice != null) {
    datasets.push({
      label: `Target ($${Number(targetPrice).toFixed(2)})`,
      data: snapshots.map(() => targetPrice),
      borderColor: '#ef4444',
      borderDash: [4, 4],
      pointRadius: 0,
      pointHoverRadius: 0,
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
          color: '#64748b',
          boxWidth: 12,
          usePointStyle: true,
          font: { family: 'Inter, sans-serif', size: 12 }
        }
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { family: 'Inter, sans-serif', size: 12, weight: '600' },
        bodyFont: { family: 'Inter, sans-serif', size: 12 },
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => {
            if (ctx.datasetIndex === 1) return ` Target: $${Number(ctx.parsed.y).toFixed(2)}`;
            return ` Price: $${Number(ctx.parsed.y).toFixed(2)}`;
          },
          afterBody: (items) => {
            const idx = items[0]?.dataIndex;
            const snap = snapshots[idx];
            if (!snap) return [];
            return [
              ` Availability: ${snap.inStock ? 'In stock' : 'Out of stock'}`
            ];
          }
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: '#64748b',
          maxRotation: 0,
          autoSkipPadding: 24,
          font: { family: 'Inter, sans-serif', size: 11 }
        },
        grid: { display: false }
      },
      y: {
        ticks: {
          color: '#64748b',
          font: { family: 'Inter, sans-serif', size: 11 },
          callback: (val) => `$${val}`
        },
        grid: { color: '#f1f5f9' }
      }
    }
  };

  return (
    <div className="chart-canvas-wrap">
      <Line data={{ labels, datasets }} options={options} />
    </div>
  );
}
