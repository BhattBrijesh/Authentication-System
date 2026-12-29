function extractFieldFromTarget(target) {
  if (!target) return null;
  if (Array.isArray(target)) return target[0];
  const match = target.match(/_([a-zA-Z0-9]+)_key$/);
  return match ? match[1] : target;
}

// ── Prisma error map ─────────────────────────────────────────────────────────
const PRISMA_ERRORS = {
  P2002: (error) => ({
    status: 409,
    code: 'duplicate_field',
    category: 'conflict',
    message: `${extractFieldFromTarget(error.meta?.target) ?? 'Field'} is already registered`,
  }),
  P2000: () => ({
    status: 400,
    code: 'value_too_long',
    category: 'validation',
    message: 'One or more values exceed the maximum allowed length',
  }),
  P2025: () => ({
    status: 404,
    code: 'record_not_found',
    category: 'not_found',
    message: 'The requested record could not be found',
  }),
  P2003: (error) => {
    // MySQL often returns "table_column_fkey (index)" here rather than a
    // bare column name — strip the trailing " (index)" / "_fkey" noise.
    const raw = error.meta?.field_name;
    const clean = raw ? raw.replace(/\s*\(index\)\s*$/, '').replace(/_fkey$/, '') : null;
    return {
      status: 409,
      code: 'foreign_key_violation',
      category: 'conflict',
      message: `Related ${clean ?? 'record'} does not exist`,
    };
  },
  P2028: () => ({
    status: 500,
    code: 'transaction_error',
    category: 'transient',
    retryable: true,
    message: 'The operation could not be completed, please try again',
  }),
  P2034: () => ({
    // Applies to both Postgres serialization failures and MySQL/InnoDB
    // deadlocks — same P-code, same retry semantics either way.
    status: 409,
    code: 'write_conflict',
    category: 'transient',
    retryable: true,
    message: 'This action conflicted with another update, please try again',
  }),
  P1001: () => ({
    status: 503,
    code: 'database_unavailable',
    category: 'infrastructure',
    retryable: true,
    message: 'Database unavailable, please try again later',
  }),
};

function resolveError(err) {
  const prismaHandler = PRISMA_ERRORS[err.code];
  if (prismaHandler) return prismaHandler(err);

  const status = err.status || err.statusCode || 500;
  return {
    status,
    code: err.code || 'server_error',
    category: err.category || (status >= 500 ? 'server_error' : 'client_error'),
    retryable: Boolean(err.retryable),
    message: err.message || 'Internal server error',
  };
}
exports.errorHandler = {
  errorHandler: (err, req, res, next) => {
    let context = 'unknown';
    if (typeof next !== 'function') {
      const opts = res || {};
      context = opts.context || 'unknown';
      res = req;
      req = opts.req || null;
    }

    const requestId = req?.requestId ?? null;
    const { status, code, category, retryable, message } = resolveError(err);

    res.locals.audit = {
      entityType: 'System',
      entityId: null,
      action: `error.${code}`,
      performedBy: req?.user?.id ?? null,
      newValue: { context, originalMessage: err.message },
    };

    return res.status(status).json({
      success: false,
      message,
      error: { code, category, retryable, requestId },
    });
  },

  checkConflicts: (existingRecord, input) => {
    return Object.keys(existingRecord)
      .filter(
        (field) => existingRecord[field] !== undefined && existingRecord[field] === input[field]
      )
      .map((field) => ({
        field,
        value: input[field],
        message: `${field.charAt(0).toUpperCase() + field.slice(1)} already registered`,
      }));
  },
};
