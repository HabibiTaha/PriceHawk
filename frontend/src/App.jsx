import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, X } from 'lucide-react';
import { api } from './api/client';
import { Sidebar } from './components/Sidebar';
import { WatchList } from './components/WatchList';
import { WatchInspector } from './components/WatchInspector';
import { AlertLogsPanel } from './components/AlertLogsPanel';
import { DemoSimulator } from './components/DemoSimulator';
import { WorkerHealthView } from './components/WorkerHealthView';
import { WatchFormModal } from './components/WatchFormModal';

const TAB_TITLES = {
  monitors: 'Product Monitors',
  alerts: 'Alert Activity',
  simulator: 'Demo & Resilience Lab',
  worker: 'Worker Health'
};

export default function App() {
  const [activeTab, setActiveTab] = useState('monitors');
  const [watches, setWatches] = useState([]);
  const [selectedWatchId, setSelectedWatchId] = useState(null);
  const [selectedWatchDetail, setSelectedWatchDetail] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [worker, setWorker] = useState(null);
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
    const [watchesRes, alertsRes, workerRes] = await Promise.all([
      api.getWatches(),
      api.getAlerts(),
      api.getWorkerHealth()
    ]);

    const list = watchesRes.watches || [];
    setWatches(list);
    setAlerts(alertsRes.alerts || []);
    setWorker(workerRes.worker || null);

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
    if (selectedWatchId) {
      loadWatchDetail(selectedWatchId).catch((err) => showToast('error', err.message));
    }
  }, [selectedWatchId, loadWatchDetail, showToast]);

  async function refreshAll(targetId = selectedWatchId) {
    await loadDashboard();
    if (targetId) {
      await loadWatchDetail(targetId);
    }
  }

  async function handleSaveWatch(payload) {
    if (modalWatch) {
      await api.updateWatch(modalWatch.id, payload);
      showToast('info', `Updated "${payload.productName}"`);
      await refreshAll(modalWatch.id);
    } else {
      const res = await api.createWatch(payload);
      setSelectedWatchId(res.watch.id);
      showToast('info', `Created watch for "${payload.productName}"`);
      await refreshAll(res.watch.id);
    }
  }

  async function handleCheckNow(watchId) {
    setBusyWatchId(watchId);
    try {
      const { result } = await api.checkWatchNow(watchId);
      if (result.error) {
        showToast('error', `Poll failed: ${result.error}`);
      } else {
        const evalMsg = result.evaluation?.summary || 'Snapshot recorded.';
        const alertTag = result.alertLog ? ` · Alert ${result.alertLog.status}` : '';
        showToast('info', `${result.productName}: ${evalMsg}${alertTag}`);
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
      showToast(
        'info',
        `Polled ${summary.polledCount ?? 0} active watch(es) in ${summary.durationMs ?? 0}ms`
      );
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
      showToast('info', 'Watch removed.');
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
      showToast('info', `[${alertLog.status}] ${alertLog.message}`);
      await refreshAll(watch.id);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRunScenario(slug, changes) {
    setBusy(true);
    try {
      await api.updateMockProduct(slug, changes);
      const { summary } = await api.runWorkerCycle();
      const targetResult = (summary.results || []).find((r) =>
        r.productName?.toLowerCase().includes(slug.includes('gpu') ? '4070' : 'keychron')
      );
      const detail = targetResult?.evaluation?.summary || 'Poll cycle completed.';
      const alertStatus = targetResult?.alertLog ? ` · Alert ${targetResult.alertLog.status}` : '';
      showToast('info', `${detail}${alertStatus}`);
      await refreshAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      await api.resetMockStore();
      await api.runWorkerCycle();
      showToast('info', 'Mock storefront reset to baseline prices.');
      await refreshAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setBusy(false);
    }
  }

  const activeCount = watches.filter((w) => w.status === 'ACTIVE').length;

  return (
    <div className="shell">
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        watchCount={watches.length}
        alertCount={alerts.length}
        worker={worker}
        busy={busy}
        onRunCycle={handleRunCycle}
      />

      <div className="workspace">
        <header className="header-bar">
          <div className="header-title-group">
            <h1>{TAB_TITLES[activeTab]}</h1>
            <div className="header-meta">
              <span>{activeCount} active</span>
              <span>•</span>
              <span>{alerts.length} alert events</span>
              <span>•</span>
              <span className="mono">{worker?.totalRetries ?? 0} retries</span>
            </div>
          </div>

          <div className="header-actions">
            <button type="button" className="btn" onClick={handleRunCycle} disabled={busy}>
              <RefreshCw size={14} />
              Check All
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setModalWatch(null)}>
              <Plus size={14} />
              Add Watch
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
              onRunScenario={handleRunScenario}
              onReset={handleResetDemo}
            />
          )}

          {activeTab === 'worker' && (
            <WorkerHealthView worker={worker} busy={busy} onRunCycle={handleRunCycle} />
          )}
        </main>
      </div>

      {modalWatch !== undefined && (
        <WatchFormModal
          initialWatch={modalWatch}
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
