const Ajv = require('ajv');
const addFormats = require('ajv-formats');

const {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  loginSchema,
  userResponseSchema,
  loginResponseSchemaV1,
  loginSchemaV1,
  sendOtpSchema,
  registerInitiateSchema,
  registerResendOtpSchema,
  registerVerifyOtpSchema,
  forgotMpinInitiateSchema,
  forgotMpinResendOtpSchema,
  forgotMpinVerifyOtpSchema,
  forgotMpinResetSchema,
  logout,
  createUserPassword,
  checkAccountStatus,
  createPassword,
  sendEmailOtp,
  forgotPasswordRequest,
  verifyForgotPasswordOtp,
  resetPassword,
  changePassword,
  userCreationSchema,
} = require('./schema/userschema');

// Place validationMessages.js next to userschema.js (e.g. ./schema/validationMessages)
const { getFieldMessage, getErrorField } = require('./Validationmessages');

const ajv = new Ajv({ allErrors: true, useDefaults: true, removeAdditional: true, verbose: true });
addFormats(ajv);

ajv.addKeyword({ keyword: 'errorUnit' });

[
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  loginSchema,
  userCreationSchema,
  userResponseSchema,
  loginResponseSchemaV1,
  loginSchemaV1,
  sendOtpSchema,
  registerInitiateSchema,
  registerResendOtpSchema,
  registerVerifyOtpSchema,
  forgotMpinInitiateSchema,
  forgotMpinResendOtpSchema,
  forgotMpinVerifyOtpSchema,
  forgotMpinResetSchema,
  logout,
  checkAccountStatus,
  createPassword,
  sendEmailOtp,
  forgotPasswordRequest,
  verifyForgotPasswordOtp,
  resetPassword,
  changePassword,
].forEach((schema) => ajv.addSchema(schema));

function trimStrings(value) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map(trimStrings);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, trimStrings(v)]));
  }
  return value;
}

function collectRequiredFields(schema, acc = new Set()) {
  if (!schema || typeof schema !== 'object') return acc;
  if (Array.isArray(schema.required)) {
    schema.required.forEach((field) => acc.add(field));
  }
  ['oneOf', 'anyOf', 'allOf'].forEach((keyword) => {
    if (Array.isArray(schema[keyword])) {
      schema[keyword].forEach((subSchema) => collectRequiredFields(subSchema, acc));
    }
  });
  return acc;
}

function stripEmptyOptionalFields(payload, requiredFieldNames) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
  const result = { ...payload };
  for (const field of Object.keys(result)) {
    const value = result[field];
    if (value === '') {
      delete result[field];
    } else if (value === null && requiredFieldNames.has(field)) {
      delete result[field];
    }
  }
  return result;
}

// Required-field sets don't change at runtime — compute once per schema
// (keyed by the compiled validate function) instead of on every request.
const requiredFieldsCache = new Map();

function getRequiredFields(validateFn) {
  if (!requiredFieldsCache.has(validateFn)) {
    requiredFieldsCache.set(validateFn, collectRequiredFields(validateFn.schema));
  }
  return requiredFieldsCache.get(validateFn);
}

function sanitize(validateFn, raw) {
  const trimmed = trimStrings(raw);
  return stripEmptyOptionalFields(trimmed, getRequiredFields(validateFn));
}

// ─────────────────────────────────────────────────────────────────────────

function validate(schemaId, data) {
  const validate = ajv.getSchema(schemaId);

  if (!validate) {
    throw new Error(`No response schema found for id: "${schemaId}"`);
  }

  // Dates from Prisma/Postgres come back as Date objects,
  // but format: 'date-time' expects ISO strings — serialize first
  const payload = JSON.parse(JSON.stringify(data));

  const valid = validate(payload);

  if (!valid) {
    // Log loudly in dev/staging so you catch schema drift early
    console.error(`Response validation failed for "${schemaId}":`, validate.errors);
  }

  return payload; // already stripped of additional properties
}

exports.validator = {
  makeValidator: (schemaId, source = 'body') => {
    return (req, res, next) => {
      const validate = ajv.getSchema(schemaId);

      if (!validate) {
        return res.status(500).json({
          success: false,
          message: `No schema found for id: "${schemaId}"`,
        });
      }

      const payload = sanitize(validate, req[source]);

      if (!validate(payload)) {
        const error = validate.errors[0];
        const field = getErrorField(error);
        const message = getFieldMessage(field, error);

        return res.status(400).json({
          success: false,
          status: 400,
          code: 'validation_error',
          category: 'validation',
          retryable: false,
          message,
        });
      }

      req[source] = payload;
      next();
    };
  },

  makeParamValidator: (schemaId, source = 'params') => {
    const validate = ajv.getSchema(schemaId);
    return (req, res, next) => {
      const payload = sanitize(validate, req[source]);

      if (!validate(payload)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid parameters',
          errors: validate.errors.map((error) => {
            const field = getErrorField(error);
            return {
              field,
              message: getFieldMessage(field, error),
            };
          }),
        });
      }

      req[source] = payload;
      next();
    };
  },
  validate,
};
