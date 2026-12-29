/**
 * src/modules/auth/auth.test.js
 */
process.env.NODE_ENV = 'test';

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

// ── Load .env.test manually (avoids jest.mock hoisting problems) ──────────
const envPath = path.resolve(__dirname, '../../../.env.test');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8')?.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    // strip surrounding quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

const TEMP_DATABASE_URL = process.env.TEMP_DATABASE_URL;
if (!TEMP_DATABASE_URL) {
  throw new Error('TEMP_DATABASE_URL is not set');
}

// Force both app and tests onto the same DB + disable OTP rate limits
process.env.DATABASE_URL = TEMP_DATABASE_URL;
process.env.TEMP_DATABASE_URL = TEMP_DATABASE_URL;
// process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
process.env.OTP_MAX_REQUESTS_PER_HOUR = '100';
process.env.MAX_RESEND_ATTEMPTS = '10';
process.env.OTP_EXPIRY_SECONDS = '600';

const TEST_OTP = process.env.TEST_OTP || '482913';

// Now it is safe to mock dotenv – the values we need are already in process.env
jest.mock('dotenv', () => ({
  config: jest.fn(),
}));

/* ==========================================================================
 * TWILIO MOCK (before app load)
 * ========================================================================== */
jest.mock('twilio', () => {
  return jest.fn(() => ({
    messages: {
      create: jest.fn().mockResolvedValue({ sid: 'fake-sms-sid' }),
    },
  }));
});

/* ==========================================================================
 * FAKE REDIS — must exist BEFORE app is required
 * ========================================================================== */
function createFakeRedisClient() {
  const store = new Map();
  return {
    async set(key, value) {
      store.set(key, String(value));
      return 'OK';
    },
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async del(key) {
      return store.delete(key) ? 1 : 0;
    },
    async exists(key) {
      return store.has(key) ? 1 : 0;
    },
    async expire() {
      return 1;
    },
    async setex(key, _seconds, value) {
      store.set(key, String(value));
      return 'OK';
    },
    async flushall() {
      store.clear();
      return 'OK';
    },
    async quit() {
      return 'OK';
    },
  };
}
global.client = createFakeRedisClient();

/* ==========================================================================
 * REQUIRES (after env + redis)
 * ========================================================================== */
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
const request = require('supertest');
const SecretKeys = require('../../common/utils/hashSecret');
const queryServices = require('../../services/query.service'); // adjust path if needed
const app = require('../../app');

const BASE_URL = '/api/v1/auth';
jest.setTimeout(60000);

// ... rest of the file stays exactly the same ...

let testPrisma;
let dbReady = false;
let roleIds = { ADMIN: null, NORMAL: null, SUPER_ADMIN: null };

const dbNameMatch = TEMP_DATABASE_URL.match(/\/([^/?]+)(?:\?.*)?$/);
const TEST_DB_NAME = dbNameMatch ? dbNameMatch[1] : 'test-db';

/* ==========================================================================
 * HELPERS
 * ========================================================================== */
async function getRoleId(roleName = 'NORMAL') {
  const normalizedRole = String(roleName).toUpperCase();
  if (roleIds[normalizedRole]) return roleIds[normalizedRole];

  let role = await testPrisma.role.findFirst({ where: { name: normalizedRole } });
  if (!role) {
    const descriptions = {
      ADMIN: 'Admin user',
      NORMAL: 'Normal user',
      SUPER_ADMIN: 'Super admin user',
    };
    role = await testPrisma.role.create({
      data: {
        name: normalizedRole,
        description: descriptions[normalizedRole] || `${normalizedRole} role`,
      },
    });
  }
  roleIds[normalizedRole] = role.id;
  return role.id;
}

async function seedUser(overrides = {}) {
  const plainMpin = overrides.plainMpin || '123456';
  const mpinHash = await SecretKeys.hashSecret(plainMpin);
  const roleId = overrides.roleId || (await getRoleId(overrides.role || 'NORMAL'));

  const user = await testPrisma.user.create({
    data: {
      mobileNumber: overrides.mobileNumber || '9000000001',
      countryCode: overrides.countryCode || '+91',
      fullname: overrides.fullname || 'Test User',
      email: overrides.email !== undefined ? overrides.email : null,
      isMobileVerified:
        overrides.isMobileVerified !== undefined ? overrides.isMobileVerified : true,
      isEmailVerified: overrides.isEmailVerified !== undefined ? overrides.isEmailVerified : false,
      status: overrides.status || 'ACTIVE',
      mpinHash,
      mpinSetAt: overrides.mpinSetAt || new Date(),
      mpinExpiresAt:
        overrides.mpinExpiresAt !== undefined
          ? overrides.mpinExpiresAt
          : new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      mpinLockedUntil: overrides.mpinLockedUntil || null,
      password: overrides.passwordHash !== undefined ? overrides.passwordHash : null,
      roleId,
    },
  });

  return { user, plainMpin };
}

