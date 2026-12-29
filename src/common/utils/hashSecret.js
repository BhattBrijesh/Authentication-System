const bcrypt = require('bcrypt');
const crypto = require('crypto');

const SALT_ROUNDS = 12; // 11 is okay, 12 is slightly stronger for long-lived tokens

function preHash(secret) {
  return crypto.createHash('sha256').update(secret, 'utf8').digest('hex');
}

/**
 * Hash a secret (refresh token, access token, mpin, etc.)
 * @param {string} secret
 * @returns {Promise<string>}
 */
exports.hashSecret = async (secret) => {
  if (!secret || typeof secret !== 'string') {
    throw new Error('hashSecret: secret must be a non-empty string');
  }

  return bcrypt.hash(preHash(secret), SALT_ROUNDS);
};

/**
 * Verify a secret against a stored hash
 * @param {string} secret   - plain token / pin
 * @param {string} hash     - stored bcrypt hash
 * @returns {Promise<boolean>}
 */
exports.verifyHash = async (secret, hash) => {
  if (!secret || !hash) {
    return false;
  }

  try {
    return await bcrypt.compare(preHash(secret), hash);
  } catch (error) {
    console.error('verifyHash error:', error.message);
    return false; // fail closed
  }
};
