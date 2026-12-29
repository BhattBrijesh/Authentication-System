const fields = {
  id: {
    type: 'string',
    format: 'uuid',
    description: 'UUID primary key',
  },

  userId: {
    type: 'string',
    format: 'uuid',
    description: 'UUID primary key',
  },
  mobileNumber: {
    type: 'string',
    pattern: '^[0-9]{10}$',
    minLength: 10,
    maxLength: 10,
    errorUnit: 'digit', // used by validationMessages.js to phrase length errors as "digits" not "characters"
    description: 'Local mobile number without country code, unique together with countryCode',
  },
  countryCode: {
    type: 'string',
    minLength: 1,
    maxLength: 10,
    pattern: '^\\+?[0-9]{1,4}$', // e.g. "+91", "91", "1"
    description: 'Country calling code, required alongside mobileNumber',
  },
  isMobileVerified: {
    type: 'boolean',
    description: 'Whether the mobile number has been OTP-verified',
  },
  fullname: {
    type: 'string',
    minLength: 1,
    maxLength: 100,
    pattern: '^[A-Za-z ]+$',
    description: 'user name — letters and spaces only, no numbers or special characters',
  },
  email: {
    type: 'string',
    format: 'email',
    maxLength: 150,
    description: 'Email address',
  },
  password: {
    type: 'string',
    minLength: 8,
    maxLength: 150,
    pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$',
    description:
      'Password: min 8 chars, at least one uppercase, one lowercase, one number, and one special character',
  },
  mpin: {
    type: 'string',
    minLength: 4,
    maxLength: 4,
    pattern: '^[0-9]{4}$',
    errorUnit: 'digit',
    description:
      'Numeric MPIN (plain-text over the wire; hashed server-side before comparison — never stored)',
  },
  isEmailVerified: {
    type: 'boolean',
    description: 'Whether the email address has been verified',
  },
  status: {
    type: 'string',
    enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'],
    description: 'Account status',
  },
  preferredLanguageId: {
    type: 'string',
    format: 'uuid',
    description: 'FK to a languages table (preferred_language_id column)',
  },
  source: {
    type: 'string',
    enum: ['APP', 'WEB'],
    description: 'Account source',
  },
  mpinHash: {
    type: 'string',
    maxLength: 255,
    description: 'Hash of MPIN (mpin_hash column) — never returned in responses',
  },
  mpinSetAt: {
    type: 'string',
    format: 'date-time',
    description: 'Timestamp MPIN was last set (mpin_set_at column)',
  },
  mpinFailedAttempts: {
    type: 'integer',
    minimum: 0,
    description: 'Consecutive failed MPIN attempts (mpin_failed_attempts column)',
  },
  mpinLockedUntil: {
    type: 'string',
    format: 'date-time',
    description: 'Account locked until this timestamp (mpin_locked_until column)',
  },
  biometricEnabled: {
    type: 'boolean',
    description: 'Whether biometric/fingerprint login is enabled',
  },
  profileImageUrl: {
    type: 'string',
    format: 'uri',
    maxLength: 500,
    description: 'Profile image URL',
  },
  lastLoginAt: {
    type: 'string',
    format: 'date-time',
    description: 'Last login timestamp ISO 8601 (last_login_at column)',
  },
  lastLoginIp: {
    type: 'string',
    maxLength: 45, // max IPv6 length
    description: 'IP address of the last login (last_login_ip column)',
  },
  createdAt: {
    type: 'string',
    format: 'date-time',
    description: 'Row creation timestamp ISO 8601 (created_at column)',
  },
  updatedAt: {
    type: 'string',
    format: 'date-time',
    description: 'Row update timestamp ISO 8601 (updated_at column)',
  },
  deletedAt: {
    type: 'string',
    format: 'date-time',
    description: 'Soft-delete timestamp, null if not deleted (deleted_at column)',
  },
  role: {
    type: 'string',
    maxLength: 20,
    description: 'user base role',
  },
  accessToken: {
    type: 'string',
    minLength: 1,
  },
  refreshToken: {
    type: 'string',
    minLength: 1,
  },

  resetToken: {
    type: 'string',
    minLength: 1,
    description: 'Forgot MPIN reset token',
  },
  tenantId: { type: 'integer', minLength: 1 },
};

