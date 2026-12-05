import { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import { WorkerHealthBar } from './components/WorkerHealthBar';
import { WatchList } from './components/WatchList';
import { PriceChart } from './components/PriceChart';
import { AlertLogsPanel } from './components/AlertLogsPanel';
import { DemoSimulator } from './components/DemoSimulator';
import { WatchFormModal } from './components/WatchFormModal';

export default function App() {
  const [watches, setWatches] = useState([]);
  const [selectedWatchId, setSelectedWatchId] = useState(null);
  const [selectedWatchDetail, setSelectedWatchDetail] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [worker, setWorker] = useState(null);
  const [modalWatch, setModalWatch] = useState(undefined); // undefined = closed, null = new, obj = edit
  const [busy, setBusy] = useState(false);
  const [busyWatchId, setBusyWatchId] = useState(null);
  const [notice, setNotice] = useState(null);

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
    loadDashboard().catch((err) => setNotice({ type: 'error', text: err.message }));
  }, [loadDashboard]);

  useEffect(() => {
    if (selectedWatchId) {
      loadWatchDetail(selectedWatchId).catch((err) =>
        setNotice({ type: 'error', text: err.message })
      );
    }
  }, [selectedWatchId, loadWatchDetail]);

  async function refreshAll(targetId = selectedWatchId) {
    await loadDashboard();
    if (targetId) {
      await loadWatchDetail(targetId);
    }
  }

  async function handleSaveWatch(payload) {
    if (modalWatch) {
      await api.updateWatch(modalWatch.id, payload);
      setNotice({ type: 'info', text: `Updated "${payload.productName}" and its rule.` });
      await refreshAll(modalWatch.id);
    } else {
      const res = await api.createWatch(payload);
      setSelectedWatchId(res.watch.id);
      setNotice({ type: 'info', text: `Added watch for "${payload.productName}".` });
      await refreshAll(res.watch.id);
    }
  }

  async function handleCheckNow(watchId) {
    setBusyWatchId(watchId);
    try {
      const { result } = await api.checkWatchNow(watchId);
      if (result.error) {
        setNotice({ type: 'error', text: `Poll error: ${result.error}` });
      } else {
        const evalMsg = result.evaluation?.summary || 'Snapshot recorded.';
        const alertTag = result.alertLog ? ` [Alert: ${result.alertLog.status}]` : '';
        setNotice({ type: 'info', text: `${result.productName}: ${evalMsg}${alertTag}` });
      }
      await refreshAll(watchId);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusyWatchId(null);
    }
  }

  async function handleRunCycle() {
    setBusy(true);
    try {
      const { summary } = await api.runWorkerCycle();
      setNotice({
        type: 'info',
        text: `Poll cycle finished: ${summary.polledCount ?? 0} watch(es) checked in ${summary.durationMs ?? 0}ms.`
      });
      await refreshAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(id, status) {
    try {
      await api.toggleWatchStatus(id, status);
      await refreshAll(id);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteWatch(id);
      setNotice({ type: 'info', text: 'Watch deleted.' });
      await loadDashboard();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  async function handleTestWebhook(watch) {
    setBusy(true);
    try {
      const { alertLog } = await api.testDiscordWebhook(
        watch.id,
        watch.rule?.discordWebhookUrl || ''
      );
      setNotice({ type: 'info', text: `[${alertLog.status}] ${alertLog.message}` });
      await refreshAll(watch.id);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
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
      const alertStatus = targetResult?.alertLog ? ` → Alert: ${targetResult.alertLog.status}` : '';
      setNotice({ type: 'info', text: `Demo Scenario: ${detail}${alertStatus}` });
      await refreshAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetDemo() {
    setBusy(true);
    try {
      await api.resetMockStore();
      await api.runWorkerCycle();
      setNotice({ type: 'info', text: 'Mock storefront reset to baseline prices and polled.' });
      await refreshAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app-shell">
      <WorkerHealthBar
        worker={worker}
        watches={watches}
        alerts={alerts}
        busy={busy}
        onRunCycle={handleRunCycle}
        onAddWatch={() => setModalWatch(null)}
      />

      {notice && (
        <div className={`banner ${notice.type === 'error' ? 'banner-error' : ''}`}>
          <span>{notice.text}</span>
          <button type="button" className="btn btn-sm" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      <main className="main-grid">
        <WatchList
          watches={watches}
          selectedId={selectedWatchId}
          busyWatchId={busyWatchId}
          onSelect={setSelectedWatchId}
          onEdit={(w) => setModalWatch(w)}
          onToggleStatus={handleToggleStatus}
          onCheckNow={handleCheckNow}
          onDelete={handleDelete}
        />
        <PriceChart watch={selectedWatchDetail} />
      </main>

      <section className="bottom-grid">
        <AlertLogsPanel
          alerts={alerts}
          selectedWatch={selectedWatchDetail || watches[0]}
          busy={busy}
          onTestWebhook={handleTestWebhook}
        />
        <DemoSimulator
          busy={busy}
          onRunScenario={handleRunScenario}
          onReset={handleResetDemo}
        />
      </section>

      {modalWatch !== undefined && (
        <WatchFormModal
          initialWatch={modalWatch}
          onClose={() => setModalWatch(undefined)}
          onSave={handleSaveWatch}
        />
      )}
    </div>
  );
}
