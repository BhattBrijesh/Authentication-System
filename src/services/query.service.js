const { PrismaClient } = require('@prisma/client');
let prisma = new PrismaClient();
const MPIN_HISTORY_LIMIT = 3;

function setPrismaClient(client) {
  prisma = client;
}

function getPrisma() {
  return prisma;
}

async function rotateMpin(userId, { previousMpinHash, newMpinHash, mpinExpiresAt }) {
  const updatedUser = await prisma.$transaction(async (tx) => {
    if (previousMpinHash) {
      await tx.mpinHistory.create({
        data: { userId, mpinHash: previousMpinHash },
      });
    }

    const user = await tx.user.update({
      where: { id: userId },
      data: {
        mpinHash: newMpinHash,
        mpinSetAt: new Date(),
        mpinExpiresAt,
        mpinFailedAttempts: 0,
        mpinLockedUntil: null,
      },
    });

    await tx.authToken.updateMany({
      where: { userId, revoked: false },
      data: {
        revoked: true,
        revokedAt: new Date(),
        revokedReason: 'MPIN changed',
      },
    });

    return user;
  });

  // Best-effort trim of history beyond the retention window — not part of
  // the transaction since it's non-critical cleanup, not correctness.
  // Keep exactly (MPIN_HISTORY_LIMIT - 1) rows, matching what
  // assertMpinNotReused actually reads via getRecentMpinHashes.
  const staleRows = await prisma.mpinHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    skip: MPIN_HISTORY_LIMIT - 1,
    select: { id: true },
  });

  if (staleRows.length) {
    await prisma.mpinHistory.deleteMany({
      where: { id: { in: staleRows.map((row) => row.id) } },
    });
  }

  return updatedUser;
}

/**
 * Generic findFirst — one function for any Prisma model, so you don't
 * need userService.findUserByX / findInstitutionByY duplicated per model.
 *
 * @param {string} table   - Prisma model name, e.g. "user", "institution"
 * @param {object} where   - Prisma where-clause object, e.g. { mobileNumber }
 * @param {object} [options] - any other findFirst options: select, include, orderBy
 */

async function findFirst(table, where, options = {}, client = prisma) {
  const model = client[table];
  if (!model || typeof model.findFirst !== 'function') {
    throw new Error(`findFirst: unknown table ${table}`);
  }
  return await model.findFirst({ where, ...options });
}

async function findAll(table, where, options = {}, client = prisma) {
  const model = client[table];
  if (!model || typeof model.findFirst !== 'function') {
    throw new Error(`findFirst: unknown table ${table}`);
  }
  return await model.findMany({ where, ...options });
}

async function create(table, data, options = {}, client = prisma) {
  const model = client[table];
  if (!model || typeof model.create !== 'function') {
    throw new Error(`create: unknown table ${table}`);
  }
  return await model.create({ data: data, ...options });
}

async function update(table, where, data, options = {}, client = prisma) {
  const model = client[table];
  if (!model || typeof model.update !== 'function') {
    throw new Error(`update: unknown table ${table}`);
  }
  return await model.update({ where, data: data, ...options });
}

async function updateMany(table, where, data, options = {}, client = prisma) {
  const model = client[table];
  if (!model || typeof model.updateMany !== 'function') {
    throw new Error(`updateMany: unknown table ${table}`);
  }
  return model.updateMany({ where, data, ...options });
}

module.exports = {
  findFirst,
  findAll,
  create,
  update,
  updateMany,
  rotateMpin,
  setPrismaClient,
  getPrisma,
};