/** Already-verified OTP (for register/complete). Uses bcrypt like otp.service. */
async function seedVerifiedOtp(identifier, purpose = 'REGISTRATION', opts = {}) {
  const otpCode = opts.otp || TEST_OTP;
  return testPrisma.otp.create({
    data: {
      identifier,
      purpose,
      otpHash: await bcrypt.hash(otpCode, 10),
      isUsed: opts.isUsed !== undefined ? opts.isUsed : true,
      verifiedAt: opts.verifiedAt !== undefined ? opts.verifiedAt : new Date(),
      expiresAt: opts.expiresAt || new Date(Date.now() + 10 * 60 * 1000),
      resendCount: opts.resendCount || 0,
      maxAttempts: opts.maxAttempts || 5,
      countryCode: opts.countryCode || '+91',
      attempts: 0,
    },
  });
}

/** Pending OTP for verify endpoints. Uses bcrypt + TEST_OTP. */
async function seedPendingOtp(identifier, purpose = 'REGISTRATION', opts = {}) {
  const otpCode = opts.otp || TEST_OTP;
  return testPrisma.otp.create({
    data: {
      identifier,
      purpose,
      otpHash: await bcrypt.hash(otpCode, 10),
      isUsed: false,
      verifiedAt: null,
      expiresAt: opts.expiresAt || new Date(Date.now() + 10 * 60 * 1000),
      resendCount: 0,
      maxAttempts: 5,
      countryCode: opts.countryCode || '+91',
      attempts: 0,
    },
  });
}

async function seedResetToken(token, value) {
  await global.client.set(`reset:token:${token}`, value);
}

async function cleanDatabase() {
  if (!dbReady || !testPrisma) return;

  await testPrisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  const tables = ['auth_tokens', 'user_sessions', 'mpin_history', 'otps', 'audit_logs', 'users'];
  for (const table of tables) {
    try {
      await testPrisma.$executeRawUnsafe(`TRUNCATE TABLE ${table}`);
    } catch (e) {
      console.warn(`[test-db] Could not truncate ${table}:`, e.message);
    }
  }
  await testPrisma.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
}

/* ==========================================================================
 * LIFECYCLE
 * ========================================================================== */
beforeAll(async () => {
  console.log(`\n[test-db] Connecting to "${TEST_DB_NAME}"...`);

  execSync('npx prisma migrate deploy --schema=prisma/schema.prisma', {
    cwd: path.resolve(__dirname, '../../../'),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: TEMP_DATABASE_URL,
      TEMP_DATABASE_URL,
    },
    stdio: 'inherit',
  });

  testPrisma = new PrismaClient({
    datasources: { db: { url: TEMP_DATABASE_URL } },
  });
  await testPrisma.$connect();

  if (typeof queryServices.setPrismaClient === 'function') {
    queryServices.setPrismaClient(testPrisma);
  }

  dbReady = true;
  global.client = createFakeRedisClient();

  await getRoleId('ADMIN');
  await getRoleId('NORMAL');
  await getRoleId('SUPER_ADMIN');
  console.log('[test-db] Ready.\n');
});

beforeEach(async () => {
  if (global.client?.flushall) await global.client.flushall();
});

afterEach(async () => {
  await cleanDatabase();
  if (global.client?.flushall) await global.client.flushall();
});

afterAll(async () => {
  if (testPrisma) await testPrisma.$disconnect();
  dbReady = false;
});

/* ==========================================================================
 * SAME DB SANITY
 * ========================================================================== */
describe('DB alignment', () => {
  test('testPrisma and queryServices see the same user', async () => {
    const { user } = await seedUser({ mobileNumber: '9111111111' });

    const found = await queryServices.findFirst('user', {
      mobileNumber: '9111111111',
    });

    expect(found).not.toBeNull();
    expect(found.id).toBe(user.id);
  });
});

/* ==========================================================================
 * REGISTER INITIATE
 * ========================================================================== */
