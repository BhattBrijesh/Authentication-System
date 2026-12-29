require('module-alias/register');
require('dotenv/config');

const { PrismaClient } = require('@prisma/client');
const app = require('./app');
const connectRedis = require('@/config/redisServer');

const PORT = process.env.PORT || 3001;

const prisma = new PrismaClient();

async function start() {
  try {
    await prisma.$connect();
    await connectRedis();

    console.log('[auth-service] database connected');
    console.log('[auth-service] redis connected');

    app.listen(PORT, () => {
      console.log(`[auth-service] listening on :${PORT}`);
    });
  } catch (error) {
    console.error('[auth-service] startup failed:', error);
    process.exit(1);
  }
}

start();

module.exports = app;
