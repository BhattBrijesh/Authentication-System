const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ATTEMPT_KEY = (mobile) => `mpin:attempts:${mobile}`;
const MPIN_MAX = 5;
const ATTEMPT_WINDOW = 30 * 60; // reset attempt counter after 30 min

exports.handleFailedAttempt = async (user) => {
  const r = await global.client;
  const attempts = await r.incr(ATTEMPT_KEY(user.mobile));

  if (attempts === 1) {
    await r.expire(ATTEMPT_KEY(user.mobile), ATTEMPT_WINDOW);
  }

  // ── not yet at max — just return counter, no DB write ─────────────────────
  if (attempts < MPIN_MAX) {
    return {
      locked: false,
      attemptsLeft: MPIN_MAX - attempts,
    };
  }

  // ── hit max — ONE DB write + SMS + fraud flag ──────────────────────────────
  const lockedUntil = new Date(Date.now() + ATTEMPT_WINDOW * 1000);
  const lockoutCount = (user.mpinLockoutCount ?? 0) + 1;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      mpinLockedUntil: lockedUntil,
      mpinLockoutCount: lockoutCount, // track repeated lockouts
      isActive: lockoutCount >= 3 ? false : true, // suspend after 3 lockouts
    },
  });

  // clear Redis counter — DB is now source of truth
  await r.del(ATTEMPT_KEY(user.mobile));

  // notify user via SMS
  await sendSms(
    user.mobile,
    `Your MPIN has been locked due to ${MPIN_MAX} failed attempts. It will unlock at ${lockedUntil.toISOString()}. If this wasn't you, contact support.`
  );

  return {
    locked: true,
    lockedUntil,
    suspended: lockoutCount >= 3,
  };
};

exports.handleSuccessfulAttempt = async (userId, mobile) => {
  const r = await getRedis();

  // clear Redis counter
  await r.del(ATTEMPT_KEY(mobile));

  // reset DB lockout state
  await prisma.user.update({
    where: { id: userId },
    data: {
      mpinLockedUntil: null,
      mpinLockoutCount: 0,
    },
  });
};