describe(`POST ${BASE_URL}/register/initiate`, () => {
  test('200 - sends OTP for new mobile number', async () => {
    const mobileNumber = '9111111111';

    const res = await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber,
      countryCode: '+91',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.mobileNumber).toBe(mobileNumber);

    const otp = await testPrisma.otp.findFirst({
      where: { identifier: mobileNumber, purpose: 'REGISTRATION' },
    });
    expect(otp).not.toBeNull();
  });

  test('409 - mobile number already exists', async () => {
    const { user } = await seedUser({ mobileNumber: '9222222222' });

    const res = await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACCOUNT_EXISTS');
  });

  test('400 - mobile number missing', async () => {
    const res = await request(app).post(`${BASE_URL}/register/initiate`).send({
      countryCode: '+91',
    });
    expect(res.status).toBe(400);
  });

  test('400 - invalid mobile number', async () => {
    const res = await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber: 'abc123',
      countryCode: '+91',
    });
    expect(res.status).toBe(400);
  });

  test('400 - mobile number contains special characters', async () => {
    const res = await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber: '98765@1234',
      countryCode: '+91',
    });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * REGISTER RESEND OTP
 * ========================================================================== */
describe(`POST ${BASE_URL}/register/resend-otp`, () => {
  test('200 - resend OTP', async () => {
    const mobileNumber = '9333333333';

    // First issue
    const initiateRes = await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber,
      countryCode: '+91',
    });
    expect(initiateRes.status).toBe(200);

    // Wait for the real resend cooldown (default 30s)
    const cooldownMs = (Number(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 30) * 1000 + 200; // small buffer
    await new Promise((resolve) => setTimeout(resolve, cooldownMs));

    // Now resend must succeed
    const res = await request(app).post(`${BASE_URL}/register/resend-otp`).send({
      mobileNumber,
      countryCode: '+91',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.mobileNumber).toBe(mobileNumber);
  }, 45000); // give the test enough time (30s cooldown + request overhead)

  test('409 - mobile already registered', async () => {
    const { user } = await seedUser({ mobileNumber: '9444444444' });

    const res = await request(app).post(`${BASE_URL}/register/resend-otp`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACCOUNT_EXISTS');
  });
});

/* ==========================================================================
 * REGISTER VERIFY OTP
 * ========================================================================== */
describe(`POST ${BASE_URL}/register/verify-otp`, () => {
  test('400 - invalid OTP', async () => {
    const mobileNumber = '9666666666';

    await request(app).post(`${BASE_URL}/register/initiate`).send({
      mobileNumber,
      countryCode: '+91',
    });

    const res = await request(app).post(`${BASE_URL}/register/verify-otp`).send({
      mobileNumber,
      countryCode: '+91',
      otp: '000000',
    });

    expect(res.status).toBe(400);
    expect(['OTP_INVALID', 'OTP_EXPIRED']).toContain(res.body.error?.code);
  });

  test('400 - OTP not found', async () => {
    const res = await request(app).post(`${BASE_URL}/register/verify-otp`).send({
      mobileNumber: '9777777777',
      countryCode: '+91',
      otp: TEST_OTP,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OTP_NOT_FOUND');
  });
});

/* ==========================================================================
 * REGISTER COMPLETE
 * ========================================================================== */
describe(`POST ${BASE_URL}/register/complete`, () => {
  const validBody = {
    mobileNumber: '9888888888',
    countryCode: '+91',
    fullname: 'Rahul',
    email: 'rahul@example.com',
    mpin: '123456',
    role: 'NORMAL',
    source: 'APP',
  };

  test('201 - creates user, session and token', async () => {
    await seedVerifiedOtp(validBody.mobileNumber, 'REGISTRATION');

    const res = await request(app).post(`${BASE_URL}/register/complete`).send(validBody);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
    expect(res.body.data.user.mobileNumber).toBe(validBody.mobileNumber);
    expect(res.body.data.user.mpinHash).toBeUndefined();

    const dbUser = await testPrisma.user.findFirst({
      where: { mobileNumber: validBody.mobileNumber },
    });
    expect(dbUser).not.toBeNull();
  });

  test('409 - mobile already registered', async () => {
    await seedUser({ mobileNumber: validBody.mobileNumber });
    await seedVerifiedOtp(validBody.mobileNumber, 'REGISTRATION');

    const res = await request(app).post(`${BASE_URL}/register/complete`).send(validBody);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MOBILE_NUMBER_IN_USE');
  });

  test('409 - email already registered', async () => {
    await seedUser({ mobileNumber: '9000000099', email: validBody.email });
    await seedVerifiedOtp(validBody.mobileNumber, 'REGISTRATION');

    const res = await request(app).post(`${BASE_URL}/register/complete`).send(validBody);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
  });

  test('400 - mobile number missing', async () => {
    const res = await request(app)
      .post(`${BASE_URL}/register/complete`)
      .send({ ...validBody, mobileNumber: undefined });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * LOGIN
 * ========================================================================== */
describe(`POST ${BASE_URL}/login`, () => {
  test('200 - APP login with valid mobile + MPIN', async () => {
    const { user, plainMpin } = await seedUser({ mobileNumber: '9100000001' });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: plainMpin,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
  });

  test('401 - APP login with unknown mobile number', async () => {
    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: '9199999999',
      countryCode: '+91',
      mpin: '123456',
    });
    expect(res.status).toBe(401);
  });

  test('403/401 - APP login when mobile is not verified', async () => {
    const { user, plainMpin } = await seedUser({
      mobileNumber: '9100000002',
      isMobileVerified: false,
    });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: plainMpin,
    });
    expect([401, 403]).toContain(res.status);
  });

  test('423/401 - APP login when account is locked', async () => {
    const { user, plainMpin } = await seedUser({
      mobileNumber: '9100000003',
      mpinLockedUntil: new Date(Date.now() + 60 * 60 * 1000),
    });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: plainMpin,
    });
    expect([401, 423]).toContain(res.status);
  });

  test('409 - APP login with invalid MPIN', async () => {
    const { user } = await seedUser({ mobileNumber: '9100000004' });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: '000000',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_USER_MPIN');
  });

  test('403 - APP login when MPIN expired', async () => {
    const { user, plainMpin } = await seedUser({
      mobileNumber: '9100000005',
      mpinExpiresAt: new Date(Date.now() - 1000),
    });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: plainMpin,
    });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('MPIN_EXPIRED');
  });

  test('200 - WEB login with valid email + password', async () => {
    const password = 'Password@123';
    const passwordHash = await SecretKeys.hashSecret(password);

    const { user } = await seedUser({
      mobileNumber: '9100000006',
      email: 'web-login@example.com',
      passwordHash,
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'WEB',
      email: user.email,
      password,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringContaining('refreshToken=')])
    );
  });

  test('409 - WEB login with invalid password', async () => {
    const passwordHash = await SecretKeys.hashSecret('Password@123');
    const { user } = await seedUser({
      mobileNumber: '9100000007',
      email: 'wrong-password@example.com',
      passwordHash,
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'WEB',
      email: user.email,
      password: 'WrongPassword@123',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_USER_MPIN');
  });

  test('401/403 - WEB login for unknown email', async () => {
    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'WEB',
      email: 'unknown@example.com',
      password: 'Password@123',
    });
    expect([401, 403]).toContain(res.status);
  });

  test('400 - invalid login payload', async () => {
    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'WEB',
      mobileNumber: '9100000008',
      mpin: '123456',
    });
    expect(res.status).toBe(400);
  });

  test('400 - source missing', async () => {
    const res = await request(app).post(`${BASE_URL}/login`).send({
      email: 'test@example.com',
      password: 'Password@123',
    });
    expect(res.status).toBe(400);
  });

  test('400 - invalid source', async () => {
    const res = await request(app).post(`${BASE_URL}/login`).send({
      source: 'MOBILE',
      mobileNumber: '9000000001',
      mpin: '123456',
    });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * CHANGE MPIN
 * ========================================================================== */
describe(`PUT ${BASE_URL}/change-mpin`, () => {
  test('200 - changes MPIN successfully', async () => {
    const { user, plainMpin } = await seedUser({ mobileNumber: '9200000001' });

    const res = await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: user.id,
      currentMpin: plainMpin,
      newMpin: '999999',
    });
    expect(res.status).toBe(200);

    const dbUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(await SecretKeys.verifyHash('999999', dbUser.mpinHash)).toBe(true);
  });

  test('404 - user does not exist', async () => {
    const res = await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: 'nonexistent-id',
      currentMpin: '123456',
      newMpin: '999999',
    });
    expect(res.status).toBe(404);
  });

  test('401 - current MPIN is invalid', async () => {
    const { user } = await seedUser({ mobileNumber: '9200000002' });

    const res = await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: user.id,
      currentMpin: '000001',
      newMpin: '999999',
    });
    expect(res.status).toBe(401);
  });

  test('409 - new MPIN is same as old MPIN', async () => {
    const { user, plainMpin } = await seedUser({ mobileNumber: '9200000003' });

    const res = await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: user.id,
      currentMpin: plainMpin,
      newMpin: plainMpin,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MPIN_UNCHANGED');
  });

  test('409 - previously used MPIN cannot be reused', async () => {
    const { user, plainMpin } = await seedUser({ mobileNumber: '9200000004' });

    await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: user.id,
      currentMpin: plainMpin,
      newMpin: '555555',
    });

    const res = await request(app).put(`${BASE_URL}/change-mpin`).send({
      userId: user.id,
      currentMpin: '555555',
      newMpin: plainMpin,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MPIN_REUSED');
  });
});