const createUserSchema = {
  $id: 'createUser',
  type: 'object',
  required: ['mobileNumber', 'countryCode', 'fullname', 'mpin', 'source'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode, // was missing from properties despite being required — fixed
    fullname: fields.fullname,
    email: fields.email,
    mpin: fields.mpin,
    role: fields.role,
    preferredLanguageId: fields.preferredLanguageId,
    source: fields.source,
  },
};

const updateUserSchema = {
  $id: 'updateUser',
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  properties: {
    fullname: { oneOf: [fields.fullname, { type: 'null' }] },
    email: { oneOf: [fields.email, { type: 'null' }] },
    preferredLanguageId: {
      oneOf: [fields.preferredLanguageId, { type: 'null' }],
    },
    biometricEnabled: fields.biometricEnabled,
    profileImageUrl: { oneOf: [fields.profileImageUrl, { type: 'null' }] },
  },
};

const updateUserStatusSchema = {
  $id: 'updateUserStatus',
  type: 'object',
  required: ['status'],
  additionalProperties: false,
  properties: {
    status: fields.status,
  },
};

const userIdParamSchema = {
  $id: 'userIdParam',
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: {
    id: fields.id,
  },
};

const listUsersQuerySchema = {
  $id: 'listUsersQuery',
  type: 'object',
  additionalProperties: false,
  properties: {
    status: fields.status,
    page: {
      type: 'string',
      pattern: '^[1-9][0-9]*$',
      description: 'Page number (1-based)',
    },
    limit: {
      type: 'string',
      pattern: '^[1-9][0-9]*$',
      description: 'Items per page',
    },
    sortBy: {
      type: 'string',
      enum: ['createdAt', 'updatedAt', 'fullname', 'lastLoginAt'],
      description: 'Field to sort by',
    },
    sortOrder: {
      type: 'string',
      enum: ['asc', 'desc'],
      description: 'Sort direction',
    },
    createdFrom: {
      type: 'string',
      format: 'date-time',
      description: 'Filter users created on or after this ISO timestamp',
    },
    createdTo: {
      type: 'string',
      format: 'date-time',
      description: 'Filter users created on or before this ISO timestamp',
    },
  },
};

const loginSchema = {
  $id: 'login',
  type: 'object',

  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    mpin: fields.mpin,
    email: fields.email,
    password: fields.password,
    source: fields.source,
  },

  additionalProperties: false,

  if: {
    required: ['mobileNumber'],
  },

  then: {
    required: ['mobileNumber', 'countryCode', 'mpin', 'source'],
  },

  else: {
    required: ['email', 'password', 'source'],
  },
};

const userCreationSchema = {
  $id: 'userCreation',
  type: 'object',

  properties: {
    fullname: fields.fullname,
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    role: fields.role,
    email: fields.email,
    tenantId: fields.tenantId,
  },

  additionalProperties: false,

  if: {
    required: ['mobileNumber'],
  },

  then: {
    required: ['mobileNumber', 'countryCode', 'fullname'],
  },

  else: {
    required: ['email', 'mobileNumber'],
  },
};

