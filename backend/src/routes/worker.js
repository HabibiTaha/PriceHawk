const express = require('express');

/**
 * Creates the /api/worker router for inspecting scraper health and running manual poll cycles.
 */
function createWorkerRouter(worker) {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ worker: worker.getHealth() });
  });

  router.post('/run', async (_req, res, next) => {
    try {
      const summary = await worker.runCycle();
      res.json({ summary, worker: worker.getHealth() });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = {
  createWorkerRouter
};