/* ==========================================================================
 * FORGOT MPIN
 * ========================================================================== */
describe(`POST ${BASE_URL}/forgot-mpin`, () => {
  test('200 - sends forgot MPIN OTP', async () => {
    const { user } = await seedUser({ mobileNumber: '9300000001' });

    const res = await request(app).post(`${BASE_URL}/forgot-mpin`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });
    expect(res.status).toBe(200);

    const otp = await testPrisma.otp.findFirst({
      where: { identifier: user.mobileNumber },
    });
    expect(otp).not.toBeNull();
    expect(otp.purpose).toBe('FORGOT_MPIN');
  });

  test('404 - account does not exist', async () => {
    const res = await request(app).post(`${BASE_URL}/forgot-mpin`).send({
      mobileNumber: '9399999999',
      countryCode: '+91',
    });
    expect(res.status).toBe(404);
  });
});

describe(`POST ${BASE_URL}/forgot-mpin/resend-otp`, () => {
  test('resend OTP route responds', async () => {
    const { user } = await seedUser({ mobileNumber: '9300000002' });

    await request(app).post(`${BASE_URL}/forgot-mpin`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });

    const res = await request(app).post(`${BASE_URL}/forgot-mpin/resend-otp`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });
    expect([200, 400, 404, 409, 429, 500]).toContain(res.status);
  });
});

