import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, X } from 'lucide-react';
import { api } from './api/client';
import { Sidebar } from './components/Sidebar';
import { WatchList } from './components/WatchList';
import { WatchInspector } from './components/WatchInspector';
import { AlertLogsPanel } from './components/AlertLogsPanel';
import { DemoSimulator } from './components/DemoSimulator';
import { WatchFormModal } from './components/WatchFormModal';
import { computeDiscountPercent } from './utils/pricing';

const TAB_TITLES = {
  monitors: {
    title: 'Tracked Products',
    sub: 'Monitor retail prices, stock changes, and Discord alert rules.'
  },
  alerts: {
    title: 'Alert History',
    sub: 'Audit log of dispatched Discord alerts and cooldown suppressions.'
  },
  simulator: {
    title: 'Test Storefront',
    sub: 'Simulate price drops, restocks, and excluded listings against the local store.'
  }
};

function watchMatchesMockSlug(watch, slug) {
  try {
    const pathname = new URL(watch.url).pathname.replace(/\/+$/, '');
    return pathname === `/mock-store/products/${slug}`;
  } catch {
    return false;
  }
}

function buildMockProductUrl(slug) {
  if (typeof window === 'undefined') {
    return `http://localhost:4000/mock-store/products/${slug}`;
  }
  const baseOrigin =
    window.location.port === '5173'
      ? `${window.location.protocol}//${window.location.hostname}:4000`
      : window.location.origin;
  return `${baseOrigin}/mock-store/products/${slug}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('monitors');
  const [watches, setWatches] = useState([]);
  const [selectedWatchId, setSelectedWatchId] = useState(null);
  const [selectedWatchDetail, setSelectedWatchDetail] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [hasDefaultWebhook, setHasDefaultWebhook] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('Just now');
  const [modalWatch, setModalWatch] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [busyWatchId, setBusyWatchId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDashboard = useCallback(async () => {
    const [watchesRes, alertsRes, configRes] = await Promise.all([
      api.getWatches(),
      api.getAlerts(),
      api.getAlertConfig().catch(() => ({ hasDefaultWebhook: false }))
    ]);

    const list = watchesRes.watches || [];
    setWatches(list);
    setAlerts(alertsRes.alerts || []);
    setHasDefaultWebhook(Boolean(configRes?.hasDefaultWebhook));
    setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

    setSelectedWatchId((prev) => {
      if (prev && list.some((w) => w.id === prev)) return prev;
      return list[0]?.id ?? null;
    });
  }, []);

  const loadWatchDetail = useCallback(async (id) => {
    if (!id) {
      setSelectedWatchDetail(null);
      return;
    }
    const res = await api.getWatch(id);
    setSelectedWatchDetail(res.watch);
  }, []);

  useEffect(() => {
    loadDashboard().catch((err) => showToast('error', err.message));
  }, [loadDashboard, showToast]);

  useEffect(() => {
    loadWatchDetail(selectedWatchId).catch((err) => showToast('error', err.message));
  }, [selectedWatchId, loadWatchDetail, showToast]);

  useEffect(() => {
    if (modalWatch !== undefined) return undefined;
    const intervalId = setInterval(() => {
      loadDashboard().catch(() => {});
      if (selectedWatchId) {
        loadWatchDetail(selectedWatchId).catch(() => {});
      }
    }, 15000);
    return () => clearInterval(intervalId);
  }, [modalWatch, selectedWatchId, loadDashboard, loadWatchDetail]);

  async function refreshAll(targetId = selectedWatchId) {
    await loadDashboard();
    if (targetId) {
      await loadWatchDetail(targetId);
    }
  }

  async function handleSaveWatch(payload) {
    if (modalWatch?.id) {
      const urlChanged = payload.url.trim() !== modalWatch.url;
      await api.updateWatch(modalWatch.id, payload);
      if (urlChanged) {
        try {
          const { result } = await api.checkWatchNow(modalWatch.id);
          showToast(
            result.error ? 'error' : 'info',
            result.error
              ? `Updated "${payload.productName}", but initial check failed: ${result.error}`
              : `Updated "${payload.productName}" · Price: $${Number(result.snapshot?.price ?? payload.baselinePrice).toFixed(2)}`
          );
        } catch (err) {
          showToast('error', `Updated, but check failed: ${err.message}`);
        }
      } else {
        showToast('info', `Updated "${payload.productName}"`);
      }
      await refreshAll(modalWatch.id);
    } else {
      const res = await api.createWatch(payload);
      const newId = res.watch.id;
      setSelectedWatchId(newId);
      try {
        const { result } = await api.checkWatchNow(newId);
        showToast(
          result.error ? 'error' : 'info',
          result.error
            ? `Added "${payload.productName}", initial check failed: ${result.error}`
            : `Added "${payload.productName}" · Current price: $${Number(result.snapshot?.price ?? payload.baselinePrice).toFixed(2)}`
        );
      } catch (err) {
        showToast('error', `Added "${payload.productName}", initial check failed: ${err.message}`);
      }
      await refreshAll(newId);
    }
  }

  async function handleCheckNow(watchId) {
    setBusyWatchId(watchId);
    try {
      const { result } = await api.checkWatchNow(watchId);
      if (result.error) {
        showToast('error', `Check failed: ${result.error}`);
      } else {
        const evalMsg = result.evaluation?.summary || 'Price updated.';
        showToast('info', `${result.productName}: ${evalMsg}`);
      }
      await refreshAll(watchId);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusyWatchId(null);
    }
  }

  async function handleRunCycle() {
    setBusy(true);
    try {
      const { summary } = await api.runWorkerCycle();
      showToast('info', `Checked ${summary.polledCount ?? 0} active product(s).`);
      await refreshAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(id, status) {
    try {
      await api.toggleWatchStatus(id, status);
      await refreshAll(id);
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteWatch(id);
      showToast('info', 'Product removed from tracking.');
      await loadDashboard();
    } catch (err) {
      showToast('error', err.message);
    }
  }

  async function handleTestWebhook(watch) {
    setBusy(true);
    try {
      const { alertLog } = await api.testDiscordWebhook(
        watch.id,
        watch.rule?.discordWebhookUrl || ''
      );
      showToast('info', alertLog.message);
      await refreshAll(watch.id);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRunScenario(slug, changes, { checkWatch = true } = {}) {
    setBusy(true);
    try {
      await api.updateMockProduct(slug, changes);
      if (!checkWatch) {
        showToast('info', `Updated mock storefront listing "${slug}".`);
        return;
      }

      const matchingWatches = watches.filter((w) => watchMatchesMockSlug(w, slug));
      if (matchingWatches.length === 0) {
        showToast(
          'info',
          `Storefront listing "${slug}" updated. No PriceHawk watch tracks it yet.`
        );
        return;
      }

      const results = [];
      for (const watch of matchingWatches) {
        const { result } = await api.checkWatchNow(watch.id);
        results.push(result);
      }

      const firstError = results.find((r) => r.error);
      if (firstError) {
        showToast('error', `${firstError.productName}: ${firstError.error}`);
      } else {
        const primary = results[0];
        const retryNote =
          primary.rateLimitedCount > 0
            ? `Recovered from ${primary.rateLimitedCount} HTTP 429 limit(s) after ${primary.retries} retry · `
            : '';
        const detail = primary.evaluation?.summary || 'Storefront updated and checked.';
        showToast('info', `${retryNote}${detail}`);
      }
      await refreshAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  function handleQuickTrackMock(mockProduct) {
    const baseline = Number(mockProduct.price);
    const suggestedTarget = Number((baseline * 0.9).toFixed(2));
    const computedDrop = computeDiscountPercent(baseline, suggestedTarget);
    setModalWatch({
      url: buildMockProductUrl(mockProduct.slug),
      productName: mockProduct.title,
      baselinePrice: baseline,
      rule: {
        targetPrice: suggestedTarget > 0 ? suggestedTarget : null,
        minDropPercent: computedDrop === '' ? null : Number(computedDrop),
        negativeKeywordsList: ['Refurbished', 'Open Box', 'Used'],
        requireInStock: true,
        cooldownMinutes: 30
      }
    });
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      await api.resetMockStore();
      await api.runWorkerCycle();
      showToast('info', 'Storefront prices reset to baseline.');
      await refreshAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  const headerInfo = TAB_TITLES[activeTab];

  return (
    <div className="shell">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        watchCount={watches.length}
        alertCount={alerts.length}
        lastUpdatedText={lastUpdated}
      />

      <div className="workspace">
        <header className="header-bar">
          <div className="header-title-group">
            <h1>{headerInfo.title}</h1>
            <div className="header-sub">{headerInfo.sub}</div>
          </div>

          <div className="header-actions">
            <button type="button" className="btn" onClick={handleRunCycle} disabled={busy}>
              <RefreshCw size={14} />
              Refresh All
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setModalWatch(null)}>
              <Plus size={14} />
              Track Product
            </button>
          </div>
        </header>

        <main className="content-area">
          {activeTab === 'monitors' && (
            <div className="monitors-split">
              <WatchList
                watches={watches}
                selectedId={selectedWatchId}
                onSelect={setSelectedWatchId}
              />
              <WatchInspector
                watch={selectedWatchDetail}
                busyWatchId={busyWatchId}
                busy={busy}
                onCheckNow={handleCheckNow}
                onEdit={(w) => setModalWatch(w)}
                onToggleStatus={handleToggleStatus}
                onDelete={handleDelete}
                onTestWebhook={handleTestWebhook}
              />
            </div>
          )}

          {activeTab === 'alerts' && (
            <AlertLogsPanel
              alerts={alerts}
              watches={watches}
              busy={busy}
              onTestWebhook={handleTestWebhook}
            />
          )}

          {activeTab === 'simulator' && (
            <DemoSimulator
              busy={busy}
              watches={watches}
              onRunScenario={handleRunScenario}
              onReset={handleResetDemo}
              onCheckWatch={handleCheckNow}
              onQuickTrack={handleQuickTrackMock}
            />
          )}
        </main>
      </div>

      {modalWatch !== undefined && (
        <WatchFormModal
          initialWatch={modalWatch}
          hasDefaultWebhook={hasDefaultWebhook}
          onClose={() => setModalWatch(undefined)}
          onSave={handleSaveWatch}
        />
      )}

      {toast && (
        <div className={`toast ${toast.type === 'error' ? 'toast-error' : ''}`} role="status">
          <span style={{ flex: 1 }}>{toast.text}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Close notification"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
