const ApiError = require('../common/utils/apiError');
const { logger } = require('../common/utils/logger');
const { validator } = require('@/validators/validator');

/** Every successful response goes through this — same shape everywhere. */
function sendSuccess(res, statusCode, message, data = null) {
  return res.status(statusCode).json({ success: true, message, data });
}

/**
 * Every failed response goes through this too. Call it from a
 * controller's catch block: `catch (error) { return sendError(res, error); }`
 * Recognizes ApiError (thrown deliberately, with a real status/code) and
 * Prisma's unique-constraint error; anything else is logged in full and
 * returned as a generic 500 so internals never leak to the client.
 */
function sendError(res, error) {
  if (error instanceof ApiError) {
    return res.status(error.statusCode).json({
      success: false,
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
  }

  if (error.code === 'P2002') {
    // Prisma unique-constraint violation
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE_ENTRY',
      message: 'This record already exists',
    });
  }

  // Unexpected error — log full detail server-side, never leak it to the client
  logger.error({ event: 'unhandled_error', message: error.message, stack: error.stack });
  return res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'Something went wrong. Please try again.',
  });
}

function userResponse(user) {
  const userRes = validator.validate('loginResponseV1', user);
  return userRes;
}

module.exports = { sendSuccess, sendError, userResponse };
