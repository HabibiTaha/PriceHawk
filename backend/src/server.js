require('dotenv').config();
const prisma = require('./db');
const { createApp } = require('./app');
const { defaultWorker } = require('./worker/scraperWorker');

const PORT = Number(process.env.PORT || 4000);
const POLL_CRON = process.env.POLL_CRON || '*/1 * * * *';

const app = createApp({ worker: defaultWorker });

const server = app.listen(PORT, () => {
  console.log(`PriceHawk API & Mock Storefront listening on http://localhost:${PORT}`);
  defaultWorker.start(POLL_CRON);
  console.log(`ScraperWorker scheduled with cron "${POLL_CRON}"`);
});

async function shutdown() {
  console.log('Shutting down PriceHawk gracefully...');
  defaultWorker.stop();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
