const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

/**
 * Loads a PEM key, preferring a file on disk over an env var.
 * Resolution order:
 *   1. *_PATH env var pointing to a PEM file (explicit override)
 *   2. Default ./keys/<name>.pem file
 *   3. Fallback: raw env var, normalized for quoting/escaping
 */
function loadPemKey({ envVar, pathEnvVar, defaultFilename, keyName }) {
  const explicitPath = process.env[pathEnvVar];
  const defaultPath = path.join(__dirname, 'keys', defaultFilename);

  let key = null;
  let source = null;

  if (fs.existsSync(defaultPath)) {
    key = fs.readFileSync(defaultPath, 'utf8');
    source = defaultPath;
  } else if (explicitPath) {
    key = fs.readFileSync(explicitPath, 'utf8');
    source = explicitPath;
  } else if (process.env[envVar]) {
    key = normalizePemFromEnvString(process.env[envVar]);
    source = `env:${envVar}`;
  }

  if (!key) {
    throw new Error(
      `${keyName} not found. Set ${pathEnvVar} to a PEM file path, ` +
        `place one at ${defaultPath}, or set ${envVar} directly.`
    );
  }

  key = key.trim();

  if (!/-----BEGIN [A-Z ]+-----[\s\S]+-----END [A-Z ]+-----/.test(key)) {
    throw new Error(
      `${keyName} (loaded from ${source}) does not look like a valid PEM. ` +
        `First 30 chars: ${JSON.stringify(key.slice(0, 30))}`
    );
  }

  return key;
}

function normalizePemFromEnvString(value) {
  let key = value.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n');
}

const JWT_PRIVATE_KEY = loadPemKey({
  envVar: 'JWT_PRIVATE_KEY',
  pathEnvVar: 'JWT_PRIVATE_KEY_PATH',
  defaultFilename: 'private.pem',
  keyName: 'JWT_PRIVATE_KEY',
});

const JWT_PUBLIC_KEY = loadPemKey({
  envVar: 'JWT_PUBLIC_KEY',
  pathEnvVar: 'JWT_PUBLIC_KEY_PATH',
  defaultFilename: 'public.pem',
  keyName: 'JWT_PUBLIC_KEY',
});

const JWT_ACCESS_EXPIRY = process.env.JWT_ACCESS_EXPIRY || '15m';
const JWT_REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRY || '30d';
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 30; // keep in sync with JWT_REFRESH_EXPIRY

function generateTokenPair(user, session, permissions) {
  const basePayload = {
    userId: user.id,
    role: user.role,
    mobile: user.mobileNumber,
    sessionId: session.id,
    tenantId: user?.tenantId,
    permissions,
  };

  const accessToken = jwt.sign(
    { ...basePayload, type: 'access', jti: randomUUID() },
    JWT_PRIVATE_KEY,
    { algorithm: 'RS256', expiresIn: JWT_ACCESS_EXPIRY }
  );

  const refreshToken = jwt.sign(
    { ...basePayload, type: 'refresh', jti: randomUUID() },
    JWT_PRIVATE_KEY,
    { algorithm: 'RS256', expiresIn: JWT_REFRESH_EXPIRY }
  );

  return { accessToken, refreshToken };
}

function verifyToken(token, expectedType) {
  const decoded = jwt.verify(token, JWT_PUBLIC_KEY, { algorithms: ['RS256'] });
  if (decoded.type !== expectedType) {
    throw new Error(`Token is not a ${expectedType} token`);
  }
  return decoded;
}

const verifyAccessToken = (token) => verifyToken(token, 'access');
const verifyRefreshToken = (token) => verifyToken(token, 'refresh');

async function revokeSession(sessionId) {
  const redis = await global.client;
  await redis.set(`revoked:${sessionId}`, '1', 'EX', REFRESH_TTL_SECONDS);
}

async function verifyTokenWithRevocationCheck(token, expectedType, redisClient) {
  const decoded = verifyToken(token, expectedType);

  const isRevoked = await redisClient.get(`revoked:${decoded.sessionId}`);
  if (isRevoked) {
    const err = new Error('Session has been revoked');
    err.code = 'SESSION_REVOKED';
    throw err;
  }

  return decoded;
}

module.exports = {
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  revokeSession,
  verifyTokenWithRevocationCheck,
};
