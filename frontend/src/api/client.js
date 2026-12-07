async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getWatches: () => request('/api/watches'),
  getWatch: (id) => request(`/api/watches/${id}`),
  createWatch: (payload) =>
    request('/api/watches', { method: 'POST', body: JSON.stringify(payload) }),
  updateWatch: (id, payload) =>
    request(`/api/watches/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleWatchStatus: (id, status) =>
    request(`/api/watches/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  checkWatchNow: (id) =>
    request(`/api/watches/${id}/check`, { method: 'POST' }),
  deleteWatch: (id) =>
    request(`/api/watches/${id}`, { method: 'DELETE' }),

  getAlerts: () => request('/api/alerts'),
  getAlertConfig: () => request('/api/alerts/config'),
  testDiscordWebhook: (watchId, webhookUrl) =>
    request('/api/alerts/test', {
      method: 'POST',
      body: JSON.stringify({ watchId, webhookUrl })
    }),
  resetCooldowns: (watchIds = []) =>
    request('/api/alerts/reset-cooldowns', {
      method: 'POST',
      body: JSON.stringify({ watchIds })
    }),

  getWorkerHealth: () => request('/api/worker/health'),
  runWorkerCycle: () => request('/api/worker/run', { method: 'POST' }),

  getMockProducts: () => request('/mock-store/api/products'),
  createMockProduct: (payload) =>
    request('/mock-store/api/products', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateMockProduct: (slug, payload) =>
    request(`/mock-store/api/products/${slug}`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  deleteMockProduct: (slug) =>
    request(`/mock-store/api/products/${slug}`, { method: 'DELETE' }),
  resetMockStore: () =>
    request('/mock-store/api/reset', { method: 'POST' })
};
