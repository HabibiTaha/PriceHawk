const express = require('express');
const cors = require('cors');
const { defaultWorker } = require('./worker/scraperWorker');
const { createWatchesRouter } = require('./routes/watches');
const { createAlertsRouter } = require('./routes/alerts');
const { createWorkerRouter } = require('./routes/worker');
const { createMockStoreRouter } = require('./routes/mockStore');

/**
 * Builds and configures the Express application.
 * Exported as a factory so Supertest integration tests can pass isolated worker instances.
 */
function createApp({ worker = defaultWorker } = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'pricehawk-backend', timestamp: new Date().toISOString() });
  });

  app.use('/api/watches', createWatchesRouter(worker));
  app.use('/api/alerts', createAlertsRouter());
  app.use('/api/worker', createWorkerRouter(worker));
  app.use('/mock-store', createMockStoreRouter());

  // Centralized JSON error handler
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error'
    });
  });

  return app;
}

module.exports = {
  createApp
};
