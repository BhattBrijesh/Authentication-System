const { setAudit } = require('../../common/utils/logger');

const guards = [
  {
    check: (user) => !user,
    status: 401,
    message: 'Invalid user credential',
    action: 'login.failed.user_not_found',
    // Note: the login query already filters isActive:true, so an inactive
    // or nonexistent account both land here — intentional, enumeration-safe.
  },
  {
    // Placed before MPIN verification so a locked account is rejected
    // even if the correct MPIN is supplied.
    check: (user) => user.mpinLockedUntil && user.mpinLockedUntil > new Date(),
    status: 423,
    message: 'Account locked due to multiple failed login attempts. Please try again later.',
    action: 'login.failed.account_locked',
  },
  {
    check: (user) => !user.isMobileVerified,
    status: 403,
    message: 'Account not verified. Please complete verification.',
    action: 'login.failed.not_verified',
  },
];

exports.runGuards = (user, res) => {
  for (const guard of guards) {
    if (guard.check(user)) {
      if (guard.log) console.error(guard.log(user));

      setAudit(res, {
        module: 'IAM',
        action: guard.action,
        userId: user?.id ?? null,
        result: 'FAILURE',
      });

      res.status(guard.status).json({ success: false, message: guard.message });
      return true; // blocked
    }
  }
  return false; // passed all guards
};
