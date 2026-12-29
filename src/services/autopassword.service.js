const crypto = require('crypto');

// Ambiguous-looking characters (0/O, 1/l/I) are excluded from the base
// pools — if this password is ever read aloud, typed from a screenshot,
// or sent via email/SMS for manual entry, ambiguity causes real support
// friction. Adjust if that's not a concern for your use case.
const PASSWORD_CHAR_POOLS = {
  lowercase: 'abcdefghijkmnopqrstuvwxyz', // no 'l'
  uppercase: 'ABCDEFGHJKLMNPQRSTUVWXYZ', // no 'I', 'O'
  numbers: '23456789', // no '0', '1'
  // FIXED: was '!@#$%^&*_-+=?', which included %, &, +, and = — all
  // reserved/meta-characters in URL and form-encoded contexts. A
  // password containing them can get silently corrupted if it ever
  // crosses a URL-decode step anywhere in the pipeline (a reset link,
  // a form-encoded request sent instead of JSON, logging middleware
  // that URL-encodes bodies, etc.) — % is the escape character itself,
  // & is the query-param delimiter, + decodes to a space, and = is the
  // key/value separator. The value the user copy-pastes back then no
  // longer matches what was hashed, producing a false "invalid
  // password". JSON itself doesn't require avoiding these (only " \
  // and control characters need escaping there), but passwords have a
  // way of ending up in URLs/forms eventually, so staying clear of the
  // whole reserved-character set is cheap insurance.
  special: '!@$*_',
};

function secureRandomInt(maxExclusive) {
  return crypto.randomInt(0, maxExclusive);
}

function pickRandomChar(pool) {
  return pool[secureRandomInt(pool.length)];
}

/**
 * Generates a cryptographically random password guaranteed to satisfy
 * the app's password policy (min 8 chars, at least one of each:
 * lowercase, uppercase, number, special character).
 *
 * @param {number} length - total password length, minimum 8 (default 12)
 * @returns {string} plaintext password — hash it with SecretKeys.hashSecret
 *                    before storing; never persist or log this return value.
 */
function generatePassword(length = 12) {
  if (length < 8) {
    throw new Error('generatePassword: length must be at least 8 to satisfy the password policy.');
  }

  const { lowercase, uppercase, numbers, special } = PASSWORD_CHAR_POOLS;
  const allChars = lowercase + uppercase + numbers + special;

  // Guarantee one character from each required category first.
  const requiredChars = [
    pickRandomChar(lowercase),
    pickRandomChar(uppercase),
    pickRandomChar(numbers),
    pickRandomChar(special),
  ];

  // Fill the rest of the length from the combined pool.
  const remainingLength = length - requiredChars.length;
  const remainingChars = Array.from({ length: remainingLength }, () => pickRandomChar(allChars));

  const passwordChars = [...requiredChars, ...remainingChars];

  // Fisher–Yates shuffle with a CSPRNG — without this, the four
  // guaranteed characters always land in positions 0–3, which is a
  // predictable structural weakness a targeted attacker could exploit.
  for (let i = passwordChars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [passwordChars[i], passwordChars[j]] = [passwordChars[j], passwordChars[i]];
  }

  return passwordChars.join('');
}

module.exports = { generatePassword };
