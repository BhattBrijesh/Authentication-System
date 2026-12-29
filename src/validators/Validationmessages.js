const fieldMessages = {
  mobileNumber: {
    required: 'Mobile number is required',
    pattern: 'Mobile number must contain only digits and be exactly 10 digits long',
    type: 'Mobile number must be text',
    minLength: 'Mobile number must contain only digits and be exactly 10 digits long',
    maxLength: 'Mobile number must contain only digits and be exactly 10 digits long',
  },
  countryCode: {
    required: 'Country code is required',
    pattern: 'Country code must be a valid calling code, e.g. +91',
  },
  fullname: {
    required: 'Name is required',
  },
  email: {
    required: 'Email is required',
    format: 'Enter a valid email address',
  },
  password: {
    required: 'Password is required',
  },
  mpin: {
    required: 'MPIN is required',
    pattern: 'MPIN must be a 4 digit number',
  },
  otp: {
    required: 'OTP is required',
    pattern: 'OTP must be a 6 digit number',
  },
  status: {
    required: 'Status is required',
    enum: (error) => `Status must be one of: ${error.params.allowedValues.join(', ')}`,
  },
  id: {
    required: 'User id is required',
    format: 'User id must be a valid UUID',
  },
  preferredLanguageId: {
    format: 'Preferred language id must be a valid UUID',
  },
  profileImageUrl: {
    format: 'Profile image URL must be a valid URL',
  },
  biometricEnabled: {
    type: 'Biometric enabled must be true or false',
  },
  resetToken: {
    required: 'Reset token is required',
  },
  page: {
    pattern: 'Page must be a positive whole number',
  },
  limit: {
    pattern: 'Limit must be a positive whole number',
  },
  sortBy: {
    enum: (error) => `Sort by must be one of: ${error.params.allowedValues.join(', ')}`,
  },
  sortOrder: {
    enum: (error) => `Sort order must be one of: ${error.params.allowedValues.join(', ')}`,
  },
  createdFrom: {
    format: 'Created from must be a valid date',
  },
  createdTo: {
    format: 'Created to must be a valid date',
  },
};

function humanize(field = '') {
  const spaced = field.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function lengthUnit(error) {
  return error.parentSchema?.errorUnit || 'character';
}

function pluralize(word, count) {
  return count === 1 ? word : `${word}s`;
}

function defaultMessage(field, error) {
  const label = humanize(field);

  switch (error.keyword) {
    case 'required':
      return `${humanize(error.params.missingProperty)} is required`;
    case 'additionalProperties':
      return `${humanize(error.params.additionalProperty)} is not an allowed field`;
    case 'minLength': {
      const unit = lengthUnit(error);
      return `${label} cannot have less than ${error.params.limit} ${pluralize(unit, error.params.limit)}`;
    }
    case 'maxLength': {
      const unit = lengthUnit(error);
      return `${label} cannot be more than ${error.params.limit} ${pluralize(unit, error.params.limit)}`;
    }
    case 'pattern':
      // FIX: was "${label} format is invalid" — now says "not valid" as requested
      return `${label} is not valid`;
    case 'format':
      return `${label} is not a valid ${error.params.format}`;
    case 'type':
      return `${label} must be of type ${error.params.type}`;
    case 'enum':
      return `${label} must be one of: ${error.params.allowedValues.join(', ')}`;
    case 'minimum':
      return `${label} must be at least ${error.params.limit}`;
    case 'maximum':
      return `${label} must be at most ${error.params.limit}`;
    case 'oneOf':
    case 'anyOf':
      return `${label} is invalid`;
    default:
      return error.message;
  }
}

/**
 * Resolve a human-friendly message for a single AJV error.
 * @param {string} field - resolved field name (see getErrorField below)
 * @param {object} error - the AJV error object
 */
function getFieldMessage(field, error) {
  const entry = fieldMessages[field]?.[error.keyword];

  if (typeof entry === 'function') return entry(error);
  if (typeof entry === 'string') return entry;

  return defaultMessage(field, error);
}
function getErrorField(error) {
  return (
    error.params?.missingProperty ||
    error.params?.additionalProperty ||
    error.instancePath.replace(/^\//, '') ||
    'value'
  );
}

module.exports = { getFieldMessage, getErrorField, humanize, fieldMessages };
