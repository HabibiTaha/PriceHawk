const { PrismaClient } = require('@prisma/client');

/**
 * Shared PrismaClient singleton to prevent connection churn across Express routes,
 * the cron worker, and integration tests.
 */
const prisma = new PrismaClient();

module.exports = prisma;