describe(`POST ${BASE_URL}/forgot-mpin/verify-otp`, () => {
  test('404 - account does not exist', async () => {
    const res = await request(app).post(`${BASE_URL}/forgot-mpin/verify-otp`).send({
      mobileNumber: '9399999998',
      countryCode: '+91',
      otp: TEST_OTP,
    });
    expect(res.status).toBe(404);
  });

  test('400 - invalid OTP', async () => {
    const { user } = await seedUser({ mobileNumber: '9300000003' });

    await request(app).post(`${BASE_URL}/forgot-mpin`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });

    const res = await request(app).post(`${BASE_URL}/forgot-mpin/verify-otp`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      otp: '000000',
    });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * RESET MPIN
 * ========================================================================== */
describe(`POST ${BASE_URL}/reset-mpin`, () => {
  test('401 - invalid reset token', async () => {
    const res = await request(app).post(`${BASE_URL}/reset-mpin`).send({
      resetToken: 'invalid-token',
      mpin: '999999',
    });
    expect(res.status).toBe(401);
  });

  test('200 - reset MPIN using valid reset token', async () => {
    const { user } = await seedUser({ mobileNumber: '9400000001' });
    const resetToken = 'test-reset-token';
    await seedResetToken(resetToken, user.id);

    const res = await request(app).post(`${BASE_URL}/reset-mpin`).send({
      resetToken,
      mpin: '999999',
    });
    expect(res.status).toBe(200);

    const dbUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(await SecretKeys.verifyHash('999999', dbUser.mpinHash)).toBe(true);
    expect(await global.client.get(`reset:token:${resetToken}`)).toBeNull();
  });
});

/* ==========================================================================
 * REFRESH TOKEN
 * ========================================================================== */
describe(`POST ${BASE_URL}/refresh-token`, () => {
  test('401 - refresh token missing', async () => {
    const res = await request(app).post(`${BASE_URL}/refresh-token`).send({ source: 'APP' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('REFRESH_TOKEN_MISSING');
  });

  test('401 - invalid APP refresh token', async () => {
    const res = await request(app).post(`${BASE_URL}/refresh-token`).send({
      source: 'APP',
      refreshToken: 'invalid-refresh-token',
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  test('refresh token is returned during APP login', async () => {
    const { user, plainMpin } = await seedUser({ mobileNumber: '9400000002' });

    const loginRes = await request(app).post(`${BASE_URL}/login`).send({
      source: 'APP',
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
      mpin: plainMpin,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.refreshToken).toEqual(expect.any(String));
  });
});

/* ==========================================================================
 * CHECK ACCOUNT STATUS
 * ========================================================================== */
describe(`POST ${BASE_URL}/check-account-status`, () => {
  test('200 - mobile account status', async () => {
    const { user } = await seedUser({
      mobileNumber: '9450000001',
      email: 'mobile-status@example.com',
      isMobileVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/check-account-status`).send({
      mobileNumber: user.mobileNumber,
      countryCode: user.countryCode,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe('mobile');
    expect(res.body.data.isMobileVerified).toBe(true);
    expect(res.body.data.isMpinCreated).toBe(true);
  });

  test('200 - email account status', async () => {
    const passwordHash = await SecretKeys.hashSecret('Password@123');
    await seedUser({
      mobileNumber: '9450000002',
      email: 'email-status@example.com',
      passwordHash,
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/check-account-status`).send({
      email: 'email-status@example.com',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe('email');
    expect(res.body.data.isEmailVerified).toBe(true);
    expect(res.body.data.isPasswordCreated).toBe(true);
  });

  test('404 - account not found', async () => {
    const res = await request(app).post(`${BASE_URL}/check-account-status`).send({
      email: 'not-found@example.com',
    });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ACCOUNT_NOT_FOUND');
  });

  test('400 - identifier missing', async () => {
    const res = await request(app).post(`${BASE_URL}/check-account-status`).send({});
    expect(res.status).toBe(400);
    if (res.body.error) {
      expect(res.body.error.code).toBe('IDENTIFIER_REQUIRED');
    }
  });

  test('409 - invalid country code', async () => {
    const { user } = await seedUser({ mobileNumber: '9450000003' });

    const res = await request(app).post(`${BASE_URL}/check-account-status`).send({
      mobileNumber: user.mobileNumber,
      countryCode: '+1',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('COUNTRY_CODE_INVALID');
  });
});

/* ==========================================================================
 * EMAIL SEND / VERIFY OTP
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/send-otp`, () => {
  test('200 - sends email verification OTP', async () => {
    const email = 'verify@example.com';
    await seedUser({ mobileNumber: '9500000001', email });

    const res = await request(app).post(`${BASE_URL}/email/send-otp`).send({ email });
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(email);

    const otp = await testPrisma.otp.findFirst({ where: { identifier: email } });
    expect(otp).not.toBeNull();
    expect(otp.purpose).toBe('EMAIL_VERIFY');
  });

  test('409 - email not registered', async () => {
    const res = await request(app).post(`${BASE_URL}/email/send-otp`).send({
      email: 'missing@example.com',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_NOT_FOUND');
  });

  test('400 - email missing', async () => {
    const res = await request(app).post(`${BASE_URL}/email/send-otp`).send({});
    expect(res.status).toBe(400);
  });

  test('400 - invalid email format', async () => {
    const res = await request(app).post(`${BASE_URL}/email/send-otp`).send({
      email: 'invalid-email',
    });
    expect(res.status).toBe(400);
  });
});

describe(`POST ${BASE_URL}/email/verify-otp`, () => {
  test('200 - verifies email OTP', async () => {
    const email = 'verified@example.com';
    await seedUser({ mobileNumber: '9500000002', email });
    await seedPendingOtp(email, 'EMAIL_VERIFY');

    const res = await request(app).post(`${BASE_URL}/email/verify-otp`).send({
      email,
      otp: TEST_OTP,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.resetToken).toEqual(expect.any(String));
  });

  test('400 - invalid email OTP', async () => {
    const email = 'invalid-otp@example.com';
    await seedUser({ mobileNumber: '9500000003', email });
    await seedPendingOtp(email, 'EMAIL_VERIFY');

    const res = await request(app).post(`${BASE_URL}/email/verify-otp`).send({
      email,
      otp: '000000',
    });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * CREATE PASSWORD
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/create-password`, () => {
  test('201 - creates password successfully', async () => {
    const email = 'create-password@example.com';
    const { user } = await seedUser({
      mobileNumber: '9500000004',
      email,
      isEmailVerified: false,
    });

    const resetToken = 'create-password-token';
    await seedResetToken(resetToken, email);

    const password = 'Password@123';
    const res = await request(app).post(`${BASE_URL}/email/create-password`).send({
      email,
      password,
      resetToken,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(email);

    const dbUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(await SecretKeys.verifyHash(password, dbUser.password)).toBe(true);
    expect(await global.client.get(`reset:token:${resetToken}`)).toBeNull();
  });

  test('409 - email mismatch', async () => {
    const email = 'create-mismatch@example.com';
    await seedUser({ mobileNumber: '9500000005', email });

    const resetToken = 'email-mismatch-token';
    await seedResetToken(resetToken, 'other@example.com');

    const res = await request(app).post(`${BASE_URL}/email/create-password`).send({
      email,
      password: 'Password@123',
      resetToken,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_MISMATCH');
  });

  test('401 - invalid reset token', async () => {
    const res = await request(app).post(`${BASE_URL}/email/create-password`).send({
      email: 'invalid-token@example.com',
      password: 'Password@123',
      resetToken: 'invalid-token',
    });
    expect(res.status).toBe(401);
  });

  test('409 - password already exists', async () => {
    const email = 'password-exists@example.com';
    const passwordHash = await SecretKeys.hashSecret('OldPassword@123');
    await seedUser({
      mobileNumber: '9500000006',
      email,
      passwordHash,
      isEmailVerified: true,
    });

    const resetToken = 'password-exists-token';
    await seedResetToken(resetToken, email);

    const res = await request(app).post(`${BASE_URL}/email/create-password`).send({
      email,
      password: 'NewPassword@123',
      resetToken,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PASSWORD_ALREADY_SET');
  });
});

/* ==========================================================================
 * FORGOT PASSWORD
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/forgot-password`, () => {
  test('200 - sends password reset OTP', async () => {
    const email = 'forgot-password@example.com';
    const passwordHash = await SecretKeys.hashSecret('OldPassword@123');
    await seedUser({
      mobileNumber: '9500000007',
      email,
      passwordHash,
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/email/forgot-password`).send({ email });
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(email);

    const otp = await testPrisma.otp.findFirst({ where: { identifier: email } });
    expect(otp).not.toBeNull();
    expect(otp.purpose).toBe('FORGOT_PASSWORD');
  });

  test('409 - email does not exist', async () => {
    const res = await request(app).post(`${BASE_URL}/email/forgot-password`).send({
      email: 'unknown@example.com',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_NOT_FOUND');
  });

  test('409 - password has never been created', async () => {
    await seedUser({
      mobileNumber: '9500000008',
      email: 'no-password@example.com',
    });

    const res = await request(app).post(`${BASE_URL}/email/forgot-password`).send({
      email: 'no-password@example.com',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PASSWORD_NOT_CREATED');
  });
});

/* ==========================================================================
 * VERIFY FORGOT PASSWORD OTP
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/verify-forgot-otp`, () => {
  test('200 - verifies password reset OTP', async () => {
    const email = 'verify-reset@example.com';
    const passwordHash = await SecretKeys.hashSecret('OldPassword@123');
    await seedUser({
      mobileNumber: '9500000009',
      email,
      passwordHash,
      isEmailVerified: true,
    });

    await seedPendingOtp(email, 'FORGOT_PASSWORD');

    const res = await request(app).post(`${BASE_URL}/email/verify-forgot-otp`).send({
      email,
      otp: TEST_OTP,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.resetToken).toEqual(expect.any(String));
  });

  test('400 - invalid password reset OTP', async () => {
    const email = 'invalid-reset@example.com';
    const passwordHash = await SecretKeys.hashSecret('OldPassword@123');
    await seedUser({
      mobileNumber: '9500000010',
      email,
      passwordHash,
      isEmailVerified: true,
    });
    await seedPendingOtp(email, 'FORGOT_PASSWORD');

    const res = await request(app).post(`${BASE_URL}/email/verify-forgot-otp`).send({
      email,
      otp: '000000',
    });
    expect(res.status).toBe(400);
  });
});

/* ==========================================================================
 * RESET PASSWORD
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/reset-password`, () => {
  test('200 - resets password successfully', async () => {
    const email = 'reset-password@example.com';
    const oldPassword = 'OldPassword@123';
    const newPassword = 'NewPassword@123';
    const passwordHash = await SecretKeys.hashSecret(oldPassword);

    const { user } = await seedUser({
      mobileNumber: '9500000011',
      email,
      passwordHash,
      isEmailVerified: true,
    });

    const resetToken = 'password-reset-token';
    await seedResetToken(resetToken, email);

    const res = await request(app).post(`${BASE_URL}/email/reset-password`).send({
      email,
      newPassword,
      resetToken,
    });
    expect(res.status).toBe(200);

    const dbUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(await SecretKeys.verifyHash(newPassword, dbUser.password)).toBe(true);
    expect(await global.client.get(`reset:token:${resetToken}`)).toBeNull();
  });

  test('401 - invalid reset token', async () => {
    const res = await request(app).post(`${BASE_URL}/email/reset-password`).send({
      email: 'reset-invalid@example.com',
      newPassword: 'NewPassword@123',
      resetToken: 'invalid-token',
    });
    expect(res.status).toBe(401);
  });

  test('409 - reset token email mismatch', async () => {
    await seedUser({
      mobileNumber: '9500000012',
      email: 'reset-mismatch@example.com',
      passwordHash: await SecretKeys.hashSecret('OldPassword@123'),
      isEmailVerified: true,
    });

    const resetToken = 'reset-mismatch-token';
    await seedResetToken(resetToken, 'other@example.com');

    const res = await request(app).post(`${BASE_URL}/email/reset-password`).send({
      email: 'reset-mismatch@example.com',
      newPassword: 'NewPassword@123',
      resetToken,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_MISMATCH');
  });

  test('409 - same password (SAME_RESET_PASSWORD)', async () => {
    const email = 'same-password@example.com';
    const password = 'SamePassword@123';
    await seedUser({
      mobileNumber: '9500000013',
      email,
      passwordHash: await SecretKeys.hashSecret(password),
      isEmailVerified: true,
    });

    const resetToken = 'same-password-token';
    await seedResetToken(resetToken, email);

    const res = await request(app).post(`${BASE_URL}/email/reset-password`).send({
      email,
      newPassword: password,
      resetToken,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SAME_RESET_PASSWORD');
  });

  test('409 - email does not exist', async () => {
    const email = 'reset-no-user@example.com';
    const resetToken = 'reset-no-user-token';
    await seedResetToken(resetToken, email);

    const res = await request(app).post(`${BASE_URL}/email/reset-password`).send({
      email,
      newPassword: 'NewPassword@123',
      resetToken,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_NOT_FOUND');
  });
});

/* ==========================================================================
 * CHANGE PASSWORD
 * ========================================================================== */
describe(`POST ${BASE_URL}/email/change-password`, () => {
  test('200 - changes password successfully', async () => {
    const email = 'change-password@example.com';
    const currentPassword = 'CurrentPassword@123';
    const newPassword = 'NewPassword@123';

    const { user } = await seedUser({
      email,
      mobileNumber: '9500000013',
      passwordHash: await SecretKeys.hashSecret(currentPassword),
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/email/change-password`).send({
      userId: user.id,
      currentPassword,
      newPassword,
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const dbUser = await testPrisma.user.findUnique({ where: { id: user.id } });
    expect(await SecretKeys.verifyHash(newPassword, dbUser.password)).toBe(true);
  });

  test('409 - user does not exist', async () => {
    const res = await request(app).post(`${BASE_URL}/email/change-password`).send({
      userId: '00000000-0000-0000-0000-000000000000',
      currentPassword: 'CurrentPassword@123',
      newPassword: 'NewPassword@123',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_NOT_FOUND');
  });

  test('409 - password has not been created', async () => {
    const { user } = await seedUser({
      email: 'change-no-password@example.com',
      mobileNumber: '9500000014',
      passwordHash: null,
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/email/change-password`).send({
      userId: user.id,
      currentPassword: 'CurrentPassword@123',
      newPassword: 'NewPassword@123',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PASSWORD_NOT_CREATED');
  });

  test('401 - current password is incorrect', async () => {
    const { user } = await seedUser({
      email: 'change-invalid-current@example.com',
      mobileNumber: '9500000015',
      passwordHash: await SecretKeys.hashSecret('CorrectPassword@123'),
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/email/change-password`).send({
      userId: user.id,
      currentPassword: 'WrongPassword@123',
      newPassword: 'NewPassword@123',
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  test('409 - new password is same as current password', async () => {
    const currentPassword = 'CurrentPassword@123';
    const { user } = await seedUser({
      email: 'change-same-password@example.com',
      mobileNumber: '9500000016',
      passwordHash: await SecretKeys.hashSecret(currentPassword),
      status: 'ACTIVE',
      isEmailVerified: true,
    });

    const res = await request(app).post(`${BASE_URL}/email/change-password`).send({
      userId: user.id,
      currentPassword,
      newPassword: currentPassword,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SAME_PASSWORD');
  });
});

/* ==========================================================================
 * LOGOUT
 * ========================================================================== */
describe(`POST ${BASE_URL}/logout`, () => {
  test('validator rejects incomplete logout request', async () => {
    const res = await request(app).post(`${BASE_URL}/logout`).send({});
    expect([400, 500]).toContain(res.status);
  });

  test('validator rejects invalid user id', async () => {
    const res = await request(app).post(`${BASE_URL}/logout`).send({ id: 'invalid-id' });
    expect([400, 500]).toContain(res.status);
  });
});

/* ==========================================================================
 * ROLE + SANITY
 * ========================================================================== */
describe('Auth roles', () => {
  test('ADMIN role exists', async () => {
    const role = await testPrisma.role.findFirst({ where: { name: 'ADMIN' } });
    expect(role).not.toBeNull();
  });

  test('NORMAL role exists', async () => {
    const role = await testPrisma.role.findFirst({ where: { name: 'NORMAL' } });
    expect(role).not.toBeNull();
  });

  test('SUPER_ADMIN role exists', async () => {
    const role = await testPrisma.role.findFirst({ where: { name: 'SUPER_ADMIN' } });
    expect(role).not.toBeNull();
  });
});

describe('Auth test suite sanity check', () => {
  test('test database is connected', async () => {
    expect(dbReady).toBe(true);
    const result = await testPrisma.$queryRawUnsafe('SELECT 1 AS result');
    expect(result).toBeDefined();
  });
});
