const winston = require('winston');
const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ── Routes to skip logging entirely ───────────────────────────────────────────
const SKIP_ROUTES = ['/health', '/ping', '/favicon.ico', '/metrics'];

// ── Routes to log but NEVER log body (always sanitize fully) ──────────────────
const SENSITIVE_ROUTES = [
  '/auth/login',
  '/auth/mpin',
  '/auth/verify-mpin',
  '/auth/register',
  '/auth/send-otp',
  '/auth/verify-otp',
  '/auth/refresh',
  '/auth/logout',
  '/mpin/reset',
  '/mpin/forgot',
];

const SENSITIVE_FIELDS = [
  'mpin',
  'newMpin',
  'confirmMpin',
  'mpinHash',
  'password',
  'token',
  'refreshToken',
  'accessToken',
  'otp',
  'resetToken',
  'actionToken',
  'authorization',
];

function maskSensitiveFields(obj, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 5) return obj;

  return Object.keys(obj).reduce((acc, key) => {
    if (SENSITIVE_FIELDS.includes(key.toLowerCase())) {
      acc[key] = '***MASKED***';
    } else if (typeof obj[key] === 'object') {
      acc[key] = maskSensitiveFields(obj[key], depth + 1);
    } else {
      acc[key] = obj[key];
    }
    return acc;
  }, {});
}

function shouldSkip(url) {
  return SKIP_ROUTES.some((route) => url.startsWith(route));
}

function isSensitiveRoute(url) {
  return SENSITIVE_ROUTES.some((route) => url.startsWith(route));
}

// ── Winston logger instance ────────────────────────────────────────────────────
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [new winston.transports.Console()],
});
exports.logger = logger;

// ── Request ID middleware — attach before captureMiddleware ────────────────────
exports.requestIdMiddleware = (req, res, next) => {
  const requestId = req.headers['x-request-id'] ?? crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader('x-request-id', requestId);
  next();
};

// ── Audit tagging helpers (no DB call — just attaches context to res) ─────────
/**
 * Call from a controller/guard to describe the event this response
 * represents. Nothing is written to the DB here; captureMiddleware
 * does that automatically once the response finishes.
 */
exports.setAudit = (res, auditContext) => {
  res.locals.audit = auditContext;
};

/**
 * Call when a controller has already written its own audit_logs row
 * atomically (inside its own $transaction) for this response, so
 * captureMiddleware skips writing a second, generic one.
 */
exports.markAuditWrittenManually = (res) => {
  res.locals.auditWrittenManually = true;
};

function buildAuditData({
  module, // e.g. "IAM", "Payment" — required
  action, // e.g. "login.success"
  userId = null,
  userRole = null,
  institutionId = null,
  previousValue = null,
  newValue = null,
  ip = null,
  result = 'SUCCESS', // "SUCCESS" | "FAILURE"
  response = null,
  request = null,
}) {
  return {
    module,
    action: action,
    userId: userId,
    userRole: userRole,
    institutionId: institutionId,
    previousValue: previousValue,
    newValue: newValue,
    result,
    response,
    request,
  };
}
exports.buildAuditData = buildAuditData;

// Best-effort inference of which BRD module a route belongs to, used when
// a controller doesn't call setAudit() with an explicit `module`. Extend
// this map as routes are added — falls back to the raw path segment.
const ROUTE_MODULE_MAP = {
  auth: 'IAM',
  students: 'Student Management',
  institutions: 'Institution Onboarding',
  fees: 'Fee Configuration',
  payments: 'Payment Processing',
  transactions: 'Transaction Management',
  admin: 'Administration Portal',
};

function inferModule(req) {
  const segment = req?.originalUrl?.split('/')?.filter(Boolean)[2]; // /api/v1/<segment>/...
  return ROUTE_MODULE_MAP[segment] ?? segment ?? 'Unknown';
}

// ── The single global middleware: request logging + automatic audit write ──
exports.captureMiddleware = (req, res, next) => {
  if (shouldSkip(req.originalUrl)) return next();

  const start = Date.now();
  const sensitive = isSensitiveRoute(req.originalUrl);

  let responseBody;
  let responseMessage;
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    responseBody = sensitive ? '***REDACTED***' : body ? maskSensitiveFields(body) : undefined;
    responseMessage = body?.message;
    return originalJson(body);
  };

  res.on('finish', () => {
    const status = res.statusCode;
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';
    const durationMs = Date.now() - start;

    // 1) structured application log — unchanged behavior from before
    logger[level]({
      requestId: req.requestId,
      userId: req.user?.id ?? null,
      status,
      durationMs,
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
      deviceId: req.headers['x-device-id'] ?? null,
      clientType: req.clientType,
      requestBody: sensitive
        ? '***REDACTED***'
        : req.body
          ? maskSensitiveFields(req.body)
          : undefined,
      responseBody,
    });

    // 2) automatic audit_logs write — no controller call required
    if (res.locals.auditWrittenManually) return; // controller already wrote its own atomic row

    const ctx = res.locals.audit || {};
    const data = buildAuditData({
      module: ctx.module ?? inferModule(req),
      action: `${req.method} ${req.route?.path ?? req.originalUrl}`,
      userId: ctx.userId ?? ctx.performedBy ?? req.user?.id ?? null,
      userRole: ctx.userRole ?? req.user?.role ?? null,
      institutionId: ctx.institutionId ?? req.user?.institutionId ?? null,
      previousValue: ctx.previousValue ?? ctx.oldValue ?? null,
      newValue: ctx.newValue ?? null,
      ip: req.ip,
      result: ctx.result ?? (status < 400 ? 'SUCCESS' : 'FAILURE'),
      response: responseBody,
      request: sensitive ? '***REDACTED***' : req.body ? maskSensitiveFields(req.body) : undefined,
    });

    prisma.auditLog.create({ data }).catch((err) => {
      logger.error({ msg: '[audit] write failed', requestId: req.requestId, error: err.message });
    });
  });

  next();
};