const logout = {
  $id: 'logout',
  type: 'object',
  // required: ['id', 'mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    id: fields.id,
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const loginSchemaV1 = {
  $id: 'loginV1',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const loginResponseSchemaV1 = {
  $id: 'loginResponseV1',
  type: 'object',
  additionalProperties: false,
  properties: {
    id: fields.id,
    email: fields.email,
    tenantId: fields.tenantId,
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    fullname: fields.fullname,
    role: fields.role,
    accessToken: fields.accessToken,
    refreshToken: fields.refreshToken,
  },
};

const sendOtpSchema = {
  $id: 'sendOtp',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const userResponseSchema = {
  $id: 'userResponse',
  type: 'object',
  required: ['id', 'mobileNumber', 'countryCode', 'status', 'createdAt', 'updatedAt'],
  additionalProperties: false,
  properties: {
    id: fields.id,
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    isMobileVerified: fields.isMobileVerified,
    fullname: { oneOf: [fields.fullname, { type: 'null' }] },
    email: { oneOf: [fields.email, { type: 'null' }] },
    isEmailVerified: fields.isEmailVerified,
    status: fields.status,
    preferredLanguageId: {
      oneOf: [fields.preferredLanguageId, { type: 'null' }],
    },
    tenantId: fields.tenantId,
    biometricEnabled: fields.biometricEnabled,
    profileImageUrl: { oneOf: [fields.profileImageUrl, { type: 'null' }] },
    lastLoginAt: { oneOf: [fields.lastLoginAt, { type: 'null' }] },
    createdAt: fields.createdAt,
    updatedAt: fields.updatedAt,
    role: fields.role,
  },
};

const registerInitiateSchema = {
  $id: 'registerInitiate',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const registerResendOtpSchema = {
  $id: 'registerResendOtp',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const registerVerifyOtpSchema = {
  $id: 'registerVerifyOtp',
  type: 'object',
  required: ['mobileNumber', 'countryCode', 'otp'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    otp: {
      type: 'string',
      pattern: '^[0-9]{6}$',
      errorUnit: 'digit',
      description: '6 digit OTP',
    },
  },
};

const forgotMpinInitiateSchema = {
  $id: 'forgotMpinInitiate',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const forgotMpinResendOtpSchema = {
  $id: 'forgotMpinResendOtp',
  type: 'object',
  required: ['mobileNumber', 'countryCode'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
  },
};

const forgotMpinVerifyOtpSchema = {
  $id: 'forgotMpinVerifyOtp',
  type: 'object',
  required: ['mobileNumber', 'countryCode', 'otp'],
  additionalProperties: false,
  properties: {
    mobileNumber: fields.mobileNumber,
    countryCode: fields.countryCode,
    otp: {
      type: 'string',
      pattern: '^[0-9]{6}$',
      errorUnit: 'digit',
      description: '6 digit OTP',
    },
  },
};

const forgotMpinResetSchema = {
  $id: 'forgotMpinReset',
  type: 'object',
  required: ['resetToken', 'mpin'],
  additionalProperties: false,
  properties: {
    resetToken: fields.resetToken,
    mpin: fields.mpin,
  },
};

const checkAccountStatus = {
  $id: 'checkAccountStatus',
  type: 'object',

  properties: {
    email: fields.email,
    countryCode: fields.countryCode,
    mobileNumber: fields.mobileNumber,
  },
  additionalProperties: false,

  if: {
    required: ['mobileNumber'],
  },

  then: {
    required: ['mobileNumber', 'countryCode'],
  },

  else: {
    required: ['email'],
  },
};
const createPassword = {
  $id: 'createPassword',
  type: 'object',
  required: ['email', 'resetToken', 'password'],
  additionalProperties: false,
  properties: {
    resetToken: fields.resetToken,
    email: fields.email,
    password: fields.password,
  },
};
const sendEmailOtp = {
  $id: 'sendEmailOtp',
  type: 'object',
  required: ['email', 'purpose'],
  additionalProperties: false,
  properties: {
    email: fields.email,
    purpose: {
      type: 'string',
      minLength: 1,
      maxLength: 20,
    },
    isResend: { type: 'boolean' },
  },
};
const forgotPasswordRequest = {
  $id: 'forgotPasswordRequest',
  type: 'object',
  required: ['email'],
  additionalProperties: false,
  properties: {
    email: fields.email,
  },
};
const verifyForgotPasswordOtp = {
  $id: 'verifyForgotPasswordOtp',
  type: 'object',
  required: ['email', 'otp'],
  additionalProperties: false,
  properties: {
    email: fields.email,
    otp: {
      type: 'string',
      pattern: '^[0-9]{6}$',
      errorUnit: 'digit',
      description: '6 digit OTP',
    },
  },
};
const resetPassword = {
  $id: 'resetPassword',
  type: 'object',
  required: ['email', 'resetToken', 'newPassword'],
  additionalProperties: false,
  properties: {
    resetToken: fields.resetToken,
    email: fields.email,
    newPassword: fields.password,
  },
};

const changePassword = {
  $id: 'changePassword',
  type: 'object',
  required: ['currentPassword', 'newPassword', 'userId'],
  additionalProperties: false,
  properties: {
    currentPassword: fields.password,
    userId: fields.userId,
    newPassword: fields.password,
  },
};

module.exports = {
  createPassword,
  sendEmailOtp,
  forgotPasswordRequest,
  verifyForgotPasswordOtp,
  resetPassword,
  changePassword,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  loginSchema,
  userCreationSchema,
  loginSchemaV1,
  loginResponseSchemaV1,
  sendOtpSchema,
  userResponseSchema,
  registerInitiateSchema,
  registerResendOtpSchema,
  registerVerifyOtpSchema,
  forgotMpinInitiateSchema,
  forgotMpinResendOtpSchema,
  forgotMpinVerifyOtpSchema,
  forgotMpinResetSchema,
  logout,
  checkAccountStatus,
};
