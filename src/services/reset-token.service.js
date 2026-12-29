// services/resetTokenService.js

const crypto = require('crypto');

const RESET_TOKEN_KEY = (token) => `reset:token:${token}`;

/**
 * Create and store a reset token.
 *
 * @param {string} value - Value associated with the token.
 *                         Usually userId or email.
 * @returns {Promise<string>} reset token
 */
exports.issueResetToken = async (value) => {
  const r = global.client;

  if (!r) {
    throw new Error('Redis client is not initialized');
  }

  const resetToken = crypto.randomBytes(32).toString('hex');

  await r.set(RESET_TOKEN_KEY(resetToken), value, {
    EX: 600, // 10 minutes
  });

  return resetToken;
};

/**
 * Consume reset token.
 *
 * Token is deleted immediately after successful lookup,
 * making it single-use.
 *
 * @param {string} resetToken
 * @returns {Promise<string|null>}
 */
exports.consumeResetToken = async (resetToken) => {
  const r = global.client;

  if (!r) {
    throw new Error('Redis client is not initialized');
  }

  if (!resetToken) {
    return null;
  }

  const value = await r.get(RESET_TOKEN_KEY(resetToken));

  if (!value) {
    return null;
  }

  // Single-use token
  await r.del(RESET_TOKEN_KEY(resetToken));

  return value;
};

/**
 * Verify reset token without consuming it.
 *
 * @param {string} resetToken
 * @returns {Promise<{value: string}|null>}
 */
exports.verify = async (resetToken) => {
  const r = global.client;

  if (!r) {
    throw new Error('Redis client is not initialized');
  }

  if (!resetToken) {
    return null;
  }

  const value = await r.get(RESET_TOKEN_KEY(resetToken));

  if (!value) {
    return null;
  }

  return {
    value,
  };
};
